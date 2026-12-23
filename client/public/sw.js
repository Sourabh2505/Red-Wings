// Cache only the public offline fallback and logo. API responses, auth, records
// and application pages always use the network.
const CACHE="redwings-public-offline-v1";
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(["/offline.html","/redwings-192.png"])).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("redwings-public-offline-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||url.origin!==self.location.origin||url.pathname.startsWith("/api/"))return;
 if(request.mode==="navigate")event.respondWith(fetch(request).catch(()=>caches.match("/offline.html")));
 else if(url.pathname==="/redwings-192.png"||url.pathname==="/offline.html")event.respondWith(fetch(request).catch(()=>caches.match(request)));
});
