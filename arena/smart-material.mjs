import * as THREE from 'three';
import {SMART_NAMES,SMART_BLEND,smartEnabled,smartGeometryEnabled,smartSignature} from './smart-material-policy.mjs?v=0.3.56';
import {analyzeSmartGeometry} from './smart-material-geometry.mjs?v=0.3.56';
import {analyzeSmartAO} from './smart-material-ao.mjs?v=0.3.56';
const prepared=new WeakMap(),states=new WeakMap();
function acquire(source,ao){let variants=prepared.get(source);if(!variants){variants=new Map();prepared.set(source,variants)}let entry=variants.get(ao);if(!entry){const data=analyzeSmartGeometry(source.attributes.position,source.index);if(!data)return null;const g=source.index?source.toNonIndexed():source.clone();const samples=ao?analyzeSmartAO(source.attributes.position,source.index,source.attributes.normal,data.extent):null;g.setAttribute('rbSmDist',new THREE.BufferAttribute(data.distance,3));g.setAttribute('rbSmConv',new THREE.BufferAttribute(data.convex,3));g.setAttribute('rbSmConc',new THREE.BufferAttribute(data.concave,3));if(samples)g.setAttribute('rbSmAO',new THREE.BufferAttribute(samples,4));entry={geometry:g,refs:0,source,ao,hasAO:!!samples};variants.set(ao,entry)}entry.refs++;return entry}
function release(e){if(e&&--e.refs===0){e.geometry.dispose();const variants=prepared.get(e.source);variants?.delete(e.ao);if(!variants?.size)prepared.delete(e.source)}}
const vary=`
varying vec3 rbSmPos;
varying vec3 rbSmLocalN;
varying vec3 rbSmWorldN;
#ifdef RB_SM_GEOM
varying vec3 rbSmD;
varying vec3 rbSmV;
varying vec3 rbSmC;
#endif
#ifdef RB_SM_AO
varying vec4 rbSmOcclusion;
#endif
`;
const frag=`
uniform vec4 rbSmA[6]; // enabled strength, width, threshold, contrast
uniform vec4 rbSmB[6]; // noise, scale, seed, falloff
uniform vec4 rbSmP[6]; // roughness, metallic, emission, blend
uniform vec3 rbSmMix[6]; // color strength, linked raw mask index + 1, combine mode
uniform vec3 rbSmColor[6];
uniform vec4 rbSmDir; // normal direction and world/local
uniform vec4 rbSmExtra; // normal invert, noise invert, position invert, detail
uniform vec3 rbSmAxis;
uniform vec3 rbSmMin;
uniform vec3 rbSmSize;
uniform float rbSmPreview;
float rbSmHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float rbSmNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(rbSmHash(i),rbSmHash(i+vec3(1,0,0)),f.x),mix(rbSmHash(i+vec3(0,1,0)),rbSmHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(rbSmHash(i+vec3(0,0,1)),rbSmHash(i+vec3(1,0,1)),f.x),mix(rbSmHash(i+vec3(0,1,1)),rbSmHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float rbSmEdge(vec3 w,float width,float th){ 
 #ifdef RB_SM_GEOM
 vec3 allowed=smoothstep(vec3(max(0.,th-.025)),vec3(th+.025),w)*step(vec3(.001),w);
 vec3 mask=(1.-smoothstep(vec3(0.),vec3(max(.0001,width)),rbSmD))*allowed;
 return max(mask.x,max(mask.y,mask.z));
 #else
 return 0.;
 #endif
}
vec3 rbSmBlend(vec3 c,vec3 v,float mode){if(mode<.5)return v;if(mode<1.5)return c*v;if(mode<2.5)return min(vec3(1.),c+v);if(mode<3.5)return 1.-(1.-c)*(1.-v);return mix(2.*c*v,1.-2.*(1.-c)*(1.-v),step(vec3(.5),c));}
float rbSmMask(int i,vec3 p){vec4 a=rbSmA[i],b=rbSmB[i];bool linked=false;for(int j=0;j<6;j++){if(rbSmA[j].x>0.&&abs(rbSmMix[j].y-float(i+1))<.1)linked=true;}if(a.x<=0.&&!linked&&abs(rbSmPreview-float(i+1))>.1)return 0.;float m=0.;
 #ifdef RB_SM_GEOM
 if(i==1)m=rbSmEdge(rbSmC,a.y,a.z);else if(i==2)m=rbSmEdge(rbSmV,a.y,a.z);
 if(i==0){
  #ifdef RB_SM_AO
  float radius=a.y;vec4 v=rbSmOcclusion;if(radius<.02)m=v.x*radius/.02;else if(radius<.08)m=mix(v.x,v.y,(radius-.02)/.06);else if(radius<.25)m=mix(v.y,v.z,(radius-.08)/.17);else m=mix(v.z,v.w,(radius-.25)/.25);m=smoothstep(a.z*.99,a.z*.99+.04,m)*m;
  #else
  m=rbSmEdge(rbSmC,a.y,a.z); // bounded fallback when local ray sampling exceeds budget
  #endif
 }
 #endif
 if(i==3){vec3 n=normalize(mix(rbSmLocalN,rbSmWorldN,rbSmDir.w));float d=dot(n,normalize(rbSmDir.xyz))*.5+.5;m=smoothstep(a.z-b.w*.5,a.z+b.w*.5,d);m=mix(m,1.-m,rbSmExtra.x);}
 else if(i==4){vec3 q=p*b.y+vec3(b.z);float n=rbSmNoise(q);if(rbSmExtra.w>.001)n=mix(n,rbSmNoise(q*2.07+17.),rbSmExtra.w*.5);m=smoothstep(a.z-b.w*.5,a.z+b.w*.5,n);m=mix(m,1.-m,rbSmExtra.y);}
 else if(i==5){float d=dot(p,rbSmAxis);m=smoothstep(a.z-b.w*.5,a.z+b.w*.5,d);m=mix(m,1.-m,rbSmExtra.z);}
 if(b.x>0.)m*=mix(1.,rbSmNoise(p*b.y+vec3(b.z)),b.x);
 return clamp((m-.5)*a.w+.5,0.,1.)*step(.00001,m);}
`;
function uniforms(mesh){const g=mesh.geometry;g.computeBoundingBox();const bb=g.boundingBox,min=bb?.min?.clone()||new THREE.Vector3(),size=bb?.getSize(new THREE.Vector3())||new THREE.Vector3(1,1,1);size.set(Math.max(size.x,1e-6),Math.max(size.y,1e-6),Math.max(size.z,1e-6));return {rbSmA:{value:SMART_NAMES.map(()=>new THREE.Vector4())},rbSmB:{value:SMART_NAMES.map(()=>new THREE.Vector4())},rbSmP:{value:SMART_NAMES.map(()=>new THREE.Vector4())},rbSmColor:{value:SMART_NAMES.map(()=>new THREE.Color())},rbSmMix:{value:SMART_NAMES.map(()=>new THREE.Vector3())},rbSmDir:{value:new THREE.Vector4()},rbSmExtra:{value:new THREE.Vector4()},rbSmAxis:{value:new THREE.Vector3()},rbSmMin:{value:min},rbSmSize:{value:size},rbSmPreview:{value:0}}}
function update(u,p,preview){for(const [i,key] of SMART_NAMES.entries()){const a=p[key];u.rbSmA.value[i].set(a.on?a.amount:0,a.width||0,a.threshold,a.contrast);u.rbSmB.value[i].set(a.noise,a.scale,a.seed,a.falloff||.2);u.rbSmP.value[i].set(a.roughness,a.metallic,a.emission,SMART_BLEND.indexOf(a.blend));u.rbSmColor.value[i].set(a.color);u.rbSmMix.value[i].set(a.colorAmount,SMART_NAMES.indexOf(a.maskWith)+1,['multiply','add','subtract','min','max'].indexOf(a.combine))}const n=p.normal,axis=p.position.axis,d=new THREE.Vector3(n.x,n.y,n.z);if(d.lengthSq()<1e-8)d.set(0,1,0);d.normalize();u.rbSmDir.value.set(d.x,d.y,d.z,n.space==='world'?1:0);u.rbSmExtra.value.set(+n.invert,+p.noise.invert,+p.position.invert,p.noise.detail);u.rbSmAxis.value.set(+(axis==='x'),+(axis==='y'),+(axis==='z'));u.rbSmPreview.value=SMART_NAMES.indexOf(preview)+1}
export function injectSmartShader(shader,u,geom,ao=false){Object.assign(shader.uniforms,u);const def=(geom?'#define RB_SM_GEOM\n':'')+(ao?'#define RB_SM_AO\n':'');shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+def+vary+'\n#ifdef RB_SM_GEOM\nattribute vec3 rbSmDist; attribute vec3 rbSmConv; attribute vec3 rbSmConc;\n#endif\n#ifdef RB_SM_AO\nattribute vec4 rbSmAO;\n#endif\n').replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\n rbSmLocalN=normalize(objectNormal); rbSmWorldN=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz);').replace('#include <begin_vertex>','#include <begin_vertex>\n rbSmPos=position;\n#ifdef RB_SM_GEOM\n rbSmD=rbSmDist; rbSmV=rbSmConv; rbSmC=rbSmConc;\n#endif\n#ifdef RB_SM_AO\nrbSmOcclusion=rbSmAO;\n#endif\n');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+def+vary+frag).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
 vec3 rbSmP01=clamp((rbSmPos-rbSmMin)/rbSmSize,0.,1.); float rbSmMasks[6]; float rbSmFinalMasks[6]; vec3 rbSmEmission=vec3(0.);
 for(int rbI=0;rbI<6;rbI++){rbSmMasks[rbI]=rbSmMask(rbI,rbSmP01);}
 for(int rbI=0;rbI<6;rbI++){float rbM=rbSmMasks[rbI],link=rbSmMix[rbI].y,op=rbSmMix[rbI].z;if(link>.5){float other=0.;for(int rbK=0;rbK<6;rbK++)if(abs(link-float(rbK+1))<.1)other=rbSmMasks[rbK];rbM=clamp(op<.5?rbM*other:op<1.5?rbM+other:op<2.5?rbM-other:op<3.5?min(rbM,other):max(rbM,other),0.,1.);}rbSmFinalMasks[rbI]=rbM;float rbW=clamp(rbM*rbSmA[rbI].x,0.,1.); if(rbW>0.){diffuseColor.rgb=mix(diffuseColor.rgb,rbSmBlend(diffuseColor.rgb,rbSmColor[rbI],rbSmP[rbI].w),rbW*rbSmMix[rbI].x);if(rbSmP[rbI].x>=0.)roughnessFactor=mix(roughnessFactor,rbSmP[rbI].x,rbW);if(rbSmP[rbI].y>=0.)metalnessFactor=mix(metalnessFactor,rbSmP[rbI].y,rbW);rbSmEmission+=rbSmColor[rbI]*rbSmP[rbI].z*rbW;}}
 `).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=rbSmEmission;').replace('#include <opaque_fragment>',`if(rbSmPreview>0.5){float rbMaskValue=0.;for(int rbJ=0;rbJ<6;rbJ++)if(abs(rbSmPreview-float(rbJ+1))<.1)rbMaskValue=rbSmFinalMasks[rbJ];outgoingLight=vec3(rbMaskValue);}
 #include <opaque_fragment>`);return shader}
