// Exact static triangle surfaces; capsule and sphere narrow phase. No renderer or network dependency.
export const MAX_WORLD_TRIANGLES=40000;
export const MAX_ASSET_TRIANGLES=20000;
const EPS=1e-8,SKIN=.0005;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len2=a=>dot(a,a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),norm=a=>mul(a,1/(Math.sqrt(len2(a))||1));
function pointTriangle(p,a,b,c){
 const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;
 const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;
 const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return add(a,mul(ab,d1/(d1-d3)));
 const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;
 const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return add(a,mul(ac,d2/(d2-d6)));
 const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return add(b,mul(sub(c,b),(d4-d3)/(d4-d3+d5-d6)));
 const inv=1/(va+vb+vc);return add(a,add(mul(ab,vb*inv),mul(ac,vc*inv)))
}
function segmentPair(a,b,c,d){
 const u=sub(b,a),v=sub(d,c),w=sub(a,c),aa=dot(u,u),bb=dot(v,v),ab=dot(u,v),aw=dot(u,w),bw=dot(v,w);let s=0,t=0;
 if(aa<=EPS&&bb<=EPS)return [a,c];
 if(aa<=EPS)t=clamp(bw/bb,0,1);
 else if(bb<=EPS)s=clamp(-aw/aa,0,1);
 else{const det=aa*bb-ab*ab;s=det>EPS?clamp((ab*bw-aw*bb)/det,0,1):0;t=(ab*s+bw)/bb;if(t<0){t=0;s=clamp(-aw/aa,0,1)}else if(t>1){t=1;s=clamp((ab-aw)/aa,0,1)}}
 return [add(a,mul(u,s)),add(c,mul(v,t))]
}
export function closestSegmentTriangle(p,q,t){
 const [a,b,c]=t.v,u=sub(q,p),den=dot(t.normal,u);if(Math.abs(den)>EPS){const f=dot(t.normal,sub(a,p))/den;if(f>=0&&f<=1){const h=add(p,mul(u,f));if(len2(sub(h,pointTriangle(h,a,b,c)))<EPS)return [h,h]}}
 let pair=[p,pointTriangle(p,a,b,c)],best=len2(sub(...pair));
 function consider(v){const d=len2(sub(...v));if(d<best){pair=v;best=d}}
 consider([q,pointTriangle(q,a,b,c)]);for(const [x,y] of [[a,b],[b,c],[c,a]])consider(segmentPair(p,q,x,y));return pair
}
const overlaps=(a,b)=>a.min.every((v,i)=>v<=b.max[i]&&a.max[i]>=b.min[i]);
function bounds(rows){return {min:[0,1,2].map(i=>Math.min(...rows.map(t=>t.min[i]))),max:[0,1,2].map(i=>Math.max(...rows.map(t=>t.max[i])))}}
function tree(rows){if(!rows.length)return null;const box=bounds(rows);if(rows.length<=12)return {...box,rows};const span=sub(box.max,box.min),axis=span.indexOf(Math.max(...span));rows.sort((a,b)=>a.min[axis]+a.max[axis]-b.min[axis]-b.max[axis]);const m=rows.length>>1;return {...box,left:tree(rows.slice(0,m)),right:tree(rows.slice(m))}}
export function createMeshCollider(raw){
 if(raw.length>MAX_WORLD_TRIANGLES)throw Error('World collision exceeds '+MAX_WORLD_TRIANGLES+' triangles. No simplification applied.');
 const rows=[];for(const v of raw){if(v.length!==3||v.some(p=>p.length!==3||p.some(n=>!Number.isFinite(n))))throw Error('Invalid collision vertex');const n=cross(sub(v[1],v[0]),sub(v[2],v[0]));if(len2(n)<1e-18)continue;rows.push({v,normal:norm(n),min:[0,1,2].map(i=>Math.min(...v.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...v.map(p=>p[i])))})}
 const root=tree(rows);return {count:rows.length,query(box){const out=[];function visit(t){if(!t||!overlaps(t,box))return;if(t.rows){for(const r of t.rows)if(overlaps(r,box))out.push(r)}else{visit(t.left);visit(t.right)}}visit(root);return out}}
}
function contacts(collider,p,r,h,previous){
 const a=[p.x,p.y+r,p.z],b=[p.x,p.y+Math.max(r,h-r),p.z],box={min:[p.x-r,p.y,p.z-r],max:[p.x+r,p.y+Math.max(2*r,h),p.z+r]},out=[];
 for(const t of collider.query(box)){const pair=closestSegmentTriangle(a,b,t),delta=sub(...pair),d=Math.sqrt(len2(delta));if(d>=r-SKIN)continue;let n;if(d>EPS)n=mul(delta,1/d);else{const mid=[previous.x,previous.y+h/2,previous.z];n=dot(t.normal,sub(mid,t.v[0]))>=0?t.normal:mul(t.normal,-1)}out.push({normal:n,depth:r-d})}
 return out.sort((a,b)=>b.depth-a.depth)
}
export function capsuleOverlap(collider,p,r,h){r=Math.min(r,h/2);return contacts(collider,p,r,h,p).some(c=>c.depth>.003)}
// Substep by a fraction of capsule radius, resolving exact triangle contacts. Ground probe handles resting contact.
export function moveMeshCapsule(collider,start,delta,r,h,floorEnabled=true){
 r=Math.min(r,h/2);const p={...start},n=Math.max(1,Math.ceil(Math.hypot(delta.x,delta.y,delta.z)/Math.max(.015,r*.35)));let floor=false,ceiling=false,wall=false;
 for(let i=0;i<n;i++){const prev={...p};p.x+=delta.x/n;p.y+=delta.y/n;p.z+=delta.z/n;if(floorEnabled&&p.y<0){p.y=0;floor=true}
  for(let j=0;j<8;j++){const c=contacts(collider,p,r,h,prev)[0];if(!c)break;const [x,y,z]=c.normal,k=c.depth+SKIN;p.x+=x*k;p.y+=y*k;p.z+=z*k;if(y>.55)floor=true;else if(y<-.55)ceiling=true;else wall=true;if(floorEnabled&&p.y<0)p.y=0}
 }
 // Only final support counts as grounded, including walking off a platform.
 const probe={...p,y:p.y-.008};floor=delta.y<=0&&((floorEnabled&&p.y<=.001)||contacts(collider,probe,r,h,p).some(c=>c.normal[1]>.55));
 return {x:p.x,y:floorEnabled?Math.max(0,p.y):p.y,z:p.z,grounded:floor,ceiling,wall}
}
// Sweep a spherical projectile against the same mesh (projectile radius remains its gameplay setting).
export function sweepMeshSphere(collider,start,end,r){
 const d=sub(end,start),steps=Math.max(1,Math.ceil(Math.sqrt(len2(d))/Math.max(.01,r*.3)));
 const hit=t=>{const v=add(start,mul(d,t)),p={x:v[0],y:v[1]-r,z:v[2]};return contacts(collider,p,r,r*2,p).length>0};
 if(hit(0))return {point:start,t:0};for(let i=1;i<=steps;i++){const f=i/steps;if(!hit(f))continue;let lo=(i-1)/steps,hi=f;for(let k=0;k<9;k++){const mid=(lo+hi)/2;if(hit(mid))hi=mid;else lo=mid}return {point:add(start,mul(d,lo)),t:lo}}return null
}
// Find a supporting triangle under a dropped item's origin; vertical walls are not floors.
export function groundHeightBelow(collider,x,z,from){
 let y=0;
 for(const t of collider.query({min:[x,0,z],max:[x,Math.max(0,from),z]})){
  if(Math.abs(t.normal[1])<.55)continue;const a=t.v[0],n=t.normal,py=a[1]-(n[0]*(x-a[0])+n[2]*(z-a[2]))/n[1];
  if(py<y||py>from+EPS)continue;const p=[x,py,z];if(len2(sub(p,pointTriangle(p,...t.v)))<EPS)y=py;
 }
 return y
}
const worlds=new WeakMap();
export function bindWorldCollider(world,collider,actors=0){if(collider?.count){worlds.set(world,collider);world.collision={triangles:collider.count,actors}}return world}
export function worldCollider(world){return worlds.get(world)||null}
