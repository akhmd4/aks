// پوستهٔ اپ برای باز شدن بدون اینترنت. صدا و داده‌های زنده هرگز ذخیره نمی‌شوند.
const V='javdan-world-square-dials-v1';
const SHELL=['./','manifest.webmanifest?v=83ea98e030','icon-192.png?v=83ea98e030','icon-512.png?v=83ea98e030','vazir.woff2','cal.js','ev.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('javdan-world-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||/(schedule|mirrors)\.json$/.test(u.pathname))return; // مستقیم از شبکه
  if(['clock.js'].some(p=>new URL(p,self.registration.scope).pathname===u.pathname)){e.respondWith(caches.open(V).then(async c=>{try{const r=await fetch(e.request);if(r.ok)await c.put(e.request,r.clone());return r}catch{return await c.match(e.request)||Response.error()}}));return}
  if(e.request.mode==="navigate"&&u.pathname===new URL("index.html",self.registration.scope).pathname){e.respondWith(fetch(e.request).catch(async()=>await (await caches.open(V)).match("./",{ignoreSearch:true})));return}
  if(!SHELL.some(p=>new URL(p,self.registration.scope).pathname===u.pathname))return;
  e.respondWith(fetch(e.request).then(r=>{if(!r.ok)throw Error();const x=r.clone();e.waitUntil(caches.open(V).then(c=>c.put(new URL(u.pathname,u).href,x)).catch(()=>{}));return r}).catch(async()=>await (await caches.open(V)).match(e.request,{ignoreSearch:true})||Response.error()));
});
