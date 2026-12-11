// Deterministic, bounded hemisphere ray samples against the source mesh in bind/object space.
// Cached by smart-material geometry. Four radii let the shader adjust local AO live.
export const AO_TRIANGLE_LIMIT=24000,AO_SAMPLE_LIMIT=18000;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a);return l>1e-10?a.map(x=>x/l):[0,1,0]},add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s);
const read=(a,i)=>a.getX?[a.getX(i),a.getY(i),a.getZ(i)]:[a[i*3],a[i*3+1],a[i*3+2]];
export function analyzeSmartAO(position,index,normal,extent){
 const ic=index?.count??index?.length??position.count??position.length/3,n=Math.floor(ic/3);if(n<1||n>AO_TRIANGLE_LIMIT||ic>AO_SAMPLE_LIMIT*3)return null;
 const id=i=>index?index.getX?index.getX(i):index[i]:i,tri=[],samples=new Map(),out=new Float32Array(n*12),radii=[.02,.08,.25,.5],eps=Math.max(1e-8,extent*1e-5);
 for(let f=0;f<n;f++){const p=[0,1,2].map(k=>read(position,id(f*3+k))),e1=sub(p[1],p[0]),e2=sub(p[2],p[0]),fn=norm(cross(e1,e2));tri.push({p:p[0],e1,e2,fn,min:[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),max:[0,1,2].map(k=>Math.max(...p.map(v=>v[k]))),center:[0,1,2].map(k=>(p[0][k]+p[1][k]+p[2][k])/3)})}
 function build(ids){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const i of ids)for(let k=0;k<3;k++){min[k]=Math.min(min[k],tri[i].min[k]);max[k]=Math.max(max[k],tri[i].max[k])}if(ids.length<=8)return {min,max,ids};const size=sub(max,min),axis=size.indexOf(Math.max(...size));ids.sort((a,b)=>tri[a].center[axis]-tri[b].center[axis]);const m=ids.length>>1;return {min,max,left:build(ids.slice(0,m)),right:build(ids.slice(m))}}
 const tree=build(tri.map((_,i)=>i));
 function boxHit(node,o,d,far){let lo=0,hi=far;for(let k=0;k<3;k++){if(Math.abs(d[k])<1e-9){if(o[k]<node.min[k]-eps||o[k]>node.max[k]+eps)return false;continue}let a=(node.min[k]-o[k]-eps)/d[k],b=(node.max[k]-o[k]+eps)/d[k];if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return false}return true}
 function hit(t,o,d,far){const p=cross(d,t.e2),det=dot(t.e1,p);if(Math.abs(det)<1e-14)return far;const inv=1/det,s=sub(o,t.p),u=dot(s,p)*inv;if(u<0||u>1)return far;const q=cross(s,t.e1),v=dot(d,q)*inv;if(v<0||u+v>1)return far;const dist=dot(t.e2,q)*inv;return dist>eps&&dist<far?dist:far}
 function trace(node,o,d,far){if(!boxHit(node,o,d,far))return far;if(node.ids){for(const i of node.ids)far=hit(tri[i],o,d,far);return far}far=trace(node.left,o,d,far);return trace(node.right,o,d,far)}
 for(let i=0;i<n*3;i++){const vi=id(i),p=read(position,vi),N=normal?norm(read(normal,vi)):tri[Math.floor(i/3)].fn,key=[...p.map(x=>Math.round(x/eps)),...N.map(x=>Math.round(x*128))].join(',');let result=samples.get(key);if(!result){if(samples.size>=AO_SAMPLE_LIMIT)return null;const T=norm(cross(Math.abs(N[1])>.9?[1,0,0]:[0,1,0],N)),B=cross(N,T),o=add(p,mul(N,eps*4));result=[0,0,0,0];for(let ray=0;ray<8;ray++){const z=Math.sqrt(1-(ray+.5)/8),r=Math.sqrt(1-z*z),phi=ray*2.399963229728653,d=norm(add(mul(N,z),add(mul(T,r*Math.cos(phi)),mul(B,r*Math.sin(phi))))),dist=trace(tree,o,d,extent*.5)/extent;for(let j=0;j<4;j++){const q=Math.max(0,Math.min(1,dist/radii[j]));result[j]+=(1-q*q*(3-2*q))/8}}samples.set(key,result)}out.set(result,i*4)}
 return out;
}
