const name = 'logsy-driver-v2';
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache = await caches.open(name);
  const page = await fetch('/index.html',{cache:'reload'});
  if (!page.ok) throw Error('App non disponibile');
  const html = await page.clone().text();
  await cache.addAll([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m=>m[1]));
  await cache.put('/index.html',page);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await caches.delete('logsy-driver-v1');
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||!(/^\/assets\//.test(u.pathname)||
    (r.mode==='navigate'&&!/^\/(api|uploads|socket\.io)\//.test(u.pathname)))) return;
  event.respondWith((async()=>{
    const cache=await caches.open(name);
    try {
      const response=await fetch(r);
      if(response.ok && u.pathname.startsWith('/assets/')) await cache.put(r,response.clone());
      return response;
    } catch {
      return (await cache.match(r.mode==='navigate'?'/index.html':r)) || Response.error();
    }
  })());
});
