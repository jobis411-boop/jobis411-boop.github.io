// 홈 화면 설치용 최소 서비스워커. 아무것도 저장(캐시)하지 않고 그대로 인터넷에서 받아옵니다.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{if(e.request.method==="GET"&&new URL(e.request.url).origin===location.origin)e.respondWith(fetch(e.request))});
