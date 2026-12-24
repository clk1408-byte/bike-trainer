// Keeps the whole app on this laptop: opens without internet, and fetches a new version only when there is one.
const V='ride-c9f152832261',F=["./", "three.min.js", "champlain.json", "champlain-map.json", "champlain-scan.bin", "frank-kenny.json", "frank-kenny-map.json", "tremblant.json", "tremblant-map.json", "riders/coral.jpg", "riders/ember.jpg", "riders/forest.jpg", "riders/grey.jpg", "riders/navy.jpg", "riders/olive.jpg", "riders/ruby.jpg", "riders/sky.jpg", "riders/stripe.jpg", "riders/sunny.jpg", "riders/violet.jpg", "manifest.json", "icon-192.png", "icon-512.png"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ride-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(V).then(c=>c.match(u.pathname.endsWith('/')?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
