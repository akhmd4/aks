// پوستهٔ اپ برای باز شدن بدون اینترنت. صدا و داده‌های زنده هرگز ذخیره نمی‌شوند.
const V='javdan-world-desktop-v1';
const SHELL=['./','manifest.webmanifest?v=83ea98e030','icon-192.png?v=83ea98e030','icon-512.png?v=83ea98e030','vazir.woff2','cal.js','ev.json','clock.js?v=studio-v1'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('javdan-world-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||/(schedule|mirrors)\.json$/.test(u.pathname))return; // مستقیم از شبکه
  if(['clock.js'].some(p=>new URL(p,self.registration.scope).pathname===u.pathname)){e.respondWith(caches.open(V).then(async c=>{try{const r=await fetch(e.request);if(r.ok)await c.put(e.request,r.clone());return r}catch{return await c.match(e.request)||Response.error()}}));return}
  if(e.request.mode==="navigate"&&u.pathname===new URL("index.html",self.registration.scope).pathname){e.respondWith(fetch(e.request,{cache:"no-cache"}).catch(async()=>await (await caches.open(V)).match("./",{ignoreSearch:true})));return}
  if(!SHELL.some(p=>new URL(p,self.registration.scope).pathname===u.pathname))return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();const x=r.clone();e.waitUntil(caches.open(V).then(c=>c.put(new URL(u.pathname,u).href,x)).catch(()=>{}));return r}).catch(async()=>await (await caches.open(V)).match(e.request,{ignoreSearch:true})||Response.error()));
});

// Only observe short, same-station segments the visible player already requested.
// The native player gets the original response as soon as its headers arrive.
const meters = new Map();
self.addEventListener("message", event => {
  const {type, session} = event.data || {};
  const client = event.source;
  if (type !== "javdan-meter" || !client?.url?.startsWith(self.registration.scope)) return;
  for (const [key, entry] of meters) if (entry.until < Date.now()) meters.delete(key);
  if (session) meters.set(client.id, {session, until: Date.now() + 12000});
  else meters.delete(client.id);
});

self.addEventListener("fetch", event => {
  const entry = meters.get(event.clientId);
  if (!entry || entry.until < Date.now() || event.request.method !== "GET" ||
      event.request.mode !== "cors") return;
  const url = new URL(event.request.url);
  if (url.origin !== "https://a7.asurahosting.com") return;
  const segment = url.pathname.match(/^\/hls\/radio_javdan\/aac_(?:lofi|midfi|hifi)_\d+_\d+_(\d+)\.ts$/);
  if (!segment) return;

  const response = fetch(event.request);
  // Register the clone before respondWith consumes the response body.
  event.waitUntil(response.then(async result => {
    if (![200, 206].includes(result.status) || result.type === "opaque" ||
        Number(result.headers.get("content-length")) > 512000) return;
    const copy = result.clone();
    const bytes = await copy.arrayBuffer();
    if (bytes.byteLength > 512000) return;
    const client = await self.clients.get(event.clientId);
    if (!client || client.visibilityState === "hidden" ||
        meters.get(client.id)?.session !== entry.session) return;
    client.postMessage({
      type: "javdan-ts", session: entry.session, sequence: Number(segment[1]), bytes
    }, [bytes]);
  }).catch(() => {}));
  event.respondWith(response);
});
