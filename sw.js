const CACHE='brottskoder-v14.1-r4';
const PREFIX='brottskoder-';
const ASSETS=['./','./index.html','./style.css','./app.js','./search.js','./codes.json',
  './manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png',
  './apple-touch-icon.png','./bra-2026-18-v14.1.pdf'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(event.request,{ignoreSearch:true});
    if(cached){
      // PDF readers can request byte ranges, including when there is no network.
      const range=event.request.headers.get('range');
      if(range&&url.pathname.endsWith('.pdf')){
        const buffer=await cached.arrayBuffer();const match=/^bytes=(\d*)-(\d*)$/.exec(range);
        if(!match)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${buffer.byteLength}`}});
        let start=match[1]?Number(match[1]):Math.max(0,buffer.byteLength-Number(match[2]));
        let end=match[1]&&match[2]?Math.min(Number(match[2]),buffer.byteLength-1):buffer.byteLength-1;
        if(start>end||start>=buffer.byteLength)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${buffer.byteLength}`}});
        return new Response(buffer.slice(start,end+1),{status:206,headers:{'Content-Type':'application/pdf','Accept-Ranges':'bytes','Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${buffer.byteLength}`}});
      }
      return cached;
    }
    try{return await fetch(event.request);}catch{
      if(event.request.mode==='navigate')return await cache.match('./index.html');
      return new Response('Resursen är inte tillgänglig offline',{status:503});
    }
  })());
});
