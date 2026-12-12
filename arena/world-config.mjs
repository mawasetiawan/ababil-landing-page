import {normalizeAreaConfig} from './area-lots.mjs?v=0.3.66';
import {normalizeRoad} from './road-network.mjs?v=0.3.64';
import {normalizeSmartPatch,normalizeSmartLibrary} from './smart-material-policy.mjs?v=0.3.56';
import {CHARACTER_PARTS,SIDE_SLOTS} from './asset-slot-catalog.mjs?v=0.3.55';
import {consumeFxPreset} from './consume-fx-config.mjs?v=0.3.44';
import {normalizeEffects} from './actor-effects.mjs?v=0.3.44';
// Roundbox world document. Pure data, shared by the editor, host and renderer.
// World layout is captured when a round begins; editing a draft never moves live actors.
export const WORLD_SCHEMA='roundbox.world/1';
export const ITEM_KINDS=['light','heavy','interact','consume'];
export const ITEM_COLLISIONS=['legacy','box','convex','circle'];
export const HIT_FX_PRESETS=['smoke','dust','sparks','splash','none'];
export function hitFXPreset(v){return HIT_FX_PRESETS.includes(v)?v:'smoke'}
export function hitFXCode(v){return HIT_FX_PRESETS.indexOf(hitFXPreset(v))}
export const ACTOR_TYPES=['item','spawn','scene','npc','enemy','ai_spawner','route'];
export const AI_ACTOR_TYPES=['npc','enemy','ai_spawner'];
export {CHARACTER_PARTS};
export const MAX_AI_ACTORS=12;
export const MAX_ROUTE_POINTS=32;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
const text=(v,d='',n=100)=>typeof v==='string'?v.slice(0,n):d;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(v);
const vec=(v,d,a,b)=>d.map((n,i)=>num(v?.[i],n,a,b));
export function worldAsset(value){
 let p=text(value,'',600).split(/[?#]/)[0];const prefix='https://raw.githubusercontent.com/mawasetiawan/roundbox-office-party/main/';
 for(const base of [prefix,'https://raw.githubusercontent.com/mawasetiawan/ababil-landing-page/main/'])if(p.startsWith(base)){p=p.slice(base.length);break}
 try{p=decodeURIComponent(p)}catch{return ''}
 return /^assets\/[\w .\-/]+\.glb$/i.test(p)&&!p.split('/').some(s=>s==='..'||s==='.')?p:''
}
export function normalizeConsumeRespawn(raw){const v=raw||{},min=num(v.min,5,.1,600),max=Math.max(min,num(v.max,15,.1,600));return {enabled:v.enabled===true,min,max}}
export function itemDefaults(kind,c={}){
 const heavy=kind==='heavy',interact=kind==='interact',pre=heavy?'heavy':'light';
 return {name:heavy?'Heavy Item':interact?'Interact Item':kind==='consume'?'Consume Item':'Light Item',kind,visual:worldAsset(c[interact?'interactAsset':pre+'Asset']),parentBone:text(c[pre+'Socket'])||'RightHand_016',socket:'',offset:[0,0,0],rotation:[0,0,0],scale:[1,1,1],release:[c[pre+'OffsetX']??(heavy?0:.48),c[pre+'OffsetY']??(heavy?1.35:1),c[pre+'OffsetZ']??(heavy?.65:.15)],damage:c[pre+'Damage']??(heavy?40:24),throwSpeed:c[pre+'Throw']??(heavy?8:13),cooldown:c[pre+'Cooldown']??(heavy?1.05:.45),pickupRange:interact?(c.interactRange??1.8):1.65,hitRadius:heavy?.45:.25,hitFX:'smoke',carrySpeed:heavy?.72:1,interactDuration:c.interactDuration??1.5,interactClip:text(c.interactClip),...(kind==='consume'?{effects:{health:{enabled:true,amount:15}},consumeFx:'auto',consumeRespawn:normalizeConsumeRespawn()}:{})};
}
export function normalizeDefinition(raw,c={}){
 const kind=ITEM_KINDS.includes(raw?.kind)?raw.kind:'light',d=itemDefaults(kind,c),v=raw||{};
 return {id:v.id,name:text(v.name,d.name,64)||d.name,kind,visual:worldAsset(v.visual),parentBone:text(v.parentBone,d.parentBone,100)||d.parentBone,socket:text(v.socket),offset:vec(v.offset,d.offset,-10,10),rotation:vec(v.rotation,d.rotation,-360,360),scale:vec(v.scale,d.scale,.001,50),release:vec(v.release,d.release,-3,4),damage:num(v.damage,d.damage,1,300),throwSpeed:num(v.throwSpeed,d.throwSpeed,1,40),cooldown:num(v.cooldown,d.cooldown,.1,10),pickupRange:num(v.pickupRange,d.pickupRange,.1,6),hitRadius:num(v.hitRadius,d.hitRadius,.05,3),...(ITEM_COLLISIONS.includes(v.itemCollision)&&v.itemCollision!=='legacy'?{itemCollision:v.itemCollision}:v.itemCollision==='legacy'?{itemCollision:'legacy'}:{}),hitFX:hitFXPreset(v.hitFX),carrySpeed:num(v.carrySpeed,d.carrySpeed,.1,2),interactDuration:num(v.interactDuration,d.interactDuration,.2,10),interactClip:text(v.interactClip,'',120),...(kind==='consume'?{effects:normalizeEffects(v.effects),consumeFx:consumeFxPreset(v.consumeFx),consumeRespawn:normalizeConsumeRespawn(v.consumeRespawn)}:{})};
}
// Templates are placement defaults. Sparse actor overrides do not mutate templates or consume extra definition slots.
const ITEM_FIELDS=['name','kind','visual','parentBone','socket','offset','rotation','scale','release','damage','throwSpeed','cooldown','pickupRange','hitRadius','itemCollision','hitFX','carrySpeed','interactDuration','interactClip','effects','consumeFx','consumeRespawn'];
export function normalizeItemOverrides(raw,base={},c={}){if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};const merged=normalizeDefinition({...base,...Object.fromEntries(ITEM_FIELDS.filter(k=>Object.hasOwn(raw,k)).map(k=>[k,raw[k]]))},c),out={};for(const k of ITEM_FIELDS)if(Object.hasOwn(raw,k)&&Object.hasOwn(merged,k))out[k]=merged[k];return out}
export function effectiveItemDefinition(layout,a,c={}){if(a?.type!=='item')return null;const base=layout?.definitions?.find(d=>d.id===a.defId);return base?normalizeDefinition({...base,...a.itemOverrides,id:base.id},c):null}
export function editItemActors(layout,ids,patch,c={}){const selected=new Set(ids),edited=[],groups=new Set((layout.actors||[]).filter(a=>a.type==='item'&&selected.has(a.id)&&a.itemAttributeGroup).map(a=>a.itemAttributeGroup));for(const a of layout.actors||[]){if(a.type!=='item'||!selected.has(a.id)&&!groups.has(a.itemAttributeGroup))continue;const base=layout.definitions.find(d=>d.id===a.defId),d=effectiveItemDefinition(layout,a,c);if(!base||!d)continue;const delta=typeof patch==='function'?patch(d,a):patch;if(!delta)continue;const raw={...a.itemOverrides,...delta},next=normalizeItemOverrides(raw,base,c);if(Object.keys(next).length)a.itemOverrides=next;else delete a.itemOverrides;edited.push(a.id)}return edited}
// Copy only authoring configuration. Never reuse an actor id or runtime pickup state.
export function duplicateWorldActor(source,newId,arena,mode='individual',group=''){
 if(!source||newId===source.id||!id(newId))throw Error('Duplicate requires a fresh actor ID');
 const raw=JSON.parse(JSON.stringify(source));raw.id=newId;raw.name=(raw.name||raw.type)+' copy';raw.position[0]+=.5;
 if(raw.type==='item'){if(mode==='linked'&&id(group))raw.itemAttributeGroup=group;else delete raw.itemAttributeGroup}
 return normalizeActor(raw,arena)
}
export function changeItemKind(d,kind,c={}){if(!ITEM_KINDS.includes(kind)||d.kind===kind)return null;const n=itemDefaults(kind,c);return {kind,damage:n.damage,throwSpeed:n.throwSpeed,cooldown:n.cooldown,pickupRange:n.pickupRange,hitRadius:n.hitRadius,carrySpeed:n.carrySpeed,interactDuration:n.interactDuration,...(kind==='consume'?{effects:n.effects,consumeFx:n.consumeFx,consumeRespawn:n.consumeRespawn}:{})}}
export function normalizeAI(raw,type='enemy'){raw=raw||{};const role=type==='npc'?'npc':type==='enemy'?'enemy':raw.role==='npc'?'npc':'enemy',parts={};for(const slot of CHARACTER_PARTS)if(typeof raw.parts?.[slot]==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(raw.parts[slot]))parts[slot]=raw.parts[slot];for(const slot of SIDE_SLOTS)if(['left','right','both'].includes(raw.parts?.[slot+'_side']))parts[slot+'_side']=raw.parts[slot+'_side'];return {role,behavior:role==='npc'&&['roam','patrol','interact'].includes(raw.behavior)?raw.behavior:role==='npc'?'roam':'combat',count:type==='ai_spawner'?Math.round(num(raw.count,1,1,4)):1,visualMode:['default','random','custom'].includes(raw.visualMode)?raw.visualMode:'random',parts,awareness:num(raw.awareness,10,2,25),roamRadius:num(raw.roamRadius,5,1,18),courage:num(raw.courage,.5,0,1),throwRange:num(raw.throwRange,6,2,12),respawnEnabled:raw.respawnEnabled!==false,retaliationRadius:num(raw.retaliationRadius,8,2,25),retaliationTimeout:num(raw.retaliationTimeout,12,2,30),routeId:id(raw.routeId)?raw.routeId:'',routeChance:num(raw.routeChance,.65,0,1),routeJoinRadius:num(raw.routeJoinRadius,6,1,20),interactChance:num(raw.interactChance,role==='npc'&&raw.behavior==='interact'?1:.35,0,1)}}
export function normalizeActor(raw,arena=22){
 const type=ACTOR_TYPES.includes(raw?.type)?raw.type:null;if(!type||!id(raw.id))return null;
 const p=vec(raw.position,[0,0,0],type==='scene'?-10000:-500,type==='scene'?10000:500);if(type!=='scene'){p[0]=clamp(p[0],-arena/2,arena/2);p[2]=clamp(p[2],-arena/2,arena/2);p[1]=clamp(p[1],0,40)}
 return {id:raw.id,type,name:text(raw.name,type,64)||type,defId:type==='item'?text(raw.defId,'',48):'',...(type==='item'&&id(raw.itemAttributeGroup)?{itemAttributeGroup:raw.itemAttributeGroup}:{}),...(type==='item'&&raw.itemOverrides&&Object.keys(raw.itemOverrides).length?{itemOverrides:normalizeItemOverrides(raw.itemOverrides,{kind:raw.itemOverrides.kind||'consume'})}:{}),visual:type==='scene'?worldAsset(raw.visual):'',...(['scene','item','route'].includes(type)&&Object.keys(normalizeSmartPatch(raw.smartMaterial)).length?{smartMaterial:normalizeSmartPatch(raw.smartMaterial)}:{}),collision:type==='scene'&&raw.collision==='mesh'?'mesh':'off',position:p,rotation:vec(raw.rotation,[0,0,0],-360,360),scale:vec(raw.scale,[1,1,1],.01,50),...(AI_ACTOR_TYPES.includes(type)?{ai:normalizeAI(raw.ai,type)}:{}),...(type==='route'?{points:Array.isArray(raw.points)?raw.points.slice(0,MAX_ROUTE_POINTS).map(p=>vec(p,[0,0,0],-1000,1000)):[],closed:raw.closed===true,smooth:raw.smooth!==false,...(raw.generateArea===true?{generateArea:true}:{}),...(raw.road&&typeof raw.road==='object'?{road:normalizeRoad(raw.road)}:{})}:{})};
}
export function normalizeWorldLayout(raw,c={}){
 if(typeof raw==='string'){try{raw=JSON.parse(raw)}catch{return null}}
 if(!raw||raw.schema!==WORLD_SCHEMA||!Array.isArray(raw.definitions)||!Array.isArray(raw.actors)||raw.definitions.length>24||raw.actors.length>64)return null;
 const definitions=[],actors=[],defs=new Set(),ids=new Set();
 for(const d of raw.definitions){if(!id(d?.id)||defs.has(d.id))return null;defs.add(d.id);definitions.push(normalizeDefinition(d,c))}
 for(const a of raw.actors){const row=normalizeActor(a,c.arena??22);if(!row||ids.has(row.id)||row.type==='item'&&!defs.has(row.defId)||row.type==='route'&&row.points.length<2)return null;if(row.type==='item'&&row.itemOverrides){row.itemOverrides=normalizeItemOverrides(row.itemOverrides,definitions.find(d=>d.id===row.defId),c);if(!Object.keys(row.itemOverrides).length)delete row.itemOverrides}ids.add(row.id);actors.push(row)}
 if(actors.reduce((sum,a)=>sum+(a.ai?.count||0),0)>MAX_AI_ACTORS)return null;
 if(raw.kind==='lobby'&&(definitions.length||actors.some(a=>!['spawn','scene'].includes(a.type))))return null;
 const smartMaterials=normalizeSmartLibrary(raw.smartMaterials);return {schema:WORLD_SCHEMA,definitions,actors,...(raw.kind!=='lobby'&&raw.areaConfig?{areaConfig:normalizeAreaConfig(raw.areaConfig)}:{}),...(Object.keys(smartMaterials).length?{smartMaterials}:{}),...(raw.kind==='lobby'?{kind:'lobby'}:{}),...(raw.floorEnabled===false?{floorEnabled:false}:{})}
}
export function serializeWorldLayout(raw,c={}){
 const d=normalizeWorldLayout(raw,c);if(!d)throw Error('World layout invalid (max 24 item definitions / 64 actors).');
 if(d.kind!=='lobby'&&!d.actors.some(a=>a.type==='item'))throw Error('World membutuhkan minimal satu Item untuk snapshot multiplayer.');
 if(!d.actors.some(a=>a.type==='spawn'))throw Error('Tambahkan minimal satu Spawn Point.');
 const s=JSON.stringify(d);if(s.length>24000)throw Error('World layout exceeds 24 KB. Kurangi actor/definition.');return s
}
export function defaultWorldLayout(c={}){
 const arena=c.arena??22,definitions=ITEM_KINDS.map(kind=>({id:'item_'+kind,...itemDefaults(kind,c)})),actors=[];
 for(let i=0;i<10;i++){const a=i*Math.PI*2/10;actors.push(normalizeActor({id:'prop'+i,type:'item',name:'Item '+(i+1),defId:i%3===0?'item_heavy':'item_light',position:[Math.cos(a)*arena*.32,0,Math.sin(a)*arena*.32]},arena))}
 for(let i=0;i<2;i++)actors.push(normalizeActor({id:'interact'+i,type:'item',name:'Interact '+(i+1),defId:'item_interact',position:[(i?1:-1)*arena*.2,0,0]},arena));
 for(let i=0;i<12;i++){const a=i*Math.PI*2/12;actors.push(normalizeActor({id:'spawn'+i,type:'spawn',name:'Spawn '+(i+1),position:[Math.cos(a)*arena*.28,0,Math.sin(a)*arena*.28],rotation:[0,0,0]},arena))}
 return {schema:WORLD_SCHEMA,definitions,actors}
}
const parsed=new Map();
export function capturedLayout(world){
 const raw=world?.layout;if(typeof raw!=='string'||!raw)return null;
 if(!parsed.has(raw)){if(parsed.size>=8)parsed.delete(parsed.keys().next().value);parsed.set(raw,normalizeWorldLayout(raw,{arena:1000}))}
 return parsed.get(raw)
}
export function worldFloorEnabled(world){return capturedLayout(world)?.floorEnabled!==false}
const effectiveCache=new WeakMap();
export function itemDefinition(world,o,c={}){
 const layout=capturedLayout(world);if(layout&&o?.actorId){let map=effectiveCache.get(layout);if(!map){map=new Map();for(const a of layout.actors)if(a.type==='item')map.set(a.id,effectiveItemDefinition(layout,a,c));effectiveCache.set(layout,map)}const d=map.get(o.actorId);if(d)return d}
 const custom=o?.defId&&layout?.definitions.find(d=>d.id===o.defId);return custom||itemDefaults(o?.kind||'light',c)
}
export function itemActor(world,id){return capturedLayout(world)?.actors.find(a=>a.id===id&&a.type==='item')||null}
export function spawnFromLayout(layout,i,n,c){
 const points=layout?.actors.filter(a=>a.type==='spawn')||[];
 if(!points.length)return null;
 const a=points[i%points.length],edge=c.arena/2-c.playerRadius;
 // Extra players sharing a marker receive a small deterministic offset.
 const overflow=Math.floor(i/points.length),angle=overflow*2.399963;
 return {x:clamp(a.position[0]+Math.cos(angle)*overflow*.75,-edge,edge),z:clamp(a.position[2]+Math.sin(angle)*overflow*.75,-edge,edge),y:layout.floorEnabled===false||layout.actors.some(a=>a.type==='scene'&&a.collision==='mesh')?a.position[1]:0,angle:a.rotation[1]*Math.PI/180}
}
export function worldItemInstances(layout,c){
 const items={};for(const a of layout.actors){if(a.type!=='item')continue;const d=effectiveItemDefinition(layout,a,c);const edge=c.arena/2-c.playerRadius,x=clamp(a.position[0],-edge,edge),z=clamp(a.position[2],-edge,edge);items[a.id]={kind:d.kind,defId:d.id,actorId:a.id,x,y:a.position[1],z,state:'ground',holder:'',owner:'',vx:0,vy:0,vz:0,expires:0,resetX:x,resetZ:z,useUntil:0,useSeq:0,useBy:''}}
 return items
}

// Shared curve samples in local coordinates and transformed world coordinates.
export function routeSamples(row,world=false){const pts=row.points||[],n=pts.length;if(n<2)return [];const get=i=>pts[row.closed?(i+n)%n:Math.max(0,Math.min(n-1,i))],out=[];for(let i=0;i<(row.closed?n:n-1);i++){const a=get(i-1),b=get(i),c=get(i+1),d=get(i+2),length=Math.hypot(...c.map((v,j)=>(v-b[j])*(row.scale?.[j]||1))),steps=Math.max(1,Math.min(24,Math.ceil(length/.65)));for(let j=0;j<steps;j++){const t=j/steps;out.push(b.map((v,k)=>row.smooth===false?v+(c[k]-v)*t:.5*((2*v)+(-a[k]+c[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t*t+(-a[k]+3*v-3*c[k]+d[k])*t*t*t)))}}out.push([...get(row.closed?0:n-1)]);if(!world)return out;const [rx,ry,rz]=row.rotation.map(v=>v*Math.PI/180),[sx,sy,sz]=row.scale,[px,py,pz]=row.position;return out.map(p=>{let x=p[0]*sx,y=p[1]*sy,z=p[2]*sz;[x,y]=[x*Math.cos(rz)-y*Math.sin(rz),x*Math.sin(rz)+y*Math.cos(rz)];[x,z]=[x*Math.cos(ry)+z*Math.sin(ry),-x*Math.sin(ry)+z*Math.cos(ry)];[y,z]=[y*Math.cos(rx)-z*Math.sin(rx),y*Math.sin(rx)+z*Math.cos(rx)];return [x+px,y+py,z+pz]})}
