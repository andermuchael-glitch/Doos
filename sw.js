const CACHE='doos-os-v45';
const CORE=['./','./index.html','./styles.css?v=26','./script.js?v=43','./manifest.json?v=7','./native-bridge.bundle.js','./supabase-client.bundle.js','./icons/doos-192.svg','./icons/doos-512.svg','./icons/doos-logo.svg','./assets/landing-desktop.svg','./assets/landing-apps.svg','./assets/landing-workspace.svg','./icons/doos-player.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(res=>{
    if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}
    return res;
  }).catch(()=>{if(e.request.mode==='navigate')return caches.match('./index.html');throw new Error('Recurso indisponível offline');})));
});