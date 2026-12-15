// The build supplies the complete list of files and a content revision.
// Several Pages projects can share an origin, so include the full scope.
const root=self.registration.scope;
const prefix='math-pop:'+root+':';
const version=prefix+'ee415c064be4620cf6c2';
const files=new Set(["./OFL.txt","./app.mjs","./arithmetic.wasm","./audio.mjs","./build.json","./favicon-16.png","./favicon-32.png","./favicon-48.png","./favicon.svg","./fredoka.woff2","./icon-180.png","./icon-192.png","./icon-512.png","./index.html","./install.mjs","./lesson.mjs","./manifest.webmanifest","./math.mjs","./mosaic.mjs","./park.svg","./picture.mjs","./star.svg","./style.css","./surprise.mjs",].map(path=>new URL(path,root).href));

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(version);
    await cache.addAll([...files].map(url=>new Request(url,{cache:'reload'})));
    // The lesson in memory keeps running. The next load gets the complete
    // release even if another tab is still open.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name!==version) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if (event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  url.search='';
  url.hash='';
  const asset=url.href===root ? root+'index.html' : url.href;
  if (!files.has(asset)) return;
  event.respondWith(caches.match(asset,{cacheName:version}).then(hit=>hit || fetch(event.request)));
});
