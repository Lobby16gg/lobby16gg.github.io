// Always tries the network first, so scores are never stale; the saved copy is only for when you are offline.
const C='lobby16-20';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','style.css','app.js','scene.js','share.js','island.webp','topo.svg','maps/erangel.webp','maps/erangel.png','maps/erangel.json'])))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;const k=u.origin+u.pathname;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(C).then(x=>x.put(k,c))}return r}).catch(()=>caches.match(k).then(r=>r||(e.request.mode==='navigate'?caches.match(location.origin+'/'):undefined))))});
