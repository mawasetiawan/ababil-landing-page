// Geometry analysis: welded topological edges, signed dihedral angles, per-triangle distance.
// Works with indexed and non-indexed meshes; seam welding does not modify source vertex positions.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a);
export const SMART_TRIANGLE_LIMIT=80000;
export function analyzeSmartGeometry(position,index=null,limit=SMART_TRIANGLE_LIMIT){
 const count=position.count??position.length/3,ic=index?.count??index?.length??count,n=Math.floor(ic/3);if(!n||n>limit)return null;
 const get=i=>position.getX?[position.getX(i),position.getY(i),position.getZ(i)]:[position[i*3],position[i*3+1],position[i*3+2]],idx=i=>index?index.getX?index.getX(i):index[i]:i;
 let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<count;i++){const p=get(i);for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k])}}const extent=Math.max(...sub(max,min),1e-6),epsilon=extent*1e-5;
 const keys=Array.from({length:count},(_,i)=>get(i).map(x=>Math.round(x/epsilon)).join(','));
 const faces=[],edges=new Map(),distance=new Float32Array(n*9),convex=new Float32Array(n*9),concave=new Float32Array(n*9);
 for(let f=0;f<n;f++){const ids=[idx(f*3),idx(f*3+1),idx(f*3+2)],p=ids.map(get),normal=cross(sub(p[1],p[0]),sub(p[2],p[0])),area=len(normal),unit=area>1e-15?normal.map(v=>v/area):[0,0,0];faces.push({p,unit,area,ids});for(let k=0;k<3;k++){const j=(k+1)%3,l=(k+2)%3,edgeLen=len(sub(p[j],p[l]));distance[(f*3+k)*3+k]=edgeLen>1e-12?area/edgeLen/extent:0;const key=[keys[ids[j]],keys[ids[l]]].sort().join('|');let list=edges.get(key);if(!list){list=[];edges.set(key,list)}list.push({f,k})}}
 for(const list of edges.values()){if(list.length!==2)continue;const [a,b]=list,A=faces[a.f],B=faces[b.f];if(A.area<1e-15||B.area<1e-15)continue;const angle=Math.acos(Math.max(-1,Math.min(1,dot(A.unit,B.unit))))/Math.PI;if(angle<.002)continue;const s1=dot(A.unit,sub(B.p[b.k],A.p[(a.k+1)%3])),s2=dot(B.unit,sub(A.p[a.k],B.p[(b.k+1)%3])),sign=s1+s2;if(Math.abs(sign)<extent*1e-7)continue;const dest=sign<0?convex:concave;for(const row of [a,b])for(let k=0;k<3;k++)dest[(row.f*3+k)*3+row.k]=angle}
 return {distance,convex,concave,triangles:n,extent};
}
