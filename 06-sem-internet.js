/* Abre sem internet: busca a versão nova primeiro e usa a cópia guardada se a rede falhar. */
const C='estudos';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.host==='api.github.com'||u.host.startsWith('gist.'))return;
  e.respondWith(fetch(e.request,u.origin===location.origin?{cache:'no-cache'}:{}).then(r=>{const c=r.clone();if(r.ok)e.waitUntil(caches.open(C).then(k=>k.put(e.request,c)));return r}).catch(async()=>(await caches.match(e.request,{ignoreSearch:true}))||Response.error()))});
