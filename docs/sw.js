// The build supplies the complete list of files and a content revision.
// Several Pages projects can share an origin, so include the full scope.
const root=self.registration.scope;
const prefix='math-pop:'+root+':';
const version=prefix+'d4cccecf044c1e68ae4e';
const files=new Set(["./OFL.txt","./app.mjs","./arithmetic.wasm","./audio.mjs","./build.json","./fredoka.woff2","./icon-180.png","./icon-192.png","./icon-512.png","./index.html","./install.mjs","./lesson.mjs","./manifest.webmanifest","./math.mjs","./park.svg","./picture.mjs","./star.svg","./style.css","./surprise.mjs",].map(path=>new URL(path,root).href));

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>
    cache.addAll([...files].map(url=>new Request(url,{cache:'reload'})))));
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
