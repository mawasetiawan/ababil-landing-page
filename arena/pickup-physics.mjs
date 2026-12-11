import {actorHeight,actorRadius} from './actor-effects.mjs?v=0.3.44';
import {itemCollision,moveFittedItem,proxyCenter,itemPairContact,legacyGroundProxy,itemTouchesActor} from './item-collision.mjs?v=0.3.48';
// Host-only pickup sphere physics, reusing the existing BVH.
import {moveMeshCapsule} from './mesh-collision.mjs?v=0.3.20';
import {itemDefinition,itemActor} from './world-config.mjs?v=0.3.56';
const memory=new WeakMap(),EPS=.035,REST=.65;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const speed=o=>Math.hypot(o.vx||0,o.vy||0,o.vz||0);
const states=w=>{let m=memory.get(w);if(!m){m=new Map();memory.set(w,m)}return m};
// A new round always starts awake, at the authored positions. No waiting-room pre-simulation.
export function beginPickupPhysics(w){const next=new Map();for(const [id,o] of Object.entries(w.items||{}))if(o.kind!=='interact'&&o.state==='ground')next.set(id,{sleep:false,quiet:0,last:null});memory.set(w,next)}
export function wakePickup(w,id){const s=states(w).get(id);if(s){s.sleep=false;s.quiet=0}}
export function pickupPhysicsStats(w){const a=[...states(w).values()];return {sleeping:a.filter(s=>s.sleep).length,active:a.filter(s=>!s.sleep).length}}
export function stepPickupPhysics(w,c,dt,collider,floorEnabled=true){
 if(dt<=0)return;const cache=states(w),active=[],edge=c.arena/2-c.playerRadius,players=Object.values(w.players).filter(p=>p.hp>0&&Math.hypot(p.inputX||0,p.inputZ||0)>.08);
 for(const id of [...cache.keys()])if(!w.items[id]||w.items[id].state!=='ground'||w.items[id].kind==='interact')cache.delete(id);
 for(const [id,o] of Object.entries(w.items)){if(o.state!=='ground'||o.kind==='interact')continue;const row=itemActor(w,id),d=itemDefinition(w,o,c),r=clamp(d.hitRadius*Math.max(row?.scale?.[0]||1,row?.scale?.[2]||1),.12,1.5),shape=itemCollision(w,id);let s=cache.get(id);if(!s){s={sleep:false,quiet:0,last:null};cache.set(id,s)}if(s.last&&(o.x!==s.last[0]||o.y!==s.last[1]||o.z!==s.last[2]||(s.sleep&&speed(o)>EPS))){s.sleep=false;s.quiet=0}
 for(const p of players){if(shape?((p.y||0)+c.playerHeight<o.y+shape.min[1]||(p.y||0)>o.y+shape.max[1]):Math.abs((p.y||0)-o.y)>c.playerHeight)continue;const center=shape?proxyCenter(shape):[0,r,0],dx=o.x+center[0]-p.x,dz=o.z+center[2]-p.z,len=Math.hypot(dx,dz),reach=c.playerRadius+r+.08;if(shape?itemTouchesActor(shape,[o.x,o.y,o.z],p,actorRadius(p,c),actorHeight(p,c),.08):len<reach){const nx=len>.001?dx/len:(p.inputX||1),nz=len>.001?dz/len:(p.inputZ||0),toward=(p.inputX||0)*nx+(p.inputZ||0)*nz;if(toward>.03){const impulse=Math.min(2.8,c.moveSpeed*toward*(o.kind==='heavy'?.28:.48));o.vx=(o.vx||0)+nx*impulse*dt*10;o.vz=(o.vz||0)+nz*impulse*dt*10;s.sleep=false;s.quiet=0}}}
 active.push({id,o,s,r,shape,mass:o.kind==='heavy'?3:1,supported:false});}
 for(const a of active){const {id,o,s,r,shape}=a;if(s.sleep){a.supported=true;continue}o.vx=clamp(o.vx||0,-20,20);o.vz=clamp(o.vz||0,-20,20);o.vy=Math.max(-35,(o.vy||0)-9.8*dt);const start={x:o.x,y:o.y||0,z:o.z},delta={x:o.vx*dt,y:o.vy*dt,z:o.vz*dt};let m;
 if(shape)m=moveFittedItem(collider,shape,start,delta,floorEnabled);else if(collider)m=moveMeshCapsule(collider,start,delta,r,2*r,floorEnabled);else{let y=start.y+delta.y;const supported=floorEnabled&&y<=0&&o.vy<=0;if(supported)y=0;m={x:start.x+delta.x,y,z:start.z+delta.z,grounded:supported,wall:false,ceiling:false}}
 o.x=clamp(m.x,-edge,edge);o.z=clamp(m.z,-edge,edge);o.y=m.y;a.supported=m.grounded;
 if(Math.abs(o.x-(start.x+delta.x))>.002)o.vx*=m.wall||Math.abs(o.x)>=edge-.001?-.18:.3;if(Math.abs(o.z-(start.z+delta.z))>.002)o.vz*=m.wall||Math.abs(o.z)>=edge-.001?-.18:.3;
 if(m.ceiling&&o.vy>0)o.vy=0;if(m.grounded){o.vy=o.vy< -1.2?-o.vy*.18:0;const friction=Math.exp(-7*dt);o.vx*=friction;o.vz*=friction}else{o.vx*=Math.exp(-.15*dt);o.vz*=Math.exp(-.15*dt)}
 if(o.y<-45){const row=itemActor(w,id);o.x=o.resetX??row?.position?.[0]??0;o.z=o.resetZ??row?.position?.[2]??0;o.y=row?.position?.[1]??0;o.vx=o.vy=o.vz=0;s.quiet=0;a.supported=false}}
 if(active.some(a=>!a.s.sleep))for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){const a=active[i],b=active[j];if(a.s.sleep&&b.s.sleep)continue;let nx,ny,nz,depth;if(a.shape||b.shape){const hit=itemPairContact(a.shape||legacyGroundProxy(a.r),[a.o.x,a.o.y,a.o.z],b.shape||legacyGroundProxy(b.r),[b.o.x,b.o.y,b.o.z]);if(!hit||hit.depth<.001)continue;[nx,ny,nz]=hit.normal;depth=hit.depth}else{const dx=b.o.x-a.o.x,dy=b.o.y+b.r-a.o.y-a.r,dz=b.o.z-a.o.z,min=a.r+b.r;if(Math.abs(dx)>=min||Math.abs(dy)>=min||Math.abs(dz)>=min)continue;const len=Math.hypot(dx,dy,dz);if(len>=min-.001)continue;nx=len>.001?dx/len:1;ny=len>.001?dy/len:0;nz=len>.001?dz/len:0;depth=min-len}const ia=1/a.mass,ib=1/b.mass,sum=ia+ib,closing=((b.o.vx||0)-(a.o.vx||0))*nx+((b.o.vy||0)-(a.o.vy||0))*ny+((b.o.vz||0)-(a.o.vz||0))*nz,imp=closing<0?-1.15*closing/sum:0,overlap=Math.min(.12,depth*.65);
 for(const [k,sign,inv] of [[a,-1,ia],[b,1,ib]]){k.o.vx=(k.o.vx||0)+sign*nx*imp*inv;k.o.vy=(k.o.vy||0)+sign*ny*imp*inv;k.o.vz=(k.o.vz||0)+sign*nz*imp*inv;const push=sign*overlap*inv/sum,start={x:k.o.x,y:k.o.y,z:k.o.z},d={x:nx*push,y:ny*push,z:nz*push},pos=k.shape?moveFittedItem(collider,k.shape,start,d,floorEnabled):collider?moveMeshCapsule(collider,start,d,k.r,2*k.r,floorEnabled):{x:start.x+d.x,y:floorEnabled?Math.max(0,start.y+d.y):start.y+d.y,z:start.z+d.z};k.o.x=clamp(pos.x,-edge,edge);k.o.y=pos.y;k.o.z=clamp(pos.z,-edge,edge);k.s.sleep=false;k.s.quiet=0}}
 for(const a of active){const {o,s}=a;if(!s.sleep){if(a.supported&&speed(o)<EPS){s.quiet+=dt;if(s.quiet>=REST){s.sleep=true;o.vx=o.vy=o.vz=0}}else s.quiet=0}s.last=[o.x,o.y,o.z]}
}
