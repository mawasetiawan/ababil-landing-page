// Host-only fitted translation proxies. Existing items retain the legacy sphere path.
// Convex proxy = bounded 14-DOP (3 axis pairs + 4 diagonal pairs), enclosing all mesh vertices.
import {closestSegmentTriangle,sweepMeshSphere,moveMeshCapsule} from './mesh-collision.mjs?v=0.3.20';
const E=1e-7,SKIN=.0005,axis=[[1,0,0],[0,1,0],[0,0,1]],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),neg=a=>mul(a,-1),xyz=o=>[o.x,o.y||0,o.z],clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const worlds=new WeakMap();
export function bindItemCollisions(w,shapes){if(shapes?.size)worlds.set(w,shapes);return w}
export function itemCollision(w,id){return worlds.get(w)?.get(id)||null}
const unique=(list,n)=>{if(len(n)<E)return;n=unit(n);if(!list.some(v=>Math.abs(dot(v,n))>1-1e-6))list.push(n)};
function interval(vertices,n){let lo=Infinity,hi=-Infinity;for(const p of vertices){const d=dot(p,n);lo=Math.min(lo,d);hi=Math.max(hi,d)}return [lo,hi]}
function aabb(vertices){return {min:axis.map(n=>interval(vertices,n)[0]),max:axis.map(n=>interval(vertices,n)[1])}}
export function fitItemCollision(type,points){
 if(!['box','convex','circle'].includes(type)||!points.length||points.some(p=>p.length!==3||p.some(v=>!Number.isFinite(v))))throw Error('Invalid item collision geometry');
 const bounds=aabb(points),center=mul(add(bounds.min,bounds.max),.5);
 if(type==='circle'){let radius=.025;for(const p of points)radius=Math.max(radius,len(sub(p,center)));return {type,center,radius,min:sub(center,[radius,radius,radius]),max:add(center,[radius,radius,radius])}}
 const dirs=type==='box'?axis:[...axis,...[[1,1,1],[1,1,-1],[1,-1,1],[-1,1,1]].map(unit)];
 const planes=[];for(const n of dirs){let [lo,hi]=interval(points,n);if(hi-lo<.05){const mid=(lo+hi)/2;lo=mid-.025;hi=mid+.025}planes.push({n,d:hi},{n:neg(n),d:-lo})}
 const vertices=[];for(let i=0;i<planes.length;i++)for(let j=i+1;j<planes.length;j++)for(let k=j+1;k<planes.length;k++){const a=planes[i],b=planes[j],c=planes[k],bc=cross(b.n,c.n),det=dot(a.n,bc);if(Math.abs(det)<E)continue;const p=mul(add(add(mul(bc,a.d),mul(cross(c.n,a.n),b.d)),mul(cross(a.n,b.n),c.d)),1/det);if(planes.every(q=>dot(q.n,p)<=q.d+1e-6)&&!vertices.some(q=>len(sub(q,p))<1e-6))vertices.push(p)}
 const faces=[],edges=[],triangles=[],normals=[];for(const {n,d} of planes){const ids=vertices.map((p,i)=>Math.abs(dot(p,n)-d)<1e-5?i:-1).filter(i=>i>=0);if(ids.length<3)continue;const mid=mul(ids.reduce((v,i)=>add(v,vertices[i]),[0,0,0]),1/ids.length),u=unit(cross(n,Math.abs(n[0])<.8?axis[0]:axis[1])),v=cross(n,u);ids.sort((a,b)=>Math.atan2(dot(sub(vertices[a],mid),v),dot(sub(vertices[a],mid),u))-Math.atan2(dot(sub(vertices[b],mid),v),dot(sub(vertices[b],mid),u)));faces.push({n,d,ids});unique(normals,n);for(let i=0;i<ids.length;i++)unique(edges,sub(vertices[ids[(i+1)%ids.length]],vertices[ids[i]]));for(let i=1;i<ids.length-1;i++){const a=vertices[ids[0]],b=vertices[ids[i]],c=vertices[ids[i+1]];if(len(cross(sub(b,a),sub(c,a)))>E*E)triangles.push({v:[a,b,c],normal:n})}}
 if(!triangles.length)throw Error('Degenerate item collision proxy');return {type,vertices,faces,triangles,normals,edges,...aabb(vertices)}
}
// Rotate the fitted local proxy after fitting, so a rotated thin box does not inflate to a world AABB.
export function rotateItemCollision(shape,rotate){if(shape.type==='circle'){const center=rotate(shape.center),r=shape.radius;return {...shape,center,min:sub(center,[r,r,r]),max:add(center,[r,r,r])}}const vertices=shape.vertices.map(rotate),faces=shape.faces.map(f=>({...f,n:rotate(f.n)})),triangles=shape.triangles.map(t=>({v:t.v.map(rotate),normal:rotate(t.normal)}));return {...shape,vertices,faces,triangles,normals:shape.normals.map(rotate),edges:shape.edges.map(rotate),...aabb(vertices)}}
export function proxyWire(shape){if(shape.type==='circle'){const lines=[];for(let plane=0;plane<3;plane++)for(let j=0;j<32;j++)for(const a of [j,j+1]){const v=[...shape.center],t=a*Math.PI/16;v[(plane+1)%3]+=Math.cos(t)*shape.radius;v[(plane+2)%3]+=Math.sin(t)*shape.radius;lines.push(v)}return lines}const out=[],seen=new Set();for(const f of shape.faces)for(let i=0;i<f.ids.length;i++){const a=f.ids[i],b=f.ids[(i+1)%f.ids.length],key=Math.min(a,b)+'|'+Math.max(a,b);if(!seen.has(key)){seen.add(key);out.push(shape.vertices[a],shape.vertices[b])}}return out}
export function fallbackItemPoints(kind){const [x,y,z]=kind==='heavy'?[.425,.36,.375]:[.24,.24,.24],out=[];for(const i of [-1,1])for(const j of [0,2])for(const k of [-1,1])out.push([i*x,j*y,k*z]);return out}
function axesFor(shape,other){const ns=[...shape.normals];for(const n of other.normals)unique(ns,n);for(const a of shape.edges)for(const b of other.edges)unique(ns,cross(a,b));return ns}
// Continuous separating-axis test for a translating convex polytope. No rotational dynamics.
function sat(shape,start,delta,other,at){let enter=-Infinity,exit=Infinity,normal=null,depth=Infinity,penetration=null;for(const n of axesFor(shape,other)){const [a,b]=interval(shape.vertices,n),[c,d]=interval(other.vertices,n),offset=dot(sub(start,at),n),lo=a+offset,hi=b+offset,s=dot(delta,n),left=c-hi,right=d-lo;
 if(left>0||right<0){if(Math.abs(s)<E)return null}else{const move=Math.min(-left,right);if(move<depth){depth=move;penetration=-left<right?neg(n):n}}
 if(Math.abs(s)<E)continue;let t0=left/s,t1=right/s;if(t0>t1)[t0,t1]=[t1,t0];if(t0>enter){enter=t0;normal=s>0?neg(n):n}exit=Math.min(exit,t1);if(enter>exit+E)return null}
 if(exit<0||enter>1)return null;
 if(enter<=E&&depth<Infinity){if(depth>SKIN)return {t:0,normal:penetration,depth};if(dot(delta,penetration)>=-E)return null;return {t:0,normal:penetration,depth:0}}
 if(enter<0||!normal)return null;return {t:Math.max(0,enter),normal,depth:0}
}
function triangleShape(t){return {vertices:t.v,normals:[t.normal],edges:[sub(t.v[1],t.v[0]),sub(t.v[2],t.v[1]),sub(t.v[0],t.v[2])]}}
function sweptBounds(shape,start,end){return {min:shape.min.map((v,i)=>v+Math.min(start[i],end[i])-SKIN),max:shape.max.map((v,i)=>v+Math.max(start[i],end[i])+SKIN)}}
export function sweepItemMesh(collider,shape,start,end){if(!collider?.count)return null;const delta=sub(end,start);
 if(shape.type==='circle'){const from=add(start,shape.center),to=add(end,shape.center),hit=sweepMeshSphere(collider,from,to,shape.radius);return hit&&{...hit,point:sub(hit.point,shape.center)}}
 let best=null;for(const t of collider.query(sweptBounds(shape,start,end))){const hit=sat(shape,start,delta,triangleShape(t),[0,0,0]);if(hit&&(!best||hit.t<best.t||hit.t===best.t&&hit.depth>best.depth))best=hit}return best&&{...best,point:add(start,mul(delta,Math.max(0,best.t-SKIN/(len(delta)||1))))}
}
export function moveFittedItem(collider,shape,start,delta,floorEnabled=true){const p=xyz(start),d=xyz(delta);if(shape.type==='circle'){const r=shape.radius,offset=add(shape.center,[0,-r,0]),s=add(p,offset),m=collider?moveMeshCapsule(collider,{x:s[0],y:s[1],z:s[2]},delta,r,2*r,floorEnabled):{x:s[0]+d[0],y:floorEnabled?Math.max(0,s[1]+d[1]):s[1]+d[1],z:s[2]+d[2],grounded:floorEnabled&&s[1]+d[1]<=0&&d[1]<=0,wall:false,ceiling:false};return {...m,x:m.x-offset[0],y:m.y-offset[1],z:m.z-offset[2]}}
 let pos=p,remaining=d,wall=false,ceiling=false;const floor=-shape.min[1];if(floorEnabled&&pos[1]<floor)pos=[pos[0],floor,pos[2]];
 for(let i=0;i<5;i++){let end=add(pos,remaining);if(floorEnabled&&end[1]<floor)end[1]=floor;remaining=sub(end,pos);const hit=sweepItemMesh(collider,shape,pos,end);if(!hit){pos=end;break}const n=hit.normal;if(n[1]<-.55)ceiling=true;else if(Math.abs(n[1])<=.55)wall=true;pos=add(hit.point,mul(n,hit.depth+SKIN));if(floorEnabled&&pos[1]<floor)pos[1]=floor;const rest=mul(remaining,1-hit.t),into=dot(rest,n);remaining=into<0?sub(rest,mul(n,into)):rest;if(len(remaining)<E&&hit.depth<=SKIN)break}
 const probe=sweepItemMesh(collider,shape,pos,add(pos,[0,-.008,0]));return {x:pos[0],y:pos[1],z:pos[2],grounded:d[1]<=0&&(floorEnabled&&pos[1]<=floor+.001||probe?.normal?.[1]>.55),wall,ceiling}
}
// Distance from a capsule spine to a closed convex shape, then conservative advancement.
function spineDistance(shape,a,b){const inside=p=>shape.faces.every(f=>dot(p,f.n)<=f.d+E);if(inside(a)||inside(b))return 0;let best=Infinity;for(const t of shape.triangles){const pair=closestSegmentTriangle(a,b,t);best=Math.min(best,len(sub(...pair)));if(best<E)break}return best}
export function itemTouchesActor(shape,at,p,r,h,margin=0){const a=[p.x,(p.y||0)+r,p.z],b=[p.x,(p.y||0)+h-r,p.z];if(shape.min.some((v,i)=>v+at[i]>Math.max(a[i],b[i])+r+margin||shape.max[i]+at[i]<Math.min(a[i],b[i])-r-margin))return false;
 if(shape.type==='circle'){const center=add(at,shape.center),nearest=[a[0],clamp(center[1],a[1],b[1]),a[2]];return len(sub(center,nearest))<=shape.radius+r+margin}return spineDistance(shape,sub(a,at),sub(b,at))<=r+margin}
