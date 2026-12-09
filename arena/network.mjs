// Roundbox v0.1 Firebase transport. Existing project, isolated namespace.
import {firebaseConfig} from './firebase-config.mjs?v=0.1.5';
import {createWorld,tick,ranking,settings} from './core.mjs?v=0.1.8';
const base='https://www.gstatic.com/firebasejs/12.5.0';
const prefix='roundbox/v1/';
const fresh=(x,now)=>x&&now-Number(x.at)<16000;
export async function connectFirebase(callbacks={}){
 if(firebaseConfig.projectId!=='multyplayergame-12de9'||!firebaseConfig.apiKey||!firebaseConfig.appId||!firebaseConfig.databaseURL||!firebaseConfig.databaseURL.startsWith('https://')||!firebaseConfig.databaseURL.includes('multyplayergame-12de9'))throw Error('Konfigurasi Web App Firebase multyplayergame-12de9 belum lengkap. Hubungi pengelola game.');
 const [appSdk,authSdk,d]=await Promise.all([import(base+'/firebase-app.js'),import(base+'/firebase-auth.js'),import(base+'/firebase-database.js')]);
 const app=appSdk.initializeApp(firebaseConfig,'roundbox-arena'),auth=authSdk.getAuth(app),db=d.getDatabase(app);
 const {ref,set,update,remove,push,onValue,onDisconnect,runTransaction,serverTimestamp,get,query,limitToLast}=d;
 const R=p=>ref(db,prefix+p),now=()=>Date.now()+offset;
 let offset=0,uid=null,profile=null,admin=false,online=false,room=null,host=false,world=null,meta=null,desired=null,conn=crypto.randomUUID(),cfg=settings(),lobbies={},players={},stop=[],roomStop=[],ticker=null,heartbeat=null,requestBusy=false,started=false,hostInputs=null,lastWire=null,pendingWorld=0,worldGeneration=0,worldFailed=false,lastFull=0;
 const emit=(k,...a)=>callbacks[k]?.(...a);
 const fail=e=>emit('error',e?.message||String(e));
 const watch=(p,fn,bag=stop)=>bag.push(onValue(R(p),s=>fn(s.val()),fail));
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
  const c=await get(R('settings'));cfg=settings(c.val()||{});emit('settings',cfg,admin);
  watch('settings',v=>{cfg=settings(v||{});emit('settings',cfg,admin)});
  watch('admins/'+uid,v=>{admin=v===true;emit('settings',cfg,admin)});
  watch('lobbies',v=>{lobbies=v||{};emit('directory',lobbies,players)});
  watch('presence',v=>{players=v||{};emit('directory',lobbies,players)});
  watch('invites/'+uid,v=>emit('invites',v||{}));
  stop.push(onValue(ref(db,'.info/connected'),async s=>{online=s.val()===true;emit('connection',online);if(online){const loc=R('presence/'+uid+'/'+conn);try{await onDisconnect(loc).remove();await publishPresence()}catch(e){fail(e)}}}));
  heartbeat=setInterval(()=>{if(online)publishPresence().catch(fail);emit('directory',lobbies,players);if(room&&meta&&meta.host!==uid&&meta.phase!=='finished'&&!hostPresent())emit('hostMissing')},3000);
  started=true;return profile
 }
 function hostPresent(){if(!meta)return false;return Object.values(players[meta.host]||{}).some(p=>fresh(p,now())&&p.room===room)}
 async function publishPresence(){if(!uid)return;const sent=performance.now();await set(R('presence/'+uid+'/'+conn),{name:profile.name,room:room||'',phase:meta?.phase||'online',at:serverTimestamp()});if(online)emit('latency',Math.round(performance.now()-sent))}
 async function rename(name){const n=String(name).trim();if(n.length<2||n.length>24)throw Error('Isi nama 2–24 karakter.');if(room)throw Error('Ganti nama sebelum masuk room.');if(n===profile.name)return profile;await update(R('profiles/'+uid),{name:n});profile={...profile,name:n};if(online)await publishPresence();return profile}
 async function saveAvatar(avatar){profile={...profile,avatar};await set(R('profiles/'+uid),profile);return profile}
 async function saveSettings(value){if(!admin)throw Error('Hanya admin Firebase yang boleh menyimpan aturan global.');await set(R('settings'),settings(value))}
 async function claim(id){const t=await runTransaction(R('seats/'+uid),v=>!v||v.conn===conn||now()-v.at>30000?{room:id,conn,at:now()}:undefined);if(!t.committed)throw Error('Akun masih aktif di room/tab lain.');}
 async function renew(){if(!room)return;await runTransaction(R('seats/'+uid),v=>v?.conn===conn?{...v,at:now()}:undefined)}
 async function createRoom(){if(room)await leave();const id=push(R('lobbies')).key;await claim(id);const m={host:uid,phase:'waiting',members:{[uid]:{name:profile.name,avatar:profile.avatar||{}}},created:now(),updated:now(),label:profile.name+"'s room"};try{await set(R('lobbies/'+id),m);await enter(id,true,m);return id}catch(e){await remove(R('seats/'+uid)).catch(()=>{});throw e}}
 async function join(id){if(room===id)return id;if(room)await leave();const s=await get(R('lobbies/'+id));const m=s.val();if(!m||m.phase!=='waiting')throw Error('Room sudah mulai atau ditutup.');await claim(id);try{await set(R('requests/'+id+'/'+uid),{kind:'join',name:profile.name,avatar:profile.avatar||{},at:serverTimestamp()});await new Promise((resolve,reject)=>{let unsub=()=>{};const timer=setTimeout(()=>{unsub();reject(Error('Host belum menerima permintaan.'))},12000);unsub=onValue(R('lobbies/'+id),snap=>{const v=snap.val();if(v?.members?.[uid]){clearTimeout(timer);unsub();resolve()}else if(!v||v.phase!=='waiting'){clearTimeout(timer);unsub();reject(Error('Room sudah dikunci.'))}},e=>{clearTimeout(timer);unsub();reject(e)})});await enter(id,false);return id}catch(e){await remove(R('requests/'+id+'/'+uid)).catch(()=>{});await remove(R('seats/'+uid)).catch(()=>{});throw e}}
 async function enter(id,isHost,initial){room=id;host=isHost;meta=initial||null;world=null;desired=null;lastRenew=0;
  watch('lobbies/'+id,v=>{const oldPhase=meta?.phase;meta=v;emit('room',meta,id,host);if(!v||v.phase==='closed')emit('hostMissing');if(online&&oldPhase!==v?.phase)publishPresence().catch(fail)},roomStop);
  watch('matches/'+id+'/world',v=>{if(v&&!host){world=v;emit('world',v)}},roomStop);
  roomStop.push(onValue(query(R('messages/'+id),limitToLast(50)),s=>emit('chat',Object.values(s.val()||{}).sort((a,b)=>a.at-b.at)),fail));
  if(host){
   let inputs={},requests={};hostInputs=null;lastWire=null;pendingWorld=0;worldGeneration++;worldFailed=false;lastFull=0;watch('inputs/'+id,v=>inputs=v||{},roomStop);watch('requests/'+id,v=>requests=v||{},roomStop);
   async function processRequests(){const v=requests;if(requestBusy||!v||!meta||meta.phase!=='waiting')return;requestBusy=true;try{for(const [id2,r] of Object.entries(v).sort((a,b)=>a[1].at-b[1].at)){if(!r||now()-r.at>30000){await remove(R('requests/'+id+'/'+id2));continue}if(r.kind==='join'&&!meta.members[id2]&&Object.keys(meta.members).length<12){const p=(await get(R('profiles/'+id2))).val();if(p){const t=await runTransaction(R('lobbies/'+id),m=>m?.phase==='waiting'?{...m,members:{...m.members,[id2]:{name:p.name,avatar:p.avatar||{}}},updated:now()}:undefined);if(t.committed){meta=t.snapshot.val();if(world&&!world.players[id2]){const next=createWorld(meta.members,cfg,now());world.players[id2]=next.players[id2]}}}}else if(r.kind==='start'&&meta.members[id2]){await begin()}await remove(R('requests/'+id+'/'+id2))}}catch(e){fail(e)}finally{requestBusy=false}}
   world=createWorld(initial.members,cfg,now());await set(R('matches/'+id+'/world'),world);
   let last=performance.now(),frame=0,ending=false;ticker=setInterval(async()=>{if(!world||!room||!online)return;const t=performance.now(),dt=(t-last)/1000;last=t;if(meta?.phase==='waiting'&&Object.keys(requests).length)processRequests();tick(world,hostInputs?{...inputs,[uid]:hostInputs}:inputs,cfg,dt,now());emit('world',world);if(world.phase==='finished'&&!ending){ending=true;try{await update(R('lobbies/'+id),{phase:'finished',updated:now()});await set(R('results/'+id),{at:now(),ranking:ranking(world)});await set(R('matches/'+id+'/world'),world)}catch(e){fail(e)}return}if(++frame%2===0&&world.phase!=='finished')sendWorld(id)},50)
  }
  await publishPresence();
 }
 // Queue bounded delta snapshots; Firebase preserves writes in client order. Rebase after any rejection.
 function sendWorld(id){if(!world||pendingWorld>=3)return;const generation=worldGeneration,stamp=now(),full=!lastWire||worldFailed||stamp-lastFull>=2500;const next=JSON.parse(JSON.stringify(world));let patch={};if(!full){for(const k of ['phase','endAt'])if(next[k]!==lastWire[k])patch[k]=next[k];for(const group of ['players','items']){const a=next[group]||{},b=lastWire[group]||{};for(const key of new Set([...Object.keys(a),...Object.keys(b)])){if(!a[key]){patch[group+'/'+key]=null;continue}if(!b[key]){patch[group+'/'+key]=a[key];continue}for(const field of Object.keys(a[key]))if(JSON.stringify(a[key][field])!==JSON.stringify(b[key][field]))patch[group+'/'+key+'/'+field]=a[key][field]}}if(!Object.keys(patch).length)return;patch.tick=next.tick;patch.at=next.at;}else{lastFull=stamp;worldFailed=false}lastWire=next;pendingWorld++;const loc=R('matches/'+id+'/world');(full?set(loc,next):update(loc,patch)).catch(e=>{if(generation===worldGeneration){worldFailed=true;fail(e)}}).finally(()=>{if(generation===worldGeneration)pendingWorld--})}
 async function begin(){if(!host||!meta||meta.phase!=='waiting')return;const t=await runTransaction(R('lobbies/'+room),m=>m?.phase==='waiting'?{...m,phase:'playing',startedAt:now(),updated:now()}:undefined);if(t.committed){meta=t.snapshot.val();world=createWorld(meta.members,cfg,now(),'playing');lastWire=null;await set(R('matches/'+room+'/world'),world)}}
 async function start(){if(host)await begin();else await set(R('requests/'+room+'/'+uid),{kind:'start',at:serverTimestamp()})}
 async function input(v){if(!room||!online||meta?.phase==='finished'||meta?.phase==='closed')return false;desired=v;if(now()-lastRenew>6000){lastRenew=now();renew().catch(fail)}if(host){hostInputs={...v,conn,at:now()};return true}const x=Number(v.x)||0,z=Number(v.z)||0,len=Math.max(1,Math.hypot(x,z));await set(R('inputs/'+room+'/'+uid),{x:x/len,z:z/len,pick:Number(v.pick)||0,hit:Number(v.hit)||0,throw:Number(v.throw)||0,seq:Number(v.seq)||0,conn,at:serverTimestamp()});return true;}let lastRenew=0;
 async function invite(target){if(!room||!host||meta?.phase!=='waiting')throw Error('Hanya host room waiting yang bisa invite.');await set(R('invites/'+target+'/'+room),{from:uid,name:profile.name,at:serverTimestamp()})}
 async function accept(id){await join(id);await remove(R('invites/'+uid+'/'+id))}
 async function chat(text){const value=String(text).trim().slice(0,180);if(!value)return;const path=room?'messages/'+room:'lobbyChat';await set(push(R(path)),{uid,name:profile.name,text:value,at:serverTimestamp()})}
 function lobbyChat(fn){return onValue(query(R('lobbyChat'),limitToLast(40)),s=>fn(Object.values(s.val()||{})),fail)}
 async function results(){const s=await get(query(R('results'),limitToLast(20)));return Object.values(s.val()||{}).sort((a,b)=>b.at-a.at)[0]?.ranking||[]}
 async function leave(){const id=room;if(!id)return;clearInterval(ticker);ticker=null;clear(roomStop);room=null;worldGeneration++;pendingWorld=0;lastWire=null;hostInputs=null;const wasHost=host;host=false;meta=null;world=null;if(wasHost){await update(R('lobbies/'+id),{phase:'closed',updated:now()}).catch(fail)}else{await remove(R('inputs/'+id+'/'+uid)).catch(()=>{})}await runTransaction(R('seats/'+uid),v=>v?.conn===conn?null:undefined).catch(()=>{});await publishPresence().catch(fail);emit('room',null,null,false)}
 async function dispose(){await leave();clearInterval(heartbeat);clear(stop);await remove(R('presence/'+uid+'/'+conn)).catch(()=>{})}
 return {initialize,createRoom,join,start,input,invite,accept,chat,lobbyChat,results,leave,dispose,rename,saveAvatar,saveSettings,get profile(){return profile},get uid(){return uid},get admin(){return admin},get room(){return room},get meta(){return meta},get config(){return cfg},get online(){return online},get now(){return now()}};
}
