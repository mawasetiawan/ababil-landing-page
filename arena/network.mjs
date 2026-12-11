import {wireSnapshot,worldDelta,quantizeInput} from './network-wire.mjs?v=0.3.27';
import {encodeAudioMix} from './audio-mix.mjs?v=0.3.0';
// Roundbox v0.1 Firebase transport. Existing project, isolated namespace.
import {firebaseConfig} from './firebase-config.mjs?v=0.1.5';
import {createWorld,beginWorld,advanceWorld,ranking,settings} from './core.mjs?v=0.3.48';
const collisionModule=()=>import('./scene-collision.mjs?v=0.3.48');
const prepareCollision=async c=>(await collisionModule()).prepareWorldCollision(c),bindPrepared=async(w,p)=>(await collisionModule()).bindPreparedCollision(w,p);
import {resolveReactionTiming,resolveAttackCombo} from './reaction-timing.mjs?v=0.3.45';
import {createHostClock} from './host-clock.mjs?v=0.2.3';
const base='https://www.gstatic.com/firebasejs/12.5.0';
const prefix='roundbox/v1/';
export const PROTOCOL='0.3.48';
const fresh=(x,now)=>x&&now-Number(x.at)<16000;
export async function connectFirebase(callbacks={}){
 if(firebaseConfig.projectId!=='multyplayergame-12de9'||!firebaseConfig.apiKey||!firebaseConfig.appId||!firebaseConfig.databaseURL||!firebaseConfig.databaseURL.startsWith('https://')||!firebaseConfig.databaseURL.includes('multyplayergame-12de9'))throw Error('Konfigurasi Web App Firebase multyplayergame-12de9 belum lengkap. Hubungi pengelola game.');
 const [appSdk,authSdk,d]=await Promise.all([import(base+'/firebase-app.js'),import(base+'/firebase-auth.js'),import(base+'/firebase-database.js')]);
 const app=appSdk.initializeApp(firebaseConfig,'roundbox-arena'),auth=authSdk.getAuth(app),db=d.getDatabase(app);
 const {ref,push,onValue,onDisconnect,serverTimestamp,query,limitToLast}=d;
 const pathOf=loc=>{try{return decodeURIComponent(new URL(loc.toString()).pathname).replace('/roundbox/v1/','')}catch{return 'database'}};
 const tagged=(op,loc,e)=>{const err=new Error(op+' '+pathOf(loc)+': '+(e?.message||e));err.code=e?.code;return err};
 const op=(name,fn)=>(loc,...args)=>Promise.resolve().then(()=>fn(loc,...args)).catch(e=>{throw tagged(name,loc,e)});
 const set=op('WRITE',d.set),update=op('UPDATE',d.update),remove=op('DELETE',d.remove),get=op('READ',d.get);
 const runTransaction=op('TRANSACTION',(loc,fn)=>d.runTransaction(loc,fn,{applyLocally:false}));
 const R=p=>ref(db,prefix+p),now=()=>Date.now()+offset;
 let offset=0,uid=null,profile=null,admin=false,online=false,room=null,host=false,world=null,meta=null,desired=null,conn=crypto.randomUUID(),cfg=settings(),lobbies={},players={},stop=[],roomStop=[],ticker=null,heartbeat=null,requestBusy=false,started=false,hostInputs=null,lastWire=null,pendingWorld=0,worldGeneration=0,worldFailed=false,lastFull=0,worldWrite=null,startBusy=false;
 const emit=(k,...a)=>callbacks[k]?.(...a);
 const fail=e=>emit('error',e?.message||String(e));
 const watch=(p,fn,bag=stop)=>{const loc=R(p);bag.push(onValue(loc,s=>fn(s.val()),e=>fail(tagged('LISTEN',loc,e))))};
 const clear=bag=>{while(bag.length)bag.pop()()};
 stop.push(onValue(ref(db,'.info/serverTimeOffset'),s=>offset=Number(s.val())||0));
 await auth.authStateReady();
 async function login(){await authSdk.setPersistence(auth,authSdk.browserLocalPersistence);if(auth.currentUser&&!auth.currentUser.isAnonymous)await authSdk.signOut(auth);if(!auth.currentUser)await authSdk.signInAnonymously(auth);return auth.currentUser}
 async function initialize(name,avatar={}){
  if(started)return profile;
  const user=await login();uid=user.uid;
  // A permission check is required: auth alone does not prove RTDB access.
  const p=await get(R('profiles/'+uid));
  profile=p.val()||{id:uid,name:String(name||user.displayName||'Player').trim().slice(0,24),avatar:{character:'yellow',hue:0,tag:'',...avatar}};
  if(!p.exists())await set(R('profiles/'+uid),profile);
  const a=await get(R('admins/'+uid));admin=a.val()===true;
  const c=await get(R('settings'));cfg=settings(c.val()||{});emit('settings',cfg,admin);emit('layouts',layoutRows(c.val()));
  watch('settings',v=>{cfg=settings(v||{});emit('settings',cfg,admin);emit('layouts',layoutRows(v))});
  watch('admins/'+uid,v=>{admin=v===true;emit('settings',cfg,admin)});
  watch('lobbies',v=>{lobbies=v||{};emit('directory',lobbies,players)});
  watch('presence',v=>{players=v||{};emit('directory',lobbies,players)});
  watch('invites/'+uid,v=>emit('invites',v||{}));
  stop.push(onValue(ref(db,'.info/connected'),async s=>{online=s.val()===true;emit('connection',online);if(online){const loc=R('presence/'+uid+'/'+conn);try{await onDisconnect(loc).remove();await publishPresence()}catch(e){fail(e)}}}));
  heartbeat=setInterval(()=>{if(online)publishPresence().catch(fail);emit('directory',lobbies,players);if(room&&meta&&meta.host!==uid&&meta.phase!=='finished'&&!hostPresent())emit('hostMissing')},3000);
  started=true;return profile
 }
 function hostPresent(){if(!meta)return false;return Object.values(players[meta.host]||{}).some(p=>fresh(p,now())&&p.room===room)}
 async function publishPresence(){if(!uid||!online)return;const sent=performance.now();await set(R('presence/'+uid+'/'+conn),{name:profile.name,room:room||'',phase:meta?.phase||'online',at:serverTimestamp()});if(online)emit('latency',Math.round(performance.now()-sent))}
 async function rename(name){const n=String(name).trim();if(n.length<2||n.length>24)throw Error('Isi nama 2–24 karakter.');if(room)throw Error('Ganti nama sebelum masuk room.');if(n===profile.name)return profile;await update(R('profiles/'+uid),{name:n});profile={...profile,name:n};if(online)await publishPresence();return profile}
 async function saveAvatar(avatar){if(room)throw Error('Simpan avatar dari landing page sebelum masuk room.');const next={...profile,avatar};await set(R('profiles/'+uid),next);profile=next;return profile}
 async function saveAudioMix(value){if(!admin||!online)throw Error('Hanya admin Firebase online yang boleh menyimpan volume global.');const audioMix=encodeAudioMix(value);const tx=await runTransaction(R('settings'),current=>({...settings(current||{}),...current,audioMix}));if(!tx.committed)throw Error('Volume global belum tersimpan.');return audioMix}
 async function readSettings(){if(!admin||!online)throw Error('Admin Firebase harus online.');const snap=await get(R('settings'));if(!online)throw Error('Koneksi Firebase terputus.');return settings(snap.val()||{})}
 const layoutField=k=>k==='main'?'uiLayoutMain':k==='hud'?'uiLayoutHUD':k==='loading'?'uiLoadingScreen':null;
 function layoutRows(raw){return {main:typeof raw?.uiLayoutMain==='string'?raw.uiLayoutMain:null,hud:typeof raw?.uiLayoutHUD==='string'?raw.uiLayoutHUD:null,loading:typeof raw?.uiLoadingScreen==='string'?raw.uiLoadingScreen:null}}
 async function readHUDLayouts(){if(!online||!admin)throw Error('Admin Firebase harus online.');return layoutRows((await get(R('settings'))).val())}
 async function saveHUDLayout(kind,value,expected){const field=layoutField(kind);if(!field||!admin||!online)throw Error('Admin Firebase harus online.');if(typeof value!=='string'||value.length>200000)throw Error('Layout tidak valid atau terlalu besar.');const tx=await runTransaction(R('settings'),current=>{if(!admin||!online)return;const old=typeof current?.[field]==='string'?current[field]:null;if(old!==expected)return;return {...settings(current||{}),...current,[field]:value}});if(!tx.committed)throw Error('Layout berubah atau akses terputus. Buka ulang Layout Studio.');return tx.snapshot.val()[field]}
 async function saveSettings(value){if(!admin)throw Error('Hanya admin Firebase yang boleh menyimpan aturan global.');const next=settings(value);delete next.audioMix;await update(R('settings'),next)}
 async function claim(id){const t=await runTransaction(R('seats/'+uid),v=>!v||v.conn===conn||now()-v.at>30000?{room:id,conn,at:serverTimestamp()}:undefined);if(!t.committed)throw Error('Akun masih aktif di room/tab lain.');}
 async function renew(){if(!room)return;const id=room;const t=await runTransaction(R('seats/'+uid),v=>v?.conn===conn&&v.room===id?{...v,at:serverTimestamp()}:undefined);if(!t.committed&&room===id)emit('error','SEAT: akun tidak lagi memiliki seat aktif. Keluar dan join kembali.')}
 async function createRoom(){if(room)await leave();const id=push(R('lobbies')).key;await claim(id);const m={host:uid,protocol:PROTOCOL,phase:'waiting',members:{[uid]:{name:profile.name,avatar:profile.avatar||{}}},created:now(),updated:now(),label:profile.name+"'s room"};try{await set(R('lobbies/'+id),m);await enter(id,true,m);return id}catch(e){await remove(R('seats/'+uid)).catch(()=>{});throw e}}
 async function join(id){if(room===id)return id;if(room)await leave();const s=await get(R('lobbies/'+id));const m=s.val();if(!m||m.phase!=='waiting')throw Error('Room sudah mulai atau ditutup.');if(m.protocol!==PROTOCOL)throw Error('Versi room berbeda. Refresh semua pemain dan buat room baru ('+PROTOCOL+').');await claim(id);try{await set(R('requests/'+id+'/'+uid),{kind:'join',protocol:PROTOCOL,name:profile.name,avatar:profile.avatar||{},at:serverTimestamp()});const admitted=await new Promise((resolve,reject)=>{let unsub=()=>{};const timer=setTimeout(()=>{unsub();reject(Error('Host belum menerima permintaan.'))},12000);unsub=onValue(R('lobbies/'+id),snap=>{const v=snap.val();if(v?.members?.[uid]&&['waiting','playing'].includes(v.phase)){clearTimeout(timer);unsub();resolve(v)}else if(!v||v.phase!=='waiting'){clearTimeout(timer);unsub();reject(Error('Room sudah dikunci.'))}},e=>{clearTimeout(timer);unsub();reject(tagged('LISTEN',R('lobbies/'+id),e))})});await enter(id,false,admitted);return id}catch(e){await remove(R('requests/'+id+'/'+uid)).catch(()=>{});await remove(R('seats/'+uid)).catch(()=>{});throw e}}
 async function enter(id,isHost,initial){room=id;host=isHost;meta=initial||null;world=null;desired=null;lastRenew=0;emit('room',meta,id,host);
  watch('lobbies/'+id,v=>{const oldPhase=meta?.phase;meta=v;emit('room',meta,id,host);if(!v||v.phase==='closed')emit('hostMissing');if(online&&oldPhase!==v?.phase)publishPresence().catch(fail)},roomStop);
  watch('matches/'+id+'/world',v=>{if(!v||host||room!==id)return;if(world&&(Number(v.epoch||0)<Number(world.epoch||0)||(Number(v.epoch||0)===Number(world.epoch||0)&&Number(v.tick)<=Number(world.tick))))return;world=v;emit('world',v)},roomStop);
  roomStop.push(onValue(query(R('messages/'+id),limitToLast(50)),s=>emit('chat',Object.values(s.val()||{}).sort((a,b)=>a.at-b.at)),e=>fail(tagged('LISTEN',R('messages/'+id),e))));
  if(host){
   let inputs={},requests={},received={},lastPublish=0,lastHostPresence=0,ending=false;requestBusy=false;hostInputs=null;lastWire=null;pendingWorld=0;worldGeneration++;worldFailed=false;lastFull=0;startBusy=false;worldWrite=null;watch('inputs/'+id,v=>{ticker?.wake('input');const incoming=v||{};for(const key of Object.keys(received))if(!incoming[key])delete received[key];for(const [key,i] of Object.entries(incoming)){if(!i||!Number.isFinite(i.seq))continue;const old=received[key];if(!old||old.value.conn!==i.conn||i.seq>old.value.seq)received[key]={value:i,time:performance.now()}}},roomStop);watch('requests/'+id,v=>{requests=v||{};if(world&&room===id&&meta?.phase==='waiting')processRequests();ticker?.wake('request')},roomStop);
   async function consumeRequest(id2,r){await runTransaction(R('requests/'+id+'/'+id2),cur=>cur&&cur.kind===r.kind&&cur.at===r.at?null:undefined)}
   async function processRequests(){const v=requests;if(requestBusy||!v||!meta||meta.phase!=='waiting'||room!==id)return;requestBusy=true;try{for(const [id2,r] of Object.entries(v).filter(([,r])=>r).sort((a,b)=>a[1].at-b[1].at)){if(room!==id||meta?.phase!=='waiting')break;if(now()-r.at>30000){await consumeRequest(id2,r);continue}if(r.kind==='join'&&r.protocol===PROTOCOL&&!meta.members[id2]&&Object.keys(meta.members).length<12){const p=(await get(R('profiles/'+id2))).val();if(p){const t=await runTransaction(R('lobbies/'+id),m=>m?.phase==='waiting'?{...m,members:{...m.members,[id2]:{name:p.name,avatar:p.avatar||{}}},updated:now()}:undefined);if(t.committed){meta=t.snapshot.val();if(world&&!world.players[id2]){const next=createWorld(meta.members,{...cfg,worldLayout:world.layout||''},now());world.players[id2]=next.players[id2]}}}}else if(r.kind==='start'&&meta.members[id2]){await begin()}await consumeRequest(id2,r)}}catch(e){fail(e)}finally{requestBusy=false}}
   const initialCfg=cfg,mesh=await prepareCollision(initialCfg);if(room!==id)throw Error('Room changed during collider loading');world=createWorld(initial.members,initialCfg,now());if(mesh)await bindPrepared(world,mesh);const initialWire=wireSnapshot(world);await set(R('matches/'+id+'/world'),initialWire);lastWire=initialWire;lastFull=now();
   function finish(){if(ending)return;ending=true;const finished=wireSnapshot(world);const generation=worldGeneration;(async()=>{try{if(worldWrite)await worldWrite;if(room!==id||generation!==worldGeneration)return;await set(R('matches/'+id+'/world'),finished);await update(R('lobbies/'+id),{phase:'finished',updated:now()});await set(R('results/'+id),{at:now(),ranking:ranking(finished)})}catch(e){fail(e)}})()}
   ticker=createHostClock((dt,t,source)=>{if(!world||room!==id||!online)return;const stamp=now();
    // On resume, never replay a newly received axis across a frozen interval.
    for(const [key,packet] of Object.entries(received)){const age=t-packet.time;inputs[key]={...packet.value,at:stamp-age}}for(const key of Object.keys(inputs))if(!received[key])delete inputs[key];
    if(meta?.phase==='waiting'){if(Object.keys(requests).length)processRequests();for(const id2 of Object.keys(meta.members||{})){if(!world.players[id2])world.players[id2]=createWorld(meta.members,{...cfg,worldLayout:world.layout||''},stamp).players[id2]}}
    advanceWorld(world,hostInputs?{...inputs,[uid]:hostInputs}:inputs,cfg,dt,stamp);world.hostHidden=typeof document!=='undefined'&&document.hidden;world.hostClock=source;
    emit('world',world);
    if(stamp-lastHostPresence>=3000){lastHostPresence=stamp;publishPresence().catch(fail)}if(stamp-lastRenew>=6000){lastRenew=stamp;renew().catch(fail)}
    if(world.phase==='finished'){finish();return}if(t-lastPublish>=100){lastPublish=t;sendWorld(id)}
   });
   const wake=()=>{ticker?.wake('visibility');if(world&&room===id){world.hostHidden=document.hidden;sendWorld(id)}};document.addEventListener('visibilitychange',wake);window.addEventListener('focus',wake);roomStop.push(()=>{document.removeEventListener('visibilitychange',wake);window.removeEventListener('focus',wake)});
  }
  await publishPresence().catch(fail);
 }
 // One acknowledged baseline at a time: no speculative delta baseline or stale phase writes.
 function sendWorld(id){if(!world||worldWrite||startBusy||room!==id)return;const generation=worldGeneration,stamp=now(),next=wireSnapshot(world);let full=!lastWire||worldFailed||stamp-lastFull>=30000||lastWire.epoch!==world.epoch;const patch=full?{}:worldDelta(next,lastWire);if(!full&&JSON.stringify(patch).length>=JSON.stringify(next).length)full=true;const loc=R('matches/'+id+'/world');const task=(full?set(loc,next):update(loc,patch)).then(()=>{if(generation===worldGeneration){lastWire=next;if(full)lastFull=stamp;worldFailed=false}}).catch(e=>{if(generation===worldGeneration){worldFailed=true;fail(e)}}).finally(()=>{if(generation===worldGeneration&&worldWrite===task)worldWrite=null});worldWrite=task}
 async function begin(){if(!host||!meta||meta.phase!=='waiting'||startBusy)return;startBusy=true;const id=room,generation=worldGeneration;try{if(worldWrite)await worldWrite;const saved=await get(R('settings'));if(room!==id||generation!==worldGeneration)return;const roundCfg=settings(saved.val()||{}),[reaction,attackCombo,mesh]=await Promise.all([resolveReactionTiming(roundCfg),resolveAttackCombo(roundCfg),prepareCollision(roundCfg)]);if(room!==id||generation!==worldGeneration)return;const t=await runTransaction(R('lobbies/'+id),m=>m?.phase==='waiting'?{...m,phase:'playing',startedAt:now(),updated:now()}:undefined);if(t.committed&&room===id){meta=t.snapshot.val();world=beginWorld(meta.members,roundCfg,now(),world,reaction,attackCombo,(await import('./avatar.mjs?v=0.3.45')).catalog(roundCfg));if(mesh)await bindPrepared(world,mesh);const next=wireSnapshot(world);emit('world',world);await set(R('matches/'+id+'/world'),next);lastWire=next;lastFull=now()}}finally{if(generation===worldGeneration)startBusy=false}}
 async function start(){if(!room||meta?.phase!=='waiting')return;if(host)await begin();else{const id=room;try{await set(R('requests/'+id+'/'+uid),{kind:'start',at:serverTimestamp()})}catch(e){const current=(await get(R('lobbies/'+id))).val();if(current?.phase==='playing'&&current.members?.[uid])return;throw e}}}
 async function input(v){if(!room||!online||!meta?.members?.[uid]||!['waiting','playing'].includes(meta.phase))return false;desired=v;if(now()-lastRenew>6000){lastRenew=now();renew().catch(fail)}if(host){ticker?.wake('local-input');hostInputs={...v,conn,at:now()};return true}const x=Number(v.x)||0,z=Number(v.z)||0,len=Math.max(1,Math.hypot(x,z));await set(R('inputs/'+room+'/'+uid),{x:quantizeInput(x/len),z:quantizeInput(z/len),pick:Number(v.pick)||0,hit:Number(v.hit)||0,throw:Number(v.throw)||0,jump:Math.max(0,Math.min(1e9,Math.floor(Number(v.jump)||0))),walk:v.walk===true,prone:v.prone===true,flyUp:v.flyUp===true,flyDown:v.flyDown===true,dash:Math.max(0,Math.min(1e9,Math.floor(Number(v.dash)||0))),seq:Number(v.seq)||0,charge:quantizeInput(Math.max(0,Math.min(4,Number(v.charge)||0))),charging:v.charging===true,attackHeld:v.attackHeld===true,...(Number.isFinite(v.aim)?{aim:Math.max(-Math.PI,Math.min(Math.PI,quantizeInput(v.aim)))}:{}),conn,at:serverTimestamp()});return true;}let lastRenew=0;
 async function invite(target){if(!room||!host||meta?.phase!=='waiting')throw Error('Hanya host room waiting yang bisa invite.');await set(R('invites/'+target+'/'+room),{from:uid,name:profile.name,at:serverTimestamp()})}
 async function accept(id){await join(id);await remove(R('invites/'+uid+'/'+id)).catch(fail);return id}
 async function chat(text){const value=String(text).trim().slice(0,180);if(!value)return;const path=room?'messages/'+room:'lobbyChat';await set(push(R(path)),{uid,name:profile.name,text:value,at:serverTimestamp()})}
 function lobbyChat(fn){return onValue(query(R('lobbyChat'),limitToLast(40)),s=>fn(Object.values(s.val()||{})),e=>fail(tagged('LISTEN',R('lobbyChat'),e)))}
 async function results(){const s=await get(query(R('results'),limitToLast(20)));return Object.values(s.val()||{}).sort((a,b)=>b.at-a.at)[0]?.ranking||[]}
 async function leave(){const id=room;if(!id)return;ticker?.stop();ticker=null;clear(roomStop);room=null;worldGeneration++;pendingWorld=0;worldWrite=null;startBusy=false;lastWire=null;hostInputs=null;const wasHost=host;host=false;meta=null;world=null;if(wasHost){await update(R('lobbies/'+id),{phase:'closed',updated:now()}).catch(fail)}else{await remove(R('inputs/'+id+'/'+uid)).catch(()=>{})}await runTransaction(R('seats/'+uid),v=>v?.conn===conn?null:undefined).catch(()=>{});await publishPresence().catch(fail);emit('room',null,null,false)}
 async function dispose(){await leave();clearInterval(heartbeat);clear(stop);await remove(R('presence/'+uid+'/'+conn)).catch(()=>{})}
 return {initialize,createRoom,join,start,input,invite,accept,chat,lobbyChat,results,leave,dispose,rename,saveAvatar,saveSettings,saveAudioMix,readSettings,readHUDLayouts,saveHUDLayout,get profile(){return profile},get uid(){return uid},get admin(){return admin},get room(){return room},get meta(){return meta},get config(){return cfg},get online(){return online},get now(){return now()}};
}