export function sweepItemActor(shape,start,end,actor,c,capsuleHitTime,actorHeight,actorRadius){if(shape.type==='circle')return capsuleHitTime(add(start,shape.center),add(end,shape.center),actor,c,shape.radius);const r=actorRadius(actor,c),h=actorHeight(actor,c),a=[actor.x,(actor.y||0)+r,actor.z],b=[actor.x,(actor.y||0)+h-r,actor.z],delta=sub(end,start),speed=len(delta),bb=sweptBounds(shape,start,end);if(a.some((v,i)=>Math.min(v,b[i])-r>bb.max[i]||Math.max(v,b[i])+r<bb.min[i]))return null;
 let t=0;for(let i=0;i<32;i++){const p=add(start,mul(delta,t)),distance=spineDistance(shape,sub(a,p),sub(b,p)),gap=distance-r;if(gap<=.0005)return t;if(speed<E)return null;t+=gap/speed;if(t>1)return null}return null
}
export function proxyFloor(shape){return -shape.min[1]}
export function proxyCenter(shape){return shape.type==='circle'?shape.center:mul(add(shape.min,shape.max),.5)}
// Ground pair overlap: convex SAT, exact sphere/sphere, sphere-to-convex nearest surface.
function spherePoly(s,at,p,bt){const center=sub(add(at,s.center),bt);let nearest=null,d=Infinity;for(const t of p.triangles){const q=closestSegmentTriangle(center,center,t),v=sub(q[0],q[1]),l=len(v);if(l<d){d=l;nearest=v}}const inside=p.faces.every(f=>dot(center,f.n)<=f.d+E);if(!inside&&d>=s.radius)return null;if(inside){let face=null,gap=Infinity;for(const f of p.faces){const g=f.d-dot(center,f.n);if(g<gap){gap=g;face=f}}return {normal:neg(face.n),depth:s.radius+gap}}return {normal:d>E?neg(mul(nearest,1/d)):[1,0,0],depth:s.radius-d}}
export function itemPairContact(a,at,b,bt){if(a.min.some((v,i)=>v+at[i]>=b.max[i]+bt[i]||a.max[i]+at[i]<=b.min[i]+bt[i]))return null;if(a.type==='circle'&&b.type==='circle'){const d=sub(add(bt,b.center),add(at,a.center)),l=len(d),depth=a.radius+b.radius-l;return depth>0?{normal:l>E?mul(d,1/l):[1,0,0],depth}:null}if(a.type==='circle')return spherePoly(a,at,b,bt);if(b.type==='circle'){const h=spherePoly(b,bt,a,at);return h&&{...h,normal:neg(h.normal)}}const hit=sat(a,at,[0,0,0],b,bt);return hit&&hit.depth>0?{normal:neg(hit.normal),depth:hit.depth}:null}
export function legacyGroundProxy(r){return {type:'circle',center:[0,r,0],radius:r,min:[-r,0,-r],max:[r,2*r,r]}}
