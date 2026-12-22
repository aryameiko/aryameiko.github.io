/* Cumie English: penghubung ke Firebase (versi web mandiri).
   1. Gerbang: setiap pemain wajib daftar atau masuk dengan email sebelum aplikasi dijalankan.
   2. window.claude.use("db"|"user"|"room"|"downloads") dengan bentuk yang sama seperti yang dipakai aplikasi.
   Data ada di Realtime Database, cabang CFG.root. Aturan aksesnya: firebase-aturan.json. */
(function(){
"use strict";
var CFG=window.CUMIE_CFG||{},hasCfg=!!(CFG.firebase&&CFG.firebase.apiKey);
var ROOT=(CFG.root||"cumieEnglish")+"/",APPKEY="belajar-inggris-v1",ACCT="cumie-en-akun",OWNER="cumie-en-pemilik",OWNED=[APPKEY,"cumie-e2e-v1"];
var LS={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}},del:function(k){try{localStorage.removeItem(k)}catch(e){}}};
var parse=function(s){try{return JSON.parse(s)}catch(e){return null}};
var acct=function(){var a=parse(LS.get(ACCT));return a&&typeof a.uid==="string"&&a.uid?a:null};
var clone=function(o){return o==null?o:JSON.parse(JSON.stringify(o))};

/* Satu HP bisa dipakai beberapa akun: progres dan kunci chat disimpan terpisah per akun. */
function claim(a){
  var o=LS.get(OWNER);
  if(o&&o!==a.uid){OWNED.forEach(function(k){var v=LS.get(k);if(v!=null)LS.set(k+":"+o,v);LS.del(k);var m=LS.get(k+":"+a.uid);if(m!=null){LS.set(k,m);LS.del(k+":"+a.uid)}})}
  LS.set(OWNER,a.uid);
  if(a.nick){var p=parse(LS.get(APPKEY))||{};if(!p.nick){p.nick=a.nick;LS.set(APPKEY,JSON.stringify(p))}delete a.nick;LS.set(ACCT,JSON.stringify(a))}
  if(a.by){var g=parse(LS.get(APPKEY))||{};g.safe=g.safe&&typeof g.safe==="object"?g.safe:{};if(!g.safe.by){g.safe.by=a.by;LS.set(APPKEY,JSON.stringify(g))}delete a.by;LS.set(ACCT,JSON.stringify(a))}
}

/* ---------- Firebase ---------- */
var F=null,auth=null,rdb=null,user=null,isAdmin=false,entering=false,libP=null;
function lib(){ /* firebase.js tidak menahan tampilan pertama */
  if(libP)return libP;
  libP=new Promise(function(res,rej){var s=document.createElement("script");s.src="firebase.js";s.async=true;s.onload=res;s.onerror=function(){libP=null;s.remove();rej({code:"auth/network-request-failed"})};document.head.appendChild(s)}).then(function(){
    if(auth)return;F=window.CumieFirebase;
    /* nama app sendiri: sesi masuknya terpisah dari Cumie Nav dan Cumie 3D di alamat yang sama */
    var app=F.initializeApp(CFG.firebase,"cumie-english");
    if(CFG.appCheckSiteKey&&!CFG.emu)try{F.initializeAppCheck(app,{provider:new F.ReCaptchaEnterpriseProvider(CFG.appCheckSiteKey),isTokenAutoRefreshEnabled:true})}catch(e){}
    auth=F.initializeAuth(app,{persistence:[F.indexedDBLocalPersistence,F.browserLocalPersistence],popupRedirectResolver:F.browserPopupRedirectResolver});
    auth.languageCode="id";
    if(CFG.emu)F.connectAuthEmulator(auth,"http://"+CFG.emu.auth,{disableWarnings:true});
    rdb=F.getDatabase(app,CFG.firebase.databaseURL);
    if(CFG.emu)F.connectDatabaseEmulator(rdb,CFG.emu.host,CFG.emu.port);
  });
  return libP;
}
var R=function(p){return F.ref(rdb,ROOT+p)};
var ready=(async function(){
  if(!hasCfg||!acct())return null;
  try{await lib()}catch(e){return null}
  await auth.authStateReady();user=auth.currentUser;
  /* sesi sudah tidak ada (misalnya akun dihapus): kembali ke halaman masuk */
  if(!user||user.uid!==acct().uid){LS.del(ACCT);location.reload();return new Promise(function(){})}
  F.onAuthStateChanged(auth,function(u){if(!u&&!entering){LS.del(ACCT);location.reload()}});
  try{isAdmin=(await within(F.get(R("admins/"+user.uid)),6000)).val()===true}catch(e){}
  return user;
})();
function within(p,ms){return Promise.race([p,new Promise(function(_,rej){setTimeout(function(){rej({code:"unavailable"})},ms)})])}
var norm=function(e){var m=String((e&&(e.code||""))+" "+((e&&e.message)||""));return {code:/permission.denied/i.test(m)?"permission_denied":"unavailable",message:m}};

