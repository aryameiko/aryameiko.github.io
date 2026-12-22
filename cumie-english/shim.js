/* Cumie English: penghubung ke server Supabase (versi web mandiri).
   Menyediakan window.claude.use("db"|"user"|"room"|"downloads") dengan bentuk yang sama
   seperti yang dipakai aplikasi, sehingga kode aplikasi tidak perlu diubah. */
(function(){
"use strict";
var CFG=window.CUMIE_CFG||{};
var hasCfg=!!(CFG.url&&CFG.key&&/^https:\/\//.test(CFG.url));
var sb=null,sess=null,isAdmin=false,quiet=false;
/* supabase.js (218 KB) hanya diunduh kalau server sudah diisi di config.js, dan tidak menahan tampilan pertama */
function loadLib(){return new Promise(function(res,rej){if(window.supabase&&window.supabase.createClient)return res();var s=document.createElement("script");s.src="supabase.js";s.async=true;s.onload=function(){res()};s.onerror=function(){rej(new Error("supabase.js gagal dimuat"))};document.head.appendChild(s)})}
var ready=(async function(){
  if(!hasCfg)return null;
  try{await loadLib()}catch(e){hasCfg=false;return null}
  if(!window.supabase||!window.supabase.createClient){hasCfg=false;return null}
  sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
  try{var r=await sb.auth.getSession();sess=r.data.session||null}catch(e){sess=null}
  sb.auth.onAuthStateChange(function(ev,s){var had=!!sess;sess=s||null;if(quiet)return;if(ev==="SIGNED_IN"&&!had)location.reload();if(ev==="SIGNED_OUT"&&had)location.reload()});
  /* tanpa email: masuk otomatis sebagai tamu (perlu "Allow anonymous sign-ins" di Supabase) */
  if(!sess&&CFG.guest!==false){quiet=true;try{var g=await sb.auth.signInAnonymously();if(!g.error)sess=g.data.session||null}catch(e){}quiet=false}
  if(sess){try{var a=await sb.from("admins").select("uid").eq("uid",sess.user.id).maybeSingle();isAdmin=!!(a.data)}catch(e){}}
  return sess;
})();
var norm=function(e){var m=(e&&e.message)||"";return {code:/row-level security|permission|not allowed|violates/i.test(m)?"permission_denied":/JWT|auth/i.test(m)?"unauthenticated":"unavailable",message:m}};
var clone=function(o){return o==null?o:JSON.parse(JSON.stringify(o))};
var snap=function(path,data){var id=path.split("/").pop();var d=clone(data);return {id:id,exists:data!=null,data:function(){return d==null?undefined:Object.freeze(clone(d))},metadata:{fromCache:false}}};
var colOf=function(p){return p.split("/")[0]};
var depth=function(p){return p.split("/").length};

/* ----- db ----- */
var COLS={};
function emitCol(name){var c=COLS[name];if(!c||!c.loaded)return;var docs=[];c.map.forEach(function(v,k){docs.push(snap(k,v))});var s={docs:docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false}};c.subs.forEach(function(f){try{f.ok(s)}catch(e){}})}
function local(path,data){var n=colOf(path);var c=COLS[n];if(!c||depth(path)!==2)return;if(data==null)c.map.delete(path);else c.map.set(path,clone(data));emitCol(n)}
function watchCol(name){
  if(COLS[name])return COLS[name];
  var c=COLS[name]={map:new Map(),subs:new Set(),loaded:false};
  sb.from("docs").select("path,data").eq("col",name).eq("depth",2).limit(5000).then(function(r){
    if(r.error){c.subs.forEach(function(f){f.err&&f.err(norm(r.error))});return}
    (r.data||[]).forEach(function(row){c.map.set(row.path,row.data)});c.loaded=true;emitCol(name);
  });
  sb.channel("col-"+name).on("postgres_changes",{event:"*",schema:"public",table:"docs",filter:"col=eq."+name},function(ch){
    var row=ch.new&&ch.new.path?ch.new:null,old=ch.old&&ch.old.path?ch.old:null;
    if(ch.eventType==="DELETE"&&old){if(depth(old.path)===2&&colOf(old.path)===name){c.map.delete(old.path);emitCol(name)}return}
    if(row&&row.depth===2){c.map.set(row.path,row.data);emitCol(name)}
  }).subscribe();
  /* DELETE tidak bisa disaring per kolom: dengarkan juga tanpa filter */
  sb.channel("del-"+name).on("postgres_changes",{event:"DELETE",schema:"public",table:"docs"},function(ch){var old=ch.old||{};if(old.path&&colOf(old.path)===name&&depth(old.path)===2&&c.map.has(old.path)){c.map.delete(old.path);emitCol(name)}}).subscribe();
  return c;
}
function makeDb(){
  return Object.freeze({
    doc:function(path){path=String(path);if(depth(path)%2)throw {code:"invalid_argument",message:"bukan dokumen"};return Object.freeze({
      get:async function(){var r=await sb.from("docs").select("data").eq("path",path).maybeSingle();if(r.error)throw norm(r.error);return snap(path,r.data?r.data.data:null)},
      set:async function(obj){var data=clone(obj);var own=path.indexOf("data/users/")===0?path.split("/")[2]:path.split("/")[1];if(own!==sess.user.id){var u=await sb.from("docs").update({data:data,updated_at:new Date().toISOString()}).eq("path",path);if(u.error)throw norm(u.error);local(path,data);return}var r=await sb.from("docs").upsert({path:path,col:colOf(path),data:data,updated_at:new Date().toISOString()},{onConflict:"path"});if(r.error)throw norm(r.error);local(path,data)},
      update:async function(obj){var g=await this.get();var cur=g.exists?g.data():{};var n=Object.assign({},cur,clone(obj));return this.set(n)},
      delete:async function(){var r=await sb.from("docs").delete().eq("path",path);if(r.error)throw norm(r.error);local(path,null)}
    })},
    collection:function(name){name=String(name);if(name.indexOf("/")>=0)throw {code:"invalid_argument",message:"hanya koleksi utama"};return Object.freeze({
      onSnapshot:function(ok,err){var c=watchCol(name);var f={ok:ok,err:err};c.subs.add(f);if(c.loaded)setTimeout(function(){emitCol(name)},0);return function(){c.subs.delete(f)}},
      get:async function(){var r=await sb.from("docs").select("path,data").eq("col",name).eq("depth",2).limit(5000);if(r.error)throw norm(r.error);var docs=(r.data||[]).map(function(x){return snap(x.path,x.data)});return {docs:docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false}}}
    })}
  });
}
/* ----- user ----- */
function makeUser(){
  var uid=sess.user.id;
  return Object.freeze({
    id:async function(){return uid},
    isOwner:async function(){return isAdmin},
    can:async function(){return true},
    profiles:async function(ids){var out={};var c=COLS.pub;(ids||[]).forEach(function(u){var d=c&&c.map.get("pub/"+u);out[u]={name:(d&&typeof d.nm==="string"&&d.nm)||"Pelajar"}});return out},
    profile:async function(){return {name:"Pelajar"}}
  });
}
/* ----- room: siapa yang online + pesan singkat (sapaan, duel) ----- */
function makeRoom(){
  var uid=sess.user.id,peerFns=[],handlers={},mine={};
  var ch=sb.channel("cumie-room",{config:{presence:{key:uid},broadcast:{self:false,ack:true}}});
  var list=function(){var st=ch.presenceState()||{};return Object.keys(st).map(function(k){var a=st[k]||[];var last=a[a.length-1]||{};return {by:k,isMe:k===uid,presence:last.p||{},kind:"user",guest:false}})};
  ch.on("presence",{event:"sync"},function(){var p=list();peerFns.forEach(function(f){try{f({peers:p})}catch(e){}})});
  ["wave","duel","kuis"].forEach(function(t){ch.on("broadcast",{event:t},function(m){var pl=m.payload||{};if(typeof pl.by!=="string")return;(handlers[t]||[]).forEach(function(f){try{f({by:pl.by,isMe:pl.by===uid,guest:false,data:pl.d})}catch(e){}})})});
  var subscribed=new Promise(function(res){ch.subscribe(function(s){if(s==="SUBSCRIBED"){res();if(mine.p)ch.track(mine)}})});
  return Object.freeze({
    onPeers:function(f){peerFns.push(f);return function(){peerFns=peerFns.filter(function(x){return x!==f})}},
    peers:list,
    presence:async function(p){mine={p:clone(p)};await subscribed;await ch.track(mine)},
    emit:async function(t,d){await subscribed;var r=await ch.send({type:"broadcast",event:t,payload:{by:uid,d:clone(d)}});if(r!=="ok")throw {code:"unavailable"}},
    on:function(t,f){(handlers[t]=handlers[t]||[]).push(f);return function(){handlers[t]=handlers[t].filter(function(x){return x!==f})}}
  });
}
/* ----- unduhan ----- */
var downloads=Object.freeze({save:async function(o){var u=URL.createObjectURL(o.data),a=document.createElement("a");a.href=u;a.download=o.filename||"file";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},5000);return true}});

