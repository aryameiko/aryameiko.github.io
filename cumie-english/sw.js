/* Cumie English: simpan aplikasi di HP agar cepat dibuka dan tetap jalan tanpa sinyal.
   VERSI diganti otomatis oleh build_web.py setiap kali ada isi yang berubah. */
/* Awalan "cumie-en-" khusus aplikasi ini: situs yang sama juga memuat game dan aplikasi Cumie lain. */
const V="cumie-en-0ea1795fa7";
const SHELL=["./","index.html","config.js","shim.js","firebase.js","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png","fonts/fredoka.woff2","fonts/nunito.woff2"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"reload"})))))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("cumie-en-")&&k!==V&&k!=="cumie-en-state").map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("message",e=>{if(e.data==="skip")self.skipWaiting()});
const STATE="__cumie_state";
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url);
  if(u.origin!==location.origin)return;
  if(u.pathname.endsWith("/"+STATE))return;
  const nav=r.mode==="navigate";
  const key=nav&&(u.pathname.endsWith("/")||u.pathname.endsWith("/index.html"))?"index.html":r;
  /* config.js: ambil yang terbaru dulu supaya pengaturan server langsung berlaku */
  if(u.pathname.endsWith("/config.js")){e.respondWith(fetch(r).then(n=>{if(n.ok){const c=n.clone();caches.open(V).then(x=>x.put(r,c))}return n}).catch(()=>caches.match(r)));return}
  /* lainnya: langsung dari simpanan (cepat di sinyal lemah), lalu perbarui diam-diam */
  e.respondWith(caches.open(V).then(async c=>{
    const hit=await c.match(key,{ignoreSearch:nav});
    const net=fetch(r).then(n=>{if(n.ok&&n.type==="basic")c.put(key,n.clone());return n}).catch(()=>null);
    if(hit){e.waitUntil(net);return hit}
    const n=await net;if(n)return n;
    if(nav)return (await c.match("index.html"))||Response.error();
    return Response.error();
  }));
});

/* ---------- pengingat ---------- */
const DAYKEY=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
async function readState(){try{const c=await caches.open("cumie-en-state");const r=await c.match(STATE);return r?await r.json():{}}catch(e){return {}}}
async function writeState(s){const c=await caches.open("cumie-en-state");await c.put(STATE,new Response(JSON.stringify(s),{headers:{"content-type":"application/json"}}))}
function show(title,body,tag){return self.registration.showNotification(title,{body,tag:tag||"cumie",icon:"icon-192.png",badge:"icon-192.png",data:{url:"./"}})}
/* tanpa server: Chrome Android memeriksa sekitar sekali sehari untuk aplikasi yang sudah dipasang */
self.addEventListener("periodicsync",e=>{if(e.tag!=="cumie-daily")return;e.waitUntil((async()=>{
  const s=await readState(),t=DAYKEY(),h=new Date().getHours();
  if(!s.on||s.last===t||s.told===t||h<(s.hour||17))return;
  s.told=t;await writeState(s);
  await show(s.streak>0?`🔥 Streak ${s.streak} hari menunggumu!`:"🦑 Kapten Cumie kangen!",s.streak>0?"Main 2 menit saja supaya streak-mu tidak putus.":"Yuk belajar 5 kata baru hari ini.");
})())});
/* dengan server (Web Push dari Supabase Edge Function "pengingat") */
self.addEventListener("push",e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data&&e.data.text()}}e.waitUntil((async()=>{const s=await readState();if(s.last===DAYKEY()&&d.skipIfPlayed!==false)return;await show(d.title||"🦑 Kapten Cumie kangen!",d.body||"Yuk belajar sebentar hari ini.",d.tag)})())});
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{for(const c of cs){if("focus" in c)return c.focus()}return self.clients.openWindow((e.notification.data&&e.notification.data.url)||"./")}))});