/* ---------- db ---------- */
var snap=function(path,data){var d=clone(data);return {id:path.split("/").pop(),exists:data!=null,data:function(){return d==null?undefined:Object.freeze(clone(d))},metadata:{fromCache:false}}};
var unwrap=function(v){return v&&typeof v.j==="string"?parse(v.j):null};
var depth=function(p){return p.split("/").length};
var IZIN={kls:function(d){var o={};((d&&d.cls)||[]).forEach(function(c){(c.m||[]).forEach(function(u){o[u]=1})});return Object.keys(o)},kres:function(d){return ((d&&d.tc)||[]).slice()}};
/* chat/<uid> -> d/chat/<uid>; data/users/<uid>/save -> save/<uid>; media/<uid>/items/<id> -> media/<uid>/<id> */
function where(path){var s=path.split("/");if(s[0]==="data")return "save/"+s[2];if(s[0]==="media")return "media/"+s[1]+"/"+s[3];return "d/"+s[0]+"/"+s[1]}
var COLS={};
function emitCol(n){var c=COLS[n];if(!c||!c.loaded)return;var docs=[];c.map.forEach(function(v,k){docs.push(snap(k,v))});var s={docs:docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false}};c.subs.forEach(function(f){try{f.ok(s)}catch(e){}})}
function soon(n){var c=COLS[n];clearTimeout(c.t);c.t=setTimeout(function(){emitCol(n)},30)}
function local(path,data){if(depth(path)!==2)return;var n=path.split("/")[0],c=COLS[n];if(!c)return;if(data==null)c.map.delete(path);else c.map.set(path,clone(data));emitCol(n)}
function watchCol(n){
  if(COLS[n])return COLS[n];
  var c=COLS[n]={map:new Map(),subs:new Set(),loaded:false};
  var fail=function(e){c.err=norm(e);c.subs.forEach(function(f){f.err&&f.err(c.err)})};
  if(!IZIN[n]){
    var raw=new Map(); /* hanya dokumen yang berubah yang dibaca ulang */
    F.onValue(R("d/"+n),function(s){var seen=new Set();s.forEach(function(x){var k=n+"/"+x.key,v=x.val();seen.add(k);if(!v||raw.get(k)===v.j)return;raw.set(k,v.j);var d=unwrap(v);if(d)c.map.set(k,d)});Array.from(c.map.keys()).forEach(function(k){if(!seen.has(k)){c.map.delete(k);raw.delete(k)}});c.loaded=true;emitCol(n)},fail);
    return c;
  }
  /* kls dan kres: hanya dokumen sendiri dan yang diizinkan pemiliknya */
  var offs=new Map(),wait=null;
  var done=function(){if(!c.loaded&&wait&&!wait.size){c.loaded=true;emitCol(n)}else if(c.loaded)soon(n)};
  var add=function(u){offs.set(u,F.onValue(R("d/"+n+"/"+u),function(s){var d=unwrap(s.val());if(d)c.map.set(n+"/"+u,d);else c.map.delete(n+"/"+u);wait.delete(u);done()},function(){c.map.delete(n+"/"+u);offs.delete(u);wait.delete(u);done()}))};
  F.onValue(R("izin/"+n+"/"+user.uid),function(s){var want=new Set(Object.keys(s.val()||{}));want.add(user.uid);
    if(!wait)wait=new Set(want);
    Array.from(offs.keys()).forEach(function(u){if(!want.has(u)){var o=offs.get(u);offs.delete(u);if(o)o();c.map.delete(n+"/"+u);wait.delete(u)}});
    want.forEach(function(u){if(!offs.has(u))add(u)});done();
  },fail);
  return c;
}
async function izinSync(n,before,after){
  var a=IZIN[n](before),b=IZIN[n](after),jobs=[];
  b.forEach(function(u){if(u!==user.uid&&a.indexOf(u)<0)jobs.push(F.set(R("izin/"+n+"/"+u+"/"+user.uid),true))});
  a.forEach(function(u){if(b.indexOf(u)<0)jobs.push(F.remove(R("izin/"+n+"/"+u+"/"+user.uid)))});
  await Promise.all(jobs);
}
async function certSync(before,after){ /* satu catatan per nomor, supaya sekolah bisa mengecek tanpa akun */
  var a=((before&&before.c)||[]),b=((after&&after.c)||[]),ids=b.map(function(x){return x.id});
  await Promise.all(b.map(function(x){return F.set(R("cek/"+x.id),{o:user.uid,j:JSON.stringify(x)})}).concat(a.filter(function(x){return ids.indexOf(x.id)<0}).map(function(x){return F.remove(R("cek/"+x.id))})));
}
function makeDb(){
  return Object.freeze({
    doc:function(path){path=String(path);if(depth(path)%2)throw {code:"invalid_argument",message:"bukan dokumen"};var n=path.split("/")[0],at=where(path);
      var read=async function(){try{return unwrap((await F.get(R(at))).val())}catch(e){throw norm(e)}};
      return Object.freeze({
        get:async function(){return snap(path,await read())},
        set:async function(obj){var data=clone(obj),mine=at.split("/")[2]===user.uid,side=mine&&(IZIN[n]||n==="cert"),old=side?await read():null;
          try{if(IZIN[n]&&mine)await izinSync(n,old,data);if(n==="cert"&&mine)await certSync(old,data);await F.set(R(at),{j:JSON.stringify(data),u:F.serverTimestamp()})}catch(e){throw norm(e)}
          local(path,data)},
        update:async function(obj){return this.set(Object.assign({},(await read())||{},clone(obj)))},
        delete:async function(){try{var mine=at.split("/")[2]===user.uid;if(mine&&IZIN[n])await izinSync(n,await read(),null);if(mine&&n==="cert")await certSync(await read(),null);await F.remove(R(at))}catch(e){throw norm(e)}local(path,null)}
      })},
    collection:function(n){n=String(n);if(n.indexOf("/")>=0)throw {code:"invalid_argument",message:"hanya koleksi utama"};return Object.freeze({
      onSnapshot:function(ok,err){var c=watchCol(n),f={ok:ok,err:err};c.subs.add(f);if(c.loaded)setTimeout(function(){emitCol(n)},0);else if(c.err&&err)setTimeout(function(){err(c.err)},0);return function(){c.subs.delete(f)}},
      get:async function(){var docs=[];try{(await F.get(R("d/"+n))).forEach(function(x){var d=unwrap(x.val());if(d)docs.push(snap(n+"/"+x.key,d))})}catch(e){throw norm(e)}return {docs:docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false}}}
    })}
  });
}
/* ---------- user ---------- */
function makeUser(){
  return Object.freeze({
    id:async function(){return user.uid},
    isOwner:async function(){return isAdmin},
    can:async function(){return true},
    profiles:async function(ids){var out={},c=COLS.pub;(ids||[]).forEach(function(u){var d=c&&c.map.get("pub/"+u);out[u]={name:(d&&typeof d.nm==="string"&&d.nm)||"Pelajar"}});return out},
    profile:async function(){return {name:"Pelajar"}}
  });
}
/* ---------- room: siapa yang online + pesan singkat (sapaan, duel, kuis) ---------- */
var leave=async function(){};
function makeRoom(){
  var uid=user.uid,peerFns=[],handlers={},peers=[],mine=null,conn=F.push(R("on/"+uid)),off=0;
  F.onValue(F.ref(rdb,".info/serverTimeOffset"),function(s){off=+s.val()||0});
  var put=function(){if(mine!=null)F.set(conn,mine).catch(function(){})};
  F.onValue(F.ref(rdb,".info/connected"),function(s){if(s.val()===true)F.onDisconnect(conn).remove().then(put,function(){})});
  F.onValue(R("on"),function(s){peers=[];s.forEach(function(x){var v=x.val(),k=Object.keys(v||{}).sort().pop();if(k)peers.push({by:x.key,isMe:x.key===uid,presence:parse(v[k])||{},kind:"user",guest:false})});peerFns.forEach(function(f){try{f({peers:peers})}catch(e){}})},function(){});
  leave=async function(){mine=null;await F.remove(conn)};
  var listen=function(t){var seen=new Set(),born=Date.now()+off;
    F.onValue(F.query(R("msg/"+t),F.orderByChild("t"),F.startAt(born)),function(s){s.forEach(function(x){if(seen.has(x.key))return;var m=x.val();if(!m)return;seen.add(x.key);if(m.by===uid)return;var d=parse(m.d);(handlers[t]||[]).forEach(function(f){try{f({by:m.by,isMe:false,guest:false,data:d})}catch(e){}})});if(seen.size>2000)seen=new Set(Array.from(seen).slice(-500))},function(){})};
  return Object.freeze({
    onPeers:function(f){peerFns.push(f);return function(){peerFns=peerFns.filter(function(x){return x!==f})}},
    peers:function(){return peers},
    presence:async function(p){mine=JSON.stringify(p||{});put()},
    emit:async function(t,d){var m=F.push(R("msg/"+t));try{await F.set(m,{by:uid,d:JSON.stringify(d),t:F.serverTimestamp()})}catch(e){throw norm(e)}setTimeout(function(){F.remove(m).catch(function(){})},8000);F.onDisconnect(m).remove().catch(function(){})},
    on:function(t,f){if(!handlers[t]){handlers[t]=[];listen(t)}handlers[t].push(f);return function(){handlers[t]=handlers[t].filter(function(x){return x!==f})}}
  });
}
/* ---------- unduhan ---------- */
var downloads=Object.freeze({save:async function(o){var u=URL.createObjectURL(o.data),a=document.createElement("a");a.href=u;a.download=o.filename||"file";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},5000);return true}});

