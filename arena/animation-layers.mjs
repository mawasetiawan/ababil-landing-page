// Visual-only rotation layers, evaluated after locomotion. No physics/root motion changes.
export const LAYER_EVENTS=['holding','holding_small','holding_heavy','charge','hit','throw','pickup','interact'];
export const LAYER_MODES=['full','upper','arms'];
export const DEFAULT_LAYERS=Object.freeze({version:2,holding:'upper',holding_small:'upper',holding_heavy:'upper',charge:'upper',hit:'full',throw:'upper',pickup:'full',interact:'full',blend:.15});
export function layerSettings(raw){
 let p=raw; if(typeof p==='string'){try{p=JSON.parse(p)}catch{p={}}}
 const result={...DEFAULT_LAYERS};
 for(const k of LAYER_EVENTS)if(LAYER_MODES.includes(p?.[k])&&!(k==='throw'&&p[k]==='full'&&p.version!==2))result[k]=p[k];
 for(const k of ['holding','holding_small','holding_heavy']){if(k!=='holding'&&!LAYER_MODES.includes(p?.[k]))result[k]=result.holding;if(result[k]==='full')result[k]='upper'}
 if(typeof p?.blend==='number'&&Number.isFinite(p.blend))result.blend=Math.max(0,Math.min(.5,p.blend));
 return result
}
export function maskBone(name,mode){
 const key=String(name||'').replace(/^.*[|:]/,'').replace(/_\d+$/,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
 const arms=/^(left|right)(shoulder|clavicle|arm|upperarm|forearm|lowerarm|hand|wrist|thumb|index|middle|ring|pinky|little|finger)/.test(key);
 return mode==='arms'?arms:mode==='upper'&&(arms||/^(spine|chest|upperchest|neck|head|lefteye|righteye)/.test(key))
}
export const isHoldingEvent=k=>['holding','holding_small','holding_heavy'].includes(k);
export function holdingSlot(kind,clips){const k=kind==='heavy'?'holding_heavy':'holding_small';return clips['RB_slot_'+k]?k:'holding'}
const onceStates=new Set(['hit_reaction','hit','throw','pickup','death','interact','jump','land']);
export function animationPlan(p,at,clips,map,auto,layers,localInput=null){
 const exact=k=>clips['RB_slot_'+k]?'RB_slot_'+k:clips[map[k]]?map[k]:clips[auto?.[k]]?auto[k]:null;
 const move=()=>{if(p.action==='interact'||p.action==='hit'&&p.actionUntil>at)return 'idle';const moving=localInput?Math.hypot(localInput.x||0,localInput.z||0)>.05:p.action==='move'||Math.hypot(p.inputX||0,p.inputZ||0)>.05;return moving?(localInput?localInput.walk:p.walking)?'walk':'run':'idle'};
 const air=p.grounded===false?(p.vy<0&&exact('fall')?'fall':'jump'):null;
 const land=p.grounded!==false&&move()==='idle'&&p.landUntil>at&&exact('land')?'land':null;
 const dead=p.hp<=0,action=p.action||'idle',reaction=!dead&&action==='hit_reaction'&&p.actionUntil>at,mask=layers[action],layered=!dead&&!reaction&&mask&&mask!=='full',overlayName=layered?exact(action==='hit'?(p.attackSlot||'hit'):action):null;
 const dashing=!dead&&!reaction&&!p.prone&&p.dashUntil>at;const attack=p.action==='hit'&&p.actionUntil>at,attackSlot=attack?(p.attackSlot||'hit'):'hit';const holdSlot=holdingSlot(p.heldKind,clips),holdingName=!dead&&!reaction&&!p.prone&&p.held&&(action==='idle'||action==='move')?exact(holdSlot):null;
 const overlay=dashing?null:overlayName?{name:overlayName,event:action,playbackSlot:action==='hit'?(p.attackSlot||'hit'):action,mask,serial:p.actionSerial||0}:holdingName?{name:holdingName,event:holdSlot,mask:layers[holdSlot]||layers.holding||'upper',serial:p.held}:null;
 const special=p.prone?'prone_idle':dashing?'dash_loop':p.flying?(move()==='idle'&&Math.abs(p.vy||0)<.05?'fly_idle':'fly_move'):null;const state=dead?'death':reaction?'hit_reaction':attack&&!layered?'hit':special||air||land||(layered||action==='move'||action==='idle'?move():action);
 const own=state==='hit_reaction'?(clips.RB_slot_hit_reaction?'RB_slot_hit_reaction':null):exact(state==='hit'?attackSlot:state),fallbackMove=['walk','run'].includes(state)?exact('move'):null;const name=own||fallbackMove||exact('idle')||Object.keys(clips).find(n=>n!==overlayName);
 const serial=state==='dash_loop'?p.dashSeq:state==='jump'||state==='fall'?p.jumpSeq:state==='land'?p.landSeq:p.actionSerial;
 return {state,name,serial,hasClip:!!own,playbackSlot:own?(state==='hit'?attackSlot:state):fallbackMove?'move':'idle',once:onceStates.has(state),overlay,clear:dead||reaction||dashing||(!overlay&&LAYER_EVENTS.includes(state))}
}
// Tracks have already been retargeted to target bone names by avatar.mjs.
// Restore unmodified base rotation before every mixer tick, so sparse clips never accumulate overrides.
export function createRotationLayer(root,clips){
 const bones=new Map();root.traverse(o=>{if(o.isBone&&!bones.has(o.name))bones.set(o.name,o)});
 const cache=new Map(),saved=new Map();let active=[],key='';
 function prepare(){for(const [bone,q] of saved)bone.quaternion.copy(q);saved.clear()}
 function tracks(name,mask){
  const id=name+'|'+mask;if(cache.has(id))return cache.get(id);
  const clip=clips[name]?.getClip?.(),list=[];
  if(clip)for(const t of clip.tracks){if(!t.name.endsWith('.quaternion')||t.getValueSize()!==4)continue;const bone=bones.get(t.name.slice(0,-11));if(!bone||!maskBone(bone.name,mask))continue;list.push({bone,sample:t.createInterpolant(),q:bone.quaternion.clone()})}
  const value={duration:Math.max(0,clip?.duration||0),list};cache.set(id,value);return value
 }
 function update(overlay,dt,blend,clear=false){
  const next=overlay?JSON.stringify([overlay.name,overlay.mask,overlay.serial,overlay.rule?.mode||'hold']):'';
  if(clear){active=[];key='';return}
  if(next!==key){for(const s of active)s.target=0;key=next;if(overlay){const set=tracks(overlay.name,overlay.mask);if(set.list.length)active.push({set,time:0,weight:0,target:1,rule:overlay.rule,event:overlay.event||null,name:overlay.name,mask:overlay.mask})}}
  if(overlay)for(const s of active)if(s.target)s.rule=overlay.rule;
  const poses=new Map();
  for(const s of active){const fade=s.target?s.rule?.blendIn??blend:s.rule?.blendOut??blend,step=fade>0?Math.max(0,dt)/fade:1;s.weight=s.target?Math.min(1,s.weight+step):Math.max(0,s.weight-step);const time=s.target&&overlay?.event==='hit'&&Number.isFinite(overlay.clockTime)?overlay.clockTime:s.time+Math.max(0,dt)*(s.rule?.rate??1);s.time=s.rule?.mode==='loop'&&s.set.duration>0?time%s.set.duration:Math.min(s.set.duration,time);if(s.weight<=0)continue;
   for(const t of s.set.list){t.q.fromArray(t.sample.evaluate(s.time)).normalize();let pose=poses.get(t.bone);if(!pose){pose={q:t.q.clone(),w:s.weight};poses.set(t.bone,pose)}else{pose.q.slerp(t.q,s.weight/(pose.w+s.weight));pose.w+=s.weight}}
  }
  active=active.filter(s=>s.target||s.weight>0);
  for(const [bone,pose] of poses){saved.set(bone,bone.quaternion.clone());bone.quaternion.slerp(pose.q,Math.min(1,pose.w))}
 }
 function dispose(){prepare();active=[];key='';cache.clear()}
 return {prepare,update,dispose,diagnostics(){return active.map(s=>({event:s.event,clip:s.name,mask:s.mask,time:s.time,duration:s.set.duration,weight:s.weight,trackCount:s.set.list.length,fadingOut:!s.target}))}}
}
