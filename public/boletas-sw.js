// Copia local de la boletería para que la puerta abra sin internet. Solo la registra la pantalla de puerta.
// Primero la red; si no responde en 4 segundos, la copia. No guarda nada de la base de datos.
const C='boletas-1',F=['boletas','boletas-jsqr.js','boletas-emblema.jpg'],U=F.map(f=>new URL(f,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(U)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('boletas-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=e.request.url.split(/[?#]/)[0].replace(/\.html$/,'');if(e.request.method!=='GET'||!U.includes(u))return;
  const red=fetch(e.request).then(r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(u,x))}return r});
  e.respondWith(Promise.race([red,new Promise((_,no)=>setTimeout(no,4000))]).catch(()=>caches.match(u).then(r=>r||red)))});