var cache={};
window.claude=Object.freeze({use:function(name){
  if(cache[name])return cache[name];
  cache[name]=(async function(){
    if(name==="downloads")return downloads;
    await ready;if(!user)return null;
    return name==="db"?makeDb():name==="user"?makeUser():name==="room"?makeRoom():null;
  })();
  return cache[name];
}});

/* ---------- akun ---------- */
var MSG={
  "auth/email-already-in-use":"Email ini sudah terdaftar. Pilih “Sudah punya akun” lalu masuk. Akun Cumie Nav bisa dipakai di sini.",
  "auth/invalid-email":"Tulis email yang benar, misalnya nama@contoh.com.",
  "auth/weak-password":"Kata sandi terlalu lemah. Pakai minimal 8 huruf atau angka.",
  "auth/invalid-credential":"Email atau kata sandi salah.","auth/wrong-password":"Email atau kata sandi salah.","auth/user-not-found":"Email atau kata sandi salah.",
  "auth/user-disabled":"Akun ini dinonaktifkan oleh pengelola.",
  "auth/too-many-requests":"Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.",
  "auth/network-request-failed":"Tidak ada internet. Daftar atau masuk pertama kali butuh internet, setelah itu bisa main offline.",
  "auth/account-exists-with-different-credential":"Email ini sudah punya akun dengan kata sandi. Masuk dengan email dan kata sandi.",
  "auth/firebase-app-check-token-is-invalid":"Pemeriksaan keamanan gagal. Muat ulang halaman, dan matikan pemblokir iklan untuk situs ini."
};
var say=function(e){return MSG[e&&e.code]||"Belum berhasil. Coba lagi sebentar lagi."};
function enter(u,nick,by){LS.set(ACCT,JSON.stringify({uid:u.uid,email:u.email||"",by:by||0,pw:(u.providerData||[]).some(function(x){return x.providerId==="password"}),nick:nick||(u.displayName||"").split(" ")[0].slice(0,24)}));location.reload()}
window.CUMIE_AUTH=Object.freeze({
  ready:ready,
  server:function(){return hasCfg},
  signed:function(){return !!acct()},
  guest:function(){return false},
  email:function(){return (acct()||{}).email||""},
  out:async function(){entering=true;try{await lib();await within(leave(),1500).catch(function(){});await F.signOut(auth)}catch(e){}LS.del(ACCT);location.reload()},
  /* menghapus semua data Cumie English di server. Akun emailnya tetap ada karena dipakai juga di Cumie Nav. */
  wipe:async function(){await ready;if(!user)throw {code:"unavailable"};await wipeData();
    entering=true;forget();await F.signOut(auth);location.reload()},
  hasPw:function(){return user?user.providerData.some(function(x){return x.providerId==="password"}):!!(acct()||{}).pw},
  /* menghapus data Cumie English, lalu akun emailnya (akun yang sama dengan Cumie Nav) */
  remove:async function(pw){await ready;if(!user)throw {code:"unavailable"};
    if(pw)await F.reauthenticateWithCredential(user,F.EmailAuthProvider.credential(user.email,pw));
    else await F.reauthenticateWithPopup(user,new F.GoogleAuthProvider());
    await wipeData();entering=true;await F.deleteUser(user);forget();location.reload()}
});
function forget(){OWNED.forEach(function(k){LS.del(k)});LS.del(OWNER);LS.del(ACCT)}
async function wipeData(){var db=makeDb(),u=user.uid;
    for(const n of ["chat","story"]){var d=await db.doc(n+"/"+u).get(),x=d.exists?d.data():{};for(const m of (x.msgs||[]).concat(x.items||[]))if(m&&m.img)await F.remove(R("media/"+u+"/"+m.img))}
    for(const n of ["kls","kres","cert","chat","pub","story","kcode","kreq","kmsg","liga","ortu"])await db.doc(n+"/"+u).delete();
    try{var on=await F.get(R("d/rep/"+u));if(on.exists())await F.remove(R("d/rep/"+u))}catch(e){}
    await leave();await F.remove(R("save/"+u));
}
/* cek sertifikat: boleh tanpa akun */
if(hasCfg)window.CUMIE_CERT=Object.freeze({check:async function(id){if(!/^[A-Z0-9-]{4,30}$/.test(id))return null;await lib();var v=(await within(F.get(R("cek/"+id)),10000)).val();return v?parse(v.j):null}});
/* hitungan pemakaian (tanpa id pemain) */
if(hasCfg)window.CUMIE_STAT=Object.freeze({
  hit:function(ev){ready.then(function(){if(user){var d=new Date(Date.now()+7*36e5).toISOString().slice(0,10);F.set(R("stats/"+d+"/"+ev),F.increment(1)).catch(function(){})}})},
  read:async function(){await ready;if(!user)throw {code:"no_server"};var out=[];(await F.get(R("stats"))).forEach(function(d){d.forEach(function(e){out.push({day:d.key,ev:e.key,n:e.val()})})});return out.reverse()}
});