function wrap(source,u,geom,ao){const material=source.clone();material.onBeforeCompile=function(s,r){source.onBeforeCompile?.call(this,s,r);injectSmartShader(s,u,geom,ao)};material.customProgramCacheKey=()=>source.customProgramCacheKey()+'|rb-smart-v1-'+Number(geom)+'-'+Number(ao);return material}
// Root owns its clones. Source materials and geometries are never modified.
export function releaseSmartMaterial(root){const state=root&&states.get(root);if(!state)return;for(const row of state.rows){row.mesh.material=row.source;row.mesh.geometry=row.original;for(const m of row.owned)m.dispose();release(row.prepared)}states.delete(root)}
export function applySmartMaterial(root,profile,preview=''){if(!root)return {supported:0,skipped:0,dense:0};const active=smartEnabled(profile)||SMART_NAMES.includes(preview),linked=SMART_NAMES.filter(k=>profile[k]?.on).map(k=>profile[k].maskWith),need=smartGeometryEnabled(profile)||['ao','cavity','edge'].includes(preview)||linked.some(k=>['ao','cavity','edge'].includes(k)),ao=profile.ao.on||preview==='ao'||linked.includes('ao');let state=states.get(root);
 if(!active){releaseSmartMaterial(root);return {supported:0,skipped:0,dense:0}}const signature=JSON.stringify(profile)+'|'+preview;
 if(state&&state.need===need&&state.ao===ao){if(state.signature!==signature){for(const row of state.rows)update(row.u,profile,preview);state.signature=signature}return state.report}
 releaseSmartMaterial(root);state={need,ao,signature,rows:[],report:{supported:0,skipped:0,dense:0,aoFallback:0}};states.set(root,state);
 root.traverse(mesh=>{if(!mesh.isMesh||!mesh.geometry?.attributes?.position||!mesh.material)return;const source=mesh.material,list=Array.isArray(source)?source:[source];if(!list.some(m=>m?.isMeshStandardMaterial)){state.report.skipped++;return}const original=mesh.geometry,entry=need?acquire(original,ao):null;if(need&&!entry)state.report.dense++;if(ao&&!entry?.hasAO)state.report.aoFallback++;if(entry)mesh.geometry=entry.geometry;const u=uniforms(mesh);update(u,profile,preview);const owned=[],next=list.map(m=>{if(!m?.isMeshStandardMaterial)return m;const clone=wrap(m,u,!!entry,!!entry?.hasAO);owned.push(clone);return clone});mesh.material=Array.isArray(source)?next:next[0];state.rows.push({mesh,source,original,prepared:entry,u,owned});state.report.supported++});return state.report}
