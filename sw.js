const F=['./','game.js','manifest.json'];
addEventListener('install',e=>e.waitUntil(caches.open('v1').then(c=>c.addAll(F))));
addEventListener('fetch',e=>{if(e.request.method==='GET'&&!e.request.url.includes('events'))e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))});
