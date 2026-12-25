// 보험뉴스·보험판례를 받아 feed/feed.json에 쓴다. 기사 본문·요약은 담지 않고 제목·날짜·링크만 담는다.
// 고객 정보는 다루지 않는다. 사용: node feed/collect.mjs
import fs from "node:fs";
import {rss,fssList,wanted,topic,courtList,courtView,insuranceCase,merge,kst} from "./lib.mjs";
const OUT=new URL("./feed.json",import.meta.url),now=new Date(),stamp=kst(now).slice(0,19)+"+09:00",today=stamp.slice(0,10);
const old=fs.existsSync(OUT)?JSON.parse(fs.readFileSync(OUT,"utf8")):{news:[],cases:[],skip:[],src:{}};
const cut=kst(now-30*864e5).slice(0,10),wait=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url,pause=3000){
 for(let i=0;;i++)try{
  const r=await fetch(url,{headers:{"User-Agent":"claim-helper-feed/1.0"},signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw new Error("HTTP "+r.status);
  const b=await r.arrayBuffer(),peek=new TextDecoder("latin1").decode(b.slice(0,2000));
  const cs=(/charset=["']?([\w-]+)/i.exec(r.headers.get("content-type")||"")||/(?:charset|encoding)=["']?([\w-]+)/i.exec(peek)||[])[1]||"utf-8";
  return new TextDecoder(cs).decode(b);
 }catch(e){if(i>=2)throw e;await wait(pause*(i+1))}
}
const host=(u,h)=>{try{const x=new URL(u);x.protocol="https:";return x.hostname===h||x.hostname.endsWith("."+h)?x.href:null}catch{return null}};
const NEWS=[
 {k:"fss",n:"금융감독원",h:"fss.or.kr",off:1,u:"https://www.fss.or.kr/fss/bbs/B0000188/list.do?menuNo=200218",p:fssList},
 {k:"fsc",n:"금융위원회",h:"fsc.go.kr",off:1,u:"https://www.fsc.go.kr/about/fsc_bbs_rss/?fid=0111",p:rss},
 {k:"fins",n:"보험매일",h:"fins.co.kr",u:"https://www.fins.co.kr/rss/allArticle.xml",p:rss},
 {k:"insj",n:"보험저널",h:"insjournal.co.kr",u:"https://www.insjournal.co.kr/rss/S1N1.xml",p:rss}];
const src={};
async function run(k,n,f){
 const last=old.src[k]?.ok||null;
 try{const c=await f();src[k]={n,ok:stamp};console.log(n,c)}
 catch(e){src[k]={n,ok:last};console.log(`${n} 실패: ${e.message} ${e.cause?.code||""}`)}
}
const news=[],cases=[],skip=new Set(old.skip);
for(const s of NEWS)await run(s.k,s.n,async()=>{
 const all=s.p(await get(s.u));if(!all.length)throw new Error("글을 하나도 읽지 못함");
 const use=all.map(x=>({...x,url:host(x.url,s.h)})).filter(x=>x.url&&x.date>=cut&&x.date<=today&&wanted(x.title));
 for(const x of use)news.push({title:x.title,url:x.url,date:x.date,from:s.n,...(s.off?{off:1}:{}),topic:topic(x.title)});
 use.forEach(x=>console.log(" ",x.date,topic(x.title),x.title));
 return `${all.length}건 중 ${use.length}건`;
});
// 대법원 누리집은 새로 연결할 때 자주 끊긴다. 한 연결을 이어 쓰도록 쉬는 시간을 짧게 두고(길면 연결이 닫힘), 남은 것은 다음 실행에서 이어 받는다
let full=!!old.full;
await run("court","대법원 판례속보",async()=>{
 const have=new Set(old.cases.map(x=>x.id)),pages=full?2:8,C="https://www.scourt.go.kr/portal/news/";let rows=0,bad=0,seen=0,why="";
 try{
  for(let p=1;p<=pages&&!why;p++){
   if(p>1)await wait(800);
   // 검색어 '보험'은 이 누리집의 글자 방식(EUC-KR)으로 보낸다
   const l=courtList(await get(`${C}NewsListAction.work?gubun=4&searchOption=&searchWord=%BA%B8%C7%E8&pageIndex=${p}`,30000));
   if(!l.length)break;rows+=l.length;
   for(const {id} of l){if(have.has(id)||skip.has(id))continue;
    if(seen>=20){why="나머지는 다음에";break}
    have.add(id);seen++;await wait(800);
    const v=courtView(await get(`${C}NewsViewAction.work?seqnum=${id}&gubun=4`,30000),id);
    if(!v)bad++;else if(insuranceCase(v.title+" "+v.issue)){cases.push(v);console.log(" ",v.date,v.no,v.result||"결과?",`쟁점 ${v.issue.length}자, 판단 ${v.hold.length}자`,v.title)}else skip.add(id)}
  }
  if(!why&&rows)full=true;
 }catch(e){if(!rows)throw e;why="중간에 끊김: "+(e.cause?.code||e.message)}
 if(!rows)throw new Error("목록을 읽지 못함");
 if(bad&&!cases.length)throw new Error(`새 판례 ${bad}건의 내용을 읽지 못함`);
 if(why.startsWith("중간")&&seen&&!cases.length)throw new Error(why);
 return `목록 ${rows}건, 새로 담은 판례 ${cases.length}건${bad?`, 읽지 못한 판례 ${bad}건`:""}${why?` (${why})`:""}`;
});
const out={at:stamp,src,news:merge(old.news,news.map(x=>({...x,seen:stamp})),"url",x=>x.date>=cut,400),cases:merge(old.cases,cases,"id",()=>true,120),skip:[...skip].slice(-300),full};
// 처음 본 시각은 그대로 둔다
const first=new Map(old.news.map(x=>[x.url,x.seen]));out.news.forEach(x=>{x.seen=first.get(x.url)||x.seen});
if(!Object.values(src).some(s=>s.ok===stamp)){console.error("모든 출처에서 받지 못해 이전 자료를 그대로 둡니다");process.exit(1)}
fs.writeFileSync(OUT,JSON.stringify(out)+"\n");console.log(`뉴스 ${out.news.length}건, 판례 ${out.cases.length}건`);