/* ---------- gerbang daftar/masuk ---------- */
var CSS="#masuk{position:fixed;inset:0;z-index:99990;overflow:auto;background:linear-gradient(#5cc3f2,#2540b5);display:flex;padding:16px;font:17px/1.45 Nunito,system-ui,sans-serif;color:#0d1640}#masuk *{box-sizing:border-box}#masuk form{margin:auto;width:100%;max-width:420px;background:#fff;border-radius:24px;padding:20px;box-shadow:0 12px 40px rgba(13,22,64,.35)}#masuk h1{font:600 27px/1.15 Fredoka,sans-serif;margin:6px 0 4px;text-align:center}#masuk p{margin:0 0 12px;text-align:center}#masuk img{display:block;width:84px;height:84px;margin:0 auto;border-radius:22px}#masuk label{display:block;font-weight:800;margin:10px 0 4px}#masuk input:not([type=checkbox]){width:100%;font:inherit;padding:12px;border-radius:14px;border:2px solid #c3cae8;background:#fff;color:#0d1640}#masuk input:focus-visible,#masuk button:focus-visible{outline:3px solid #ffb703;outline-offset:2px}#masuk button{font:800 17px Nunito,sans-serif;cursor:pointer;min-height:48px;border-radius:14px;border:0;padding:10px 14px;color:#0d1640}#masuk button:disabled{opacity:.55}#masuk .go{width:100%;background:#ffd23f;margin-top:14px;font-size:19px}#masuk .g{width:100%;background:#fff;border:2px solid #c3cae8;display:flex;gap:10px;align-items:center;justify-content:center}#masuk .seg{display:flex;gap:6px;background:#eef1ff;border-radius:16px;padding:4px;margin:0 0 12px}#masuk .seg button{flex:1;background:none;min-height:44px}#masuk .seg [aria-pressed=true]{background:#1d3fbb;color:#fff}#masuk .or{display:flex;align-items:center;gap:10px;color:#4d5680;margin:12px 0 2px;font-size:15px}#masuk .or:before,#masuk .or:after{content:'';flex:1;height:1px;background:#c3cae8}#masuk .ok{display:flex;gap:10px;align-items:flex-start;font-weight:600;font-size:15px;margin:14px 0 0}#masuk .ok input{width:22px;height:22px;flex:none;margin:0}#masuk .lk{background:none;text-decoration:underline;width:100%;color:#1d3fbb;min-height:44px}#masuk .er{color:#b3123a;font-weight:800;text-align:center;min-height:1.4em;margin:10px 0 0}#masuk .er.fine{color:#0b6b3a}#masuk small{color:#4d5680;display:block;margin-top:4px}#masuk .kid{background:#fff6d6;border-radius:16px;padding:12px;margin-top:12px}#masuk a{color:#1d3fbb}";
var GG='<svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
var esc=function(s){return String(s||"").replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
function gate(){
  var st=document.createElement("style");st.textContent=CSS;document.head.appendChild(st);
  var el=document.createElement("div");el.id="masuk";document.body.appendChild(el);
  var mode=LS.get(OWNER)?"old":"new",val={},busy=false;
  var q=function(n){return el.querySelector("[name="+n+"]")};
  var err=function(t,fine){var e=el.querySelector(".er");e.textContent=t;e.className="er"+(fine?" fine":"")};
  var lock=function(b){busy=b;el.querySelectorAll("button").forEach(function(x){x.disabled=b})};
  var keep=function(){["email","nick","by"].forEach(function(n){if(q(n))val[n]=q(n).value.trim()});if(q("ok"))val.ok=q("ok").checked};
  var year=function(v){v=parseInt(v,10);var n=new Date().getFullYear();return v>=n-110&&v<=n-3?v:0};
  /* pertanyaan umur netral; untuk anak, bagian berikutnya diisi orang dewasa */
  var sum=[6+Math.floor(Math.random()*4),12+Math.floor(Math.random()*8)];
  var ages=function(){if(mode!=="new")return true;var y=year(val.by),n=new Date().getFullYear();
    if(!y){err("Tulis tahun lahir pemain dengan 4 angka.");q("by").focus();return false}
    if(n-y>18&&!val.kid)return true;
    if(!val.kid){var pw=q("pw").value;val.kid=true;paint();q("pw").value=pw;err("Bagian “Untuk orang tua” diisi oleh orang tua atau guru.");q("ay").focus();return false}
    var a=year(q("ay").value);if(!a||n-a<=18||parseInt(q("aq").value,10)!==sum[0]*sum[1]){err("Bagian “Untuk orang tua” belum cocok. Minta orang dewasa mengisinya.");return false}
    return true};
  var agreed=function(){keep();if(!ages())return false;if(mode==="new"&&!val.ok){err("Centang dulu kotak persetujuan di bawah.");q("ok").focus();return false}return true};
  function paint(){var n=mode==="new";
    el.innerHTML='<form novalidate><img src="icon-192.png" alt="Kapten Cumie" width="84" height="84"><h1>'+(n?"Daftar Cumie English":"Masuk ke Cumie English")+'</h1><p>'+(n?"Gratis. Daftar sekali, progresmu tersimpan di semua HP.":"Akun Cumie Nav juga bisa dipakai di sini.")+'</p>'
    +'<div class="seg"><button type="button" data-m="new" aria-pressed="'+n+'">Daftar baru</button><button type="button" data-m="old" aria-pressed="'+!n+'">Sudah punya akun</button></div>'
        +(n?'<label for="mkY">Tahun lahir pemain</label><input id="mkY" name="by" type="text" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="Contoh: 2001" value="'+esc(val.by)+'"'+(val.kid?" readonly":"")+'>':"")
    +(n&&val.kid?'<div class="kid"><b>Untuk orang tua</b><label for="mkA">Tahun lahir orang tua atau guru</label><input id="mkA" name="ay" type="text" inputmode="numeric" maxlength="4" autocomplete="off"><label for="mkQ">Berapa '+sum[0]+' × '+sum[1]+'?</label><input id="mkQ" name="aq" type="text" inputmode="numeric" maxlength="4" autocomplete="off"></div>':"")
    +'<button type="button" class="g" data-g'+(n?' style="margin-top:14px"':'')+'>'+GG+(n?"Daftar dengan Google":"Masuk dengan Google")+'</button><div class="or">atau dengan email</div>'
    +(n?'<label for="mkN">Nama panggilan</label><input id="mkN" name="nick" maxlength="24" autocomplete="nickname" value="'+esc(val.nick)+'"><small>Terlihat di ranking. Jangan pakai nama lengkap.</small>':"")
    +'<label for="mkE">Email</label><input id="mkE" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="nama@contoh.com" value="'+esc(val.email)+'">'+(n?'<small>Untuk anak, pakai email orang tua. Pemain lain tidak bisa melihat email ini.</small>':"")
    +'<label for="mkP">Kata sandi</label><input id="mkP" name="pw" type="password" autocomplete="'+(n?"new-password":"current-password")+'"'+(n?' placeholder="Minimal 8 huruf atau angka"':"")+'>'
    +(n?'<label class="ok"><input type="checkbox" name="ok"'+(val.ok?" checked":"")+'><span>Saya setuju dengan <a href="privasi.html" target="_blank" rel="noopener">kebijakan privasi</a> dan <a href="aturan.html" target="_blank" rel="noopener">aturan pakai</a>. Untuk anak, orang tua yang menyetujui.</span></label>':"")
    +'<div class="er" role="alert"></div><button class="go">'+(n?"Daftar dan mulai main":"Masuk")+'</button>'+(n?"":'<button type="button" class="lk" data-f>Lupa kata sandi?</button>')+'</form>';
    if(navigator.onLine===false)err(MSG["auth/network-request-failed"]);
  }
  var run=async function(fn){if(busy)return;err("");lock(true);entering=true;try{await lib();var u=await fn();if(u)return enter(u,mode==="new"?val.nick:"",mode==="new"?year(val.by):0)}catch(e){if(!/popup-closed|cancelled-popup|user-cancelled/.test(e&&e.code||""))err(say(e))}lock(false)};
  el.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;
    if(b.dataset.m){keep();mode=b.dataset.m;return paint()}
    if("g" in b.dataset){if(!agreed())return;return run(async function(){var g=new F.GoogleAuthProvider();g.setCustomParameters({prompt:"select_account"});
      var ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),app=navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
      if(ios&&app){await F.signInWithRedirect(auth,g);return null}
      try{return (await F.signInWithPopup(auth,g)).user}catch(x){if(/popup-blocked|operation-not-supported/.test(x.code||"")){await F.signInWithRedirect(auth,g);return null}throw x}})}
    if("f" in b.dataset){keep();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.email))return err("Tulis emailmu dulu di atas, lalu ketuk “Lupa kata sandi?” lagi.");
      return run(async function(){try{await F.sendPasswordResetEmail(auth,val.email)}catch(x){if(x.code!=="auth/user-not-found")throw x}err("Kalau email itu terdaftar, tautan untuk mengganti kata sandi sudah dikirim.",true);return null})}
  });
  el.addEventListener("submit",function(e){e.preventDefault();keep();var pw=q("pw").value;
    if(mode==="new"){val.nick=val.nick.replace(/\s+/g," ");if(val.nick.length<2){q("nick").focus();return err("Tulis nama panggilan, minimal 2 huruf.")}}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.email)){q("email").focus();return err(MSG["auth/invalid-email"])}
    if(mode==="new"&&pw.length<8){q("pw").focus();return err("Kata sandi minimal 8 huruf atau angka.")}
    if(!pw){q("pw").focus();return err("Tulis kata sandimu.")}
    if(!agreed())return;
    run(async function(){return (mode==="new"?await F.createUserWithEmailAndPassword(auth,val.email,pw):await F.signInWithEmailAndPassword(auth,val.email,pw)).user});
  });
  paint();
  /* kembali dari halaman Google (dipakai kalau popup tidak bisa) */
  lib().then(function(){return F.getRedirectResult(auth)}).then(function(c){if(c&&c.user){entering=true;enter(c.user,"")}},function(e){if(e&&e.code&&e.code!=="auth/network-request-failed")err(say(e))});
}
/* Dipanggil build di akhir halaman. Kode aplikasi baru dijalankan kalau sudah masuk (atau sedang mengecek sertifikat). */
window.CUMIE_START=function(){
  var a=acct(),cek=/^#cek=/.test(location.hash);
  if(hasCfg&&!a&&!cek)return gate();
  if(a)claim(a);
  var src=document.getElementById("cumieApp"),s=document.createElement("script");s.textContent=src.textContent;src.remove();document.body.appendChild(s);
  /* hanya mengecek sertifikat: begitu kotaknya ditutup, kembali ke halaman daftar */
  if(hasCfg&&!a){var ada=false;new MutationObserver(function(){var x=!!document.getElementById("cekLayer");if(ada&&!x)location.replace(location.pathname);ada=x}).observe(document.body,{childList:true})}
};
})();
