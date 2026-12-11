// Independent per-equipped asset HSL; shared GLB source materials never mutated.
export const hueValue=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(-180,Math.min(180,Math.round(v))):0;
export const colorValue=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(-100,Math.min(100,Math.round(v))):0;
const roots=new WeakMap();
const shaderCode=`
uniform float rbAvatarHue;
uniform float rbAvatarSat;
uniform float rbAvatarLight;
float rbAdjust(float v,float a){return clamp(a>=0.?v+(1.-v)*a:v*(1.+a),0.,1.);}
vec3 rbHsl(vec3 c,float dh,float ds,float dl){
 float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),d=mx-mn,l=(mx+mn)*.5;
 float h=0.,s=0.;if(d>1e-7){s=d/max(1e-7,1.-abs(2.*l-1.));if(mx==c.r)h=(c.g-c.b)/d;else if(mx==c.g)h=(c.b-c.r)/d+2.;else h=(c.r-c.g)/d+4.;h/=6.;}
 h=fract(h+dh);s=rbAdjust(s,ds);l=rbAdjust(l,dl);
 vec3 rgb=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.);
 return l+(rgb-.5)*(1.-abs(2.*l-1.))*s;
}
vec3 rbHslLinear(vec3 c){
 if(abs(rbAvatarHue)+abs(rbAvatarSat)+abs(rbAvatarLight)<1e-7)return c;
 float scale=max(1.,max(c.r,max(c.g,c.b)));vec3 x=max(c/scale,vec3(0.));
 vec3 srgb=mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(vec3(.0031308),x));
 vec3 y=clamp(rbHsl(srgb,rbAvatarHue,rbAvatarSat,rbAvatarLight),0.,1.);
 return scale*mix(y/12.92,pow(max((y+.055)/1.055,vec3(0.)),vec3(2.4)),step(vec3(.04045),y));
}
`;
function tinted(source,u){const material=source.clone();material.onBeforeCompile=function(shader,renderer){source.onBeforeCompile?.call(this,shader,renderer);shader.uniforms.rbAvatarHue=u.h;shader.uniforms.rbAvatarSat=u.s;shader.uniforms.rbAvatarLight=u.l;shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+shaderCode).replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=rbHslLinear(diffuseColor.rgb);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance=rbHslLinear(totalEmissiveRadiance);')};material.customProgramCacheKey=()=>source.customProgramCacheKey()+'|roundbox-avatar-hsl-v1';return material}
export function applyAvatarHues(root,parts={}){if(!root)return;let state=roots.get(root);if(!state){state=new Map();roots.set(root,state);root.traverse(mesh=>{const slot=mesh.userData?.rbSlot,key=mesh.userData?.rbEquipmentKey||slot;if(!mesh.isMesh||!mesh.material||!key||slot==='face')return;let g=state.get(key);if(!g){g={u:{h:{value:0},s:{value:0},l:{value:0}},rows:[],materials:new Map()};state.set(key,g)}g.rows.push({mesh,source:mesh.material})})}for(const [key,g] of state){const h=hueValue(parts[key+'_hue']),s=colorValue(parts[key+'_sat']),l=colorValue(parts[key+'_light']);g.u.h.value=h/360;g.u.s.value=s/100;g.u.l.value=l/100;if(!h&&!s&&!l&&!g.materials.size)continue;const get=source=>{if(!g.materials.has(source))g.materials.set(source,tinted(source,g.u));return g.materials.get(source)};for(const row of g.rows)row.mesh.material=Array.isArray(row.source)?row.source.map(get):get(row.source)}}
export function releaseAvatarHues(root){const state=root&&roots.get(root);if(!state)return;for(const g of state.values()){for(const row of g.rows)row.mesh.material=row.source;for(const material of g.materials.values())material.dispose()}roots.delete(root)}
