importScripts("sw-facteur.js");const C="sysgeps-v4";
const F=["./","./index.html","./manifest.json","./logo192.png","./logo512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).catch(()=>{}));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
/* Ouverture rapide : si Internet répond en moins de 2,5 s, on prend la version en ligne ;
   sinon on ouvre tout de suite la version gardée dans le téléphone, et la nouvelle est rangée pour la prochaine ouverture. */
const attendre=ms=>new Promise(r=>setTimeout(r,ms));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET") return;
  if(new URL(e.request.url).origin!==location.origin) return;   /* Internet (Firebase…) : non touché */
  const reseau=fetch(e.request).then(r=>{ if(r.ok){ const cp=r.clone(); caches.open(C).then(c=>c.put(e.request,cp)); } return r; });
  e.respondWith((async()=>{
    const garde=(await caches.match(e.request,{ignoreSearch:true}))||(e.request.mode==="navigate"?await caches.match("./index.html"):null);
    if(!garde) return reseau.catch(()=>caches.match("./index.html"));
    return Promise.race([reseau.catch(()=>garde),attendre(2500).then(()=>garde)]);
  })());
  e.waitUntil(reseau.then(()=>{},()=>{}));
});
