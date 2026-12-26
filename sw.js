const CACHE='smartdiet-shell-v380';
const SHELL=['./','./index.html','./css/main.css','./css/responsive.css','./js/i18n.js','./js/calc-nutrition.js','./js/storage.js','./js/ai-service.js','./js/catalog.js','./js/sync.js','./js/ecobot.js','./js/guide.js','./js/guide-content.js','./manifest.json','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./apple-touch-icon.png','./vendor/supabase-js-2.117.3.js','./vendor/spine-canvas-4.2.114.min.js','./assets/ecobot-spine/ecobot.json','./assets/ecobot-spine/ecobot.atlas','./assets/ecobot-spine/ecobot.webp'];

self.addEventListener('install',event=>event.waitUntil(
  caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())
));

self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())
));

self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin)return;

  const isHtml = event.request.mode === 'navigate' ||
    (event.request.headers.get('accept') && event.request.headers.get('accept').includes('text/html')) ||
    url.pathname.endsWith('index.html') || url.pathname === '/' || url.pathname.endsWith('/');
  // App code and styles come from the network first, so a new page never runs with
  // scripts or styles of the previous version; the cache is used offline.
  const isAppCode = !/\/(vendor|assets)\//.test(url.pathname) && /\.(js|css|json)$/.test(url.pathname);

  if(isHtml || isAppCode){
    event.respondWith(
      fetch(event.request).then(response=>{
        if(response && response.ok){
          const copy=response.clone();
          caches.open(CACHE).then(cache=>cache.put(event.request,copy));
        }
        return response;
      }).catch(()=>caches.match(event.request).then(c=>c||caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{
      if(response && response.ok){
        const copy=response.clone();
        caches.open(CACHE).then(cache=>cache.put(event.request,copy));
      }
      return response;
    }))
  );
});