/* ----- AI (Kapten Cumie, koreksi tulisan) lewat fungsi server "ngobrol" ----- */
function makeSample(){
  var call=async function(input){var r=await sb.functions.invoke("ngobrol",{body:{input:input}});
    if(r.error){var st=r.error.context&&r.error.context.status;throw {code:st===429?"rate_limited":st===401?"not_granted":"unavailable",message:String(r.error.message||"")}}
    var d=r.data||{};if(d.error)throw {code:d.error==="limit"?"rate_limited":"unavailable",message:String(d.error)};return {text:String(d.text||""),truncated:!!d.truncated}};
  var f=function(input){return call(input)};
  f.json=async function(input){var t=(await call(typeof input==="string"?input+"\n\nAnswer with one JSON object only, no other text.":input)).text;var m=t.match(/\{[\s\S]*\}/);if(!m)throw {code:"bad_json"};return JSON.parse(m[0])};
  f.limits=async function(){return {images:false,webSearch:false}};
  return Object.freeze(f);
}
var cache={};
window.claude=Object.freeze({use:function(name){
  if(cache[name])return cache[name];
  cache[name]=(async function(){
    if(name==="downloads")return downloads;
    await ready;if(!sb||!sess)return null;
    if(name==="db")return makeDb();
    if(name==="user")return makeUser();
    if(name==="room")return makeRoom();
    if(name==="sample")return CFG.ai?makeSample():null;
    return null;
  })();
  return cache[name];
}});
/* ----- masuk akun ----- */
window.CUMIE_AUTH=Object.freeze({
  ready:ready,
  server:function(){return hasCfg},
  signed:function(){return !!sess},
  guest:function(){return !!(sess&&sess.user&&sess.user.is_anonymous)},
  email:function(){return sess&&sess.user?sess.user.email||"":""},
  send:async function(email){await ready;if(!sb)throw {code:"no_server"};if(sess&&sess.user&&sess.user.is_anonymous){var u=await sb.auth.updateUser({email:email},{emailRedirectTo:location.origin+location.pathname});if(u.error)throw u.error;return "link"}var r=await sb.auth.signInWithOtp({email:email,options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:true}});if(r.error)throw r.error},
  verify:async function(email,code){await ready;var r=await sb.auth.verifyOtp({email:email,token:code,type:"email"});if(r.error)throw r.error},
  other:async function(email){await ready;quiet=false;var r=await sb.auth.signInWithOtp({email:email,options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:false}});if(r.error)throw r.error},
  out:async function(){await ready;if(sb)await sb.auth.signOut()}
});
/* ----- cek sertifikat (boleh tanpa masuk akun) ----- */
if(hasCfg)window.CUMIE_CERT=Object.freeze({
  check:async function(id){await ready;if(!sb)throw {code:"no_server"};var r=await sb.rpc("cert_check",{p_id:id});if(r.error)throw norm(r.error);return r.data||null}
});
/* ----- hitungan pemakaian (tanpa id pemain) ----- */
if(hasCfg)window.CUMIE_STAT=Object.freeze({
  hit:function(ev){ready.then(function(){if(sb)sb.rpc("hit",{ev:ev}).then(function(){},function(){})})},
  read:async function(){await ready;if(!sb)throw {code:"no_server"};var r=await sb.from("stats").select("day,ev,n").order("day",{ascending:false}).limit(600);if(r.error)throw norm(r.error);return r.data||[]}
});
/* ----- notifikasi push (aktif kalau config.js berisi vapid) ----- */
var b64ToU8=function(s){var p="=".repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,"+").replace(/_/g,"/")),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
window.CUMIE_PUSH=Object.freeze({
  ok:function(){return hasCfg&&!!CFG.vapid&&"PushManager" in window},
  subscribe:async function(reg,hour){await ready;if(!sb||!sess)throw {code:"no_server"};var sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToU8(CFG.vapid)});var j=sub.toJSON();var tz=(Intl.DateTimeFormat().resolvedOptions().timeZone)||"Asia/Jakarta";var r=await sb.from("push_subs").upsert({endpoint:j.endpoint,uid:sess.user.id,sub:j,hour:hour|0,tz:tz,updated_at:new Date().toISOString()},{onConflict:"endpoint"});if(r.error)throw norm(r.error);return true},
  unsubscribe:async function(reg){await ready;var sub=await reg.pushManager.getSubscription();if(!sub)return;if(sb)await sb.from("push_subs").delete().eq("endpoint",sub.endpoint);await sub.unsubscribe()},
  played:async function(day){await ready;if(!sb||!sess)return;await sb.from("push_subs").update({last_play:day}).eq("uid",sess.user.id)}
});
})();
