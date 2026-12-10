// Per-avatar, per-modular-part hue rotation of the existing diffuse atlas.
// No texture mutation, additional textures, or changes to source GLB materials.
export function hueValue(value){return typeof value==='number'&&Number.isFinite(value)?Math.max(-180,Math.min(180,Math.round(value))):0}
const roots=new WeakMap();
const shaderCode=`
uniform float rbAvatarHue;
vec3 rbShiftHueSRGB(vec3 c,float amount){
 vec4 k=vec4(0.,-1./3.,2./3.,-1.);
 vec4 p=mix(vec4(c.bg,k.wz),vec4(c.gb,k.xy),step(c.b,c.g));
 vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));
 float d=q.x-min(q.w,q.y);
 float h=abs(q.z+(q.w-q.y)/(6.*d+1e-10));
 float s=d/(q.x+1e-10);
 vec3 rgb=clamp(abs(fract(h+amount+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.);
 return q.x*mix(vec3(1.),rgb,s);
}
vec3 rbHueLinear(vec3 c,float amount){
 if(abs(amount)<0.000001)return c;
 float scale=max(1.,max(c.r,max(c.g,c.b)));
 vec3 x=max(c/scale,vec3(0.));
 vec3 srgb=mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(vec3(.0031308),x));
 vec3 y=rbShiftHueSRGB(srgb,amount);
 return scale*mix(y/12.92,pow(max((y+.055)/1.055,vec3(0.)),vec3(2.4)),step(vec3(.04045),y));
}
`;
function tinted(source,uniform){
 const material=source.clone();
 material.onBeforeCompile=function(shader,renderer){
  source.onBeforeCompile?.call(this,shader,renderer);
  shader.uniforms.rbAvatarHue=uniform;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+shaderCode).replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=rbHueLinear(diffuseColor.rgb,rbAvatarHue);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance=rbHueLinear(totalEmissiveRadiance,rbAvatarHue);');
 };
 material.customProgramCacheKey=()=>source.customProgramCacheKey()+'|roundbox-avatar-hue-v2';
 return material;
}
export function applyAvatarHues(root,parts={}){
 if(!root)return;
 let state=roots.get(root);
 if(!state){
  if(!Object.keys(parts).some(k=>k.endsWith('_hue')&&k!=='face_hue'&&hueValue(parts[k])))return;
  state=new Map();roots.set(root,state);
  root.traverse(mesh=>{const slot=mesh.userData?.rbSlot;if(!mesh.isMesh||!mesh.material||!slot||slot==='face')return;let group=state.get(slot);if(!group){group={uniform:{value:0},rows:[],materials:new Map()};state.set(slot,group)}group.rows.push({mesh,source:mesh.material})});
 }
 for(const [slot,group] of state){
  const degrees=hueValue(parts[slot+'_hue']);group.uniform.value=degrees/360;
  if(!degrees&&!group.materials.size)continue;
  const get=source=>{if(!group.materials.has(source))group.materials.set(source,tinted(source,group.uniform));return group.materials.get(source)};
  for(const row of group.rows)row.mesh.material=Array.isArray(row.source)?row.source.map(get):get(row.source);
 }
}
export function releaseAvatarHues(root){
 const state=root&&roots.get(root);if(!state)return;
 for(const group of state.values()){for(const row of group.rows)row.mesh.material=row.source;for(const material of group.materials.values())material.dispose()}
 roots.delete(root);
}
