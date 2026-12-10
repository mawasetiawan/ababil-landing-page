// Runtime for Blender roundbox.expression-pack/1. Uses existing replicated state only.
export const EXPRESSION_EVENTS=['idle','walk','run','jump','fall','land','attack','charge','hit','lowHP','death','victory','blink','manual'];
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export function parseExpressionPack(p){
 if(!p||p.schema!=='roundbox.expression-pack/1'||p.slot!=='face'||!/^[-a-zA-Z0-9_]{1,40}$/.test(p.id||'')||typeof p.mesh!=='string'||typeof p.atlas!=='string'||typeof p.material!=='string'||!p.material)return null;
 const g=p.grid||{},c=g.columns,r=g.rows,b=g.baseTile;
 if(!Number.isInteger(c)||!Number.isInteger(r)||c<1||r<1||c>32||r>32||!Number.isInteger(b)||b<0||b>=c*r||g.indexOrigin!=='top-left'||g.order!=='row-major'||g.uvMode!=='offset-from-baked-tile'||g.gltfFlipY!==false)return null;
 const events={};for(const k of EXPRESSION_EVENTS){const e=p.events?.[k];if(e&&Number.isInteger(e.tile)&&e.tile>=0&&e.tile<c*r)events[k]={tile:e.tile,holdSeconds:clamp(Number(e.holdSeconds)||0,0,30)}}
 const priority=[...new Set([...(Array.isArray(p.priority)?p.priority.filter(k=>EXPRESSION_EVENTS.includes(k)):[]),...['death','hit','manual','attack','charge','lowHP','jump','fall','land','run','walk','victory','idle']])];
 const blink={intervalSeconds:clamp(Number(p.blink?.intervalSeconds)||0,0,120),durationSeconds:clamp(Number(p.blink?.durationSeconds)||0,0,2)};
 return {...p,grid:{...g,columns:c,rows:r,baseTile:b},events,priority,blink,texCoord:Number.isInteger(p.texCoord)?p.texCoord:0};
}
export function tileOffset(g,i){return [(i%g.columns-g.baseTile%g.columns)/g.columns,(Math.floor(i/g.columns)-Math.floor(g.baseTile/g.columns))/g.rows]}
export function createExpressionState(pack){
 const e=pack.events,holds={};let previous=null,epoch=null,blinkStart=null;
 const reset=()=>{for(const k of Object.keys(holds))delete holds[k];previous=null;blinkStart=null};
 return {reset,update(p,now,{worldEpoch=0,maxHP=100,victory=false}={}){
  if(epoch!==worldEpoch){epoch=worldEpoch;reset()}if(blinkStart===null)blinkStart=now;
  const was=previous;const cur={damage:p.damageSeq||0,action:p.action||'idle',serial:p.actionSerial||0,jump:p.jumpSeq||0,land:p.landSeq||0,dead:p.hp<=0};
  const active=new Set();const trigger=k=>{if(e[k]){active.add(k);holds[k]=now+e[k].holdSeconds*1000}};
  if(cur.dead){for(const k of Object.keys(holds))delete holds[k];previous=cur;return e.death?.tile??pack.grid.baseTile}
  if(was?.dead){reset();blinkStart=now}
  if(was&&!was.dead&&cur.damage>was.damage)trigger('hit');
  if(cur.action==='hit'||cur.action==='throw'){active.add('attack');if(!was||was.serial!==cur.serial||was.action!==cur.action)trigger('attack')}
  if(cur.action==='charge'||p.chargeAt>0)active.add('charge');
  if(p.grounded===false){delete holds.land;if(p.vy<0){delete holds.jump;active.add('fall')}else{active.add('jump');if(!was||was.jump!==cur.jump)trigger('jump')}}
  else{delete holds.jump;if((was&&cur.land>was.land)||(!was&&p.landUntil>now))trigger('land')}
  if(p.hp>0&&p.hp<=maxHP*.3)active.add('lowHP');
  for(const [k,until] of Object.entries(holds)){if(until>now)active.add(k);else delete holds[k]}
  if(victory){active.clear();active.add('victory')}else{if(cur.action==='move'||Math.hypot(p.inputX||0,p.inputZ||0)>.05)active.add(p.walking?'walk':'run');active.add('idle')}
  previous=cur;const key=pack.priority.find(k=>active.has(k)&&e[k]);let tile=e[key]?.tile??e.idle?.tile??pack.grid.baseTile;
  const interval=pack.blink.intervalSeconds*1000,duration=pack.blink.durationSeconds*1000;
  if((key==='idle'||key==='walk'||key==='run')&&e.blink&&interval>0&&duration>0&&now-blinkStart>=interval&&(now-blinkStart)%interval<duration)tile=e.blink.tile;
  return tile
 }}
}
// Material and transform belong to an individual avatar; image source remains shared.
export function bindExpression(root,pack){
 const materials=new Map(),textures=new Map(),targets=[];let tile=-1,disposed=false;
 root.traverse(o=>{if(!o.isMesh||o.userData.rbSlot!=='face'||!o.material)return;
 const swap=m=>{if(!m?.map||m.name!==pack.material)return m;if(materials.has(m))return materials.get(m);
 const copy=m.clone();let tex=textures.get(m.map);if(!tex){tex=m.map.clone();tex.flipY=false;tex.needsUpdate=true;textures.set(m.map,tex);targets.push({tex,u:tex.offset.x,v:tex.offset.y})}copy.map=tex;copy.needsUpdate=true;materials.set(m,copy);return copy};o.material=Array.isArray(o.material)?o.material.map(swap):swap(o.material)
 });
 if(!targets.length)return null;
 const state=createExpressionState(pack);
 function setTile(i){if(disposed||!Number.isInteger(i)||i<0||i>=pack.grid.columns*pack.grid.rows||tile===i)return;tile=i;const [u,v]=tileOffset(pack.grid,i);for(const t of targets){t.tex.offset.set(t.u+u,t.v+v);t.tex.updateMatrix()}}
 setTile(pack.events.idle?.tile??pack.grid.baseTile);
 return {pack,setTile,preview(event){setTile(pack.events[event]?.tile??pack.events.idle?.tile??pack.grid.baseTile)},update(p,now,ctx){setTile(state.update(p,now,ctx))},dispose(){if(disposed)return;disposed=true;for(const t of textures.values())t.dispose();for(const m of materials.values())m.dispose()}}
}
