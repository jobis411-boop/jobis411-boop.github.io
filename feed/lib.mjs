// 받아 온 글을 읽어 정리하는 함수들 (인터넷 접속 없음, test.mjs에서 확인)
const ENT={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" ",middot:"·",hellip:"…",lsquo:"‘",rsquo:"’",ldquo:"“",rdquo:"”",ndash:"–",mdash:"—"};
const cp=n=>n>0&&n<=0x10ffff?String.fromCodePoint(n):"";
const ent1=s=>s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi,(m,e)=>e[0]==="#"?cp(/^#x/i.test(e)?parseInt(e.slice(2),16):+e.slice(1)):ENT[e.toLowerCase()]??m);
// RSS 제목은 &amp;quot;처럼 두 번 감싼 경우가 있어 두 번 푼다
export const unent=s=>ent1(ent1(s));
export const line=s=>unent(s).replace(/<\/?[a-z][^>]*>/gi,"").replace(/\s+/g," ").trim();
export const text=h=>unent(h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi,"").replace(/\s+/g," ").replace(/<\/?(br|p|div|table|tr|td|th|li|ul|h\d|dd|dt|title)\b[^>]*>/gi,"\n").replace(/<[^>]+>/g,""))
 .split("\n").map(l=>l.replace(/\s+/g," ").trim()).filter(Boolean).join("\n");

// 날짜는 모두 한국 시간의 YYYY-MM-DD로 맞춘다
export const kst=d=>new Date(+d+9*36e5).toISOString();
export function day(s){
 const m=/^\s*(\d{4})[-.](\d{2})[-.](\d{2})(?![\dT]|.*(?:Z|[+-]\d\d:?\d\d)\s*$)/.exec(s||"");
 if(m)return `${m[1]}-${m[2]}-${m[3]}`;
 const t=Date.parse(s||"");return Number.isNaN(t)?null:kst(t).slice(0,10);
}

export function rss(xml){
 const get=(b,t)=>{const m=new RegExp(`<${t}\\b[^>]*>([\\s\\S]*?)</${t}>`,"i").exec(b);return m?m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/,"$1"):""};
 return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map(([,b])=>({title:line(get(b,"title")),url:unent(get(b,"link")).trim(),date:day(get(b,"pubDate")||get(b,"dc:date"))})).filter(x=>x.title&&x.url&&x.date);
}

export function fssList(html){
 return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(([,r])=>{
  const a=/<a\b[^>]*nttId=(\d+)[^>]*>([\s\S]*?)<\/a>/i.exec(r),d=/\b(20\d\d)[-.](\d\d)[-.](\d\d)\b/.exec(text(r.replace(/<a\b[\s\S]*?<\/a>/gi,"")));
  return a&&d?{title:line(a[2]).replace(/^["“”]+|["“”]+$/g,""),url:`https://www.fss.or.kr/fss/bbs/B0000188/view.do?nttId=${a[1]}&menuNo=200218`,date:`${d[1]}-${d[2]}-${d[3]}`}:null}).filter(x=>x&&x.title);
}

