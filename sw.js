/* Board Reviewer: keeps the app for offline use. Bump VER when you want phones to drop the old saved files. */
const VER='br-v4', FONTS='br-fonts';
const SHELL=['./','index.html','config.js','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(VER).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))).then(()=>self.skipWaiting())); });   // one missing file must not stop the app from installing
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>/^br-v/.test(k)&&k!==VER).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET') return;
  const u=new URL(r.url);
  if(u.origin===location.origin){
    if(r.mode==='navigate'){   // the page: the newest copy if the server answers within 1.5 seconds, otherwise the saved copy at once. The newest copy is still downloaded and saved for the next open.
      e.respondWith((async()=>{
        const k=await caches.open(VER);
        const net=fetch(r,{cache:'no-cache'}).then(res=>{ if(res.ok) k.put('index.html',res.clone()); return res; });
        const hit=await k.match('index.html');
        if(!hit){ try{ return await net; }catch(err){ return (await caches.match('./'))||Response.error(); } }
        e.waitUntil(net.catch(()=>{}));
        return Promise.race([net.then(res=>res.ok?res:hit,()=>hit),new Promise(ok=>setTimeout(()=>ok(hit),1500))]);
      })());
      return;
    }
    e.respondWith(caches.match(r).then(m=>{   // the other files of the app: the saved copy first, refreshed in the background
      const net=fetch(r).then(res=>{ if(res.ok){ const c=res.clone(); caches.open(VER).then(k=>k.put(r,c)); } return res; }).catch(()=>m);
      return m||net;
    }));
    return;
  }
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){   // the two fonts: kept after the first load
    e.respondWith(caches.open(FONTS).then(k=>k.match(r).then(m=>{
      const net=fetch(r).then(res=>{ if(res.ok||res.type==='opaque') k.put(r,res.clone()); return res; }).catch(()=>m);
      return m||net;
    })));
  }
  /* anything else, such as the class sheet, goes straight to the network and is never kept or changed */
});