// 뉴스: 보험 일과 관계없는 글, 부고·인사·행사·주가 글은 뺀다
const INS=/보험|손보|생보|실손|화재|생명|설계사|\bGA\b|연금|분급|비급여|법인대리점/;
const NOISE=/마감시황|뉴스레터|\[(인사|부고|동정|포토|게시판|광고)|(장인|장모|부친|모친|조부|조모|빙부|빙모|시부|시모|배우자|본인)상\s*$|부고|기부|봉사|후원|헌혈|초청|임원 인사|경영진 인사|승진|내정|선임|시상식|협약식|김장|연탄|자사주|보험주|보험株|보험주가|차기 대표|지방이전|이전 결정|조직개편|조직 대수술|공개모집|장병/;
export const wanted=t=>INS.test(t)&&!NOISE.test(t);
export function topic(t){
 if(/실손|비급여|도수|건보|건강보험|본인부담|비대면진료/.test(t))return "실손·의료";
 if(/자동차|車|운전자|교통사고|대인|대물/.test(t))return "자동차";
 if(/판결|대법|법원|소송|승소|패소|분쟁|보험금(?!융)|보상|(?<!계)약관|보험사기|지급심사/.test(t))return "보상·판결";
 if(/금감원|금융위|금융당국|당국|제도|개정|시행|규제|과태료|수수료|분급|설계사|\bGA\b|판매채널|감독|법안|의무|공시|소비자/.test(t))return "제도·설계사";
 return "상품·업계";
}

// 판례: 대법원 누리집 '판례속보'
export function courtList(html){
 const o=new Map();
 for(const [,q,t] of html.matchAll(/<a\b[^>]*NewsViewAction\d?\.work\?([^"'>]*)[^>]*>([\s\S]*?)<\/a>/gi)){const m=/seqnum=(\d+)/.exec(q);if(m&&line(t).length>5&&!o.has(m[1]))o.set(m[1],line(t))}
 return [...o].map(([id,title])=>({id,title}));
}
// 산재·건강·고용보험만 다룬 사건은 빼고, 민영보험·책임보험·보험사기 등만 남긴다
export function insuranceCase(s){
 const t=s.replace(/국민건강보험(공단|법)?|건강보험(공단)?|산업재해보상보험(법|급여)?|산재보험(급여|법)?|고용보험(법)?|노인장기요양보험(법)?|국민연금보험/g," ");
 return /보험금|보험계약|보험약관|보험회사|보험사|보험자|보험수익자|보험료|보험설계사|보험모집|보험대리점|보험업법|자동차보험|책임보험|실손|[가-힣]*(상해|생명|화재|운전자|보증|배상책임|연금)보험|본인부담상한/.test(t);
}
export function courtView(html,id){
 const all=text(html),head=/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
 const T=/([^\n[]{6,500}?)\s*\[대법원\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?[^\]\n]*\]/;
 const m=(head&&T.exec(line(head[1])))||T.exec(all);
 if(!m)return null;
 const body=all.slice(Math.max(0,all.search(/(^|\n)\s*\d{4}[가-힣]{1,3}\d{2,7}/))).trim();
 const c=/^(\d{4}[가-힣]{1,3}\d{2,7})([^\n]*)/.exec(body);
 if(!c)return null;
 const res=/파기환송\(일부\)|파기자판\(일부\)|일부\s*파기환송|파기환송|파기자판|파기이송|상고기각|재항고기각|상고각하|파기/.exec(body.slice(0,300));
 const q=/◇([\s\S]+?)◇/.exec(body);
 const notes=body.split("\n").filter(l=>/^☞/.test(l)).map(l=>l.replace(/^☞\s*/,""));
 const hold=notes.filter(l=>/^대법원/.test(l)).pop()||"";
 const low=notes.filter(l=>/^원심/.test(l)).pop()||"";
 return {id:String(id),title:m[1].replace(/^\s*(제목|판례속보)\s*:?\s*/,"").trim(),date:`${m[2]}-${m[3].padStart(2,"0")}-${m[4].padStart(2,"0")}`,no:c[1],result:res?res[0].replace(/\s/g,""):"",issue:q?q[1].replace(/\s*\n\s*/g," ").trim():"",fact:notes.length>1&&notes[0]!==hold&&notes[0]!==low?notes[0]:"",low,hold,
  url:`https://www.scourt.go.kr/portal/news/NewsViewAction.work?seqnum=${id}&gubun=4`};
}

export function merge(old,add,key,keep,max){
 const m=new Map(old.map(x=>[x[key],x]));for(const x of add)m.set(x[key],{...m.get(x[key]),...x});
 return [...m.values()].filter(keep).sort((a,b)=>b.date.localeCompare(a.date)||(b.seen||"").localeCompare(a.seen||"")).slice(0,max);
}
