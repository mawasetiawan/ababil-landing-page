// Render-only world shadow multiplier. One directional shadow map, no postprocessing pass.
export function lightPosition(azimuth,elevation,radius=40){const a=azimuth*Math.PI/180,e=elevation*Math.PI/180;return [Math.sin(a)*Math.cos(e)*radius,Math.sin(e)*radius,Math.cos(a)*Math.cos(e)*radius]}
export function injectShadow(shader,uniform){
 const src=shader.fragmentShader;
 if(!src.includes('#include <shadowmap_pars_fragment>')||!src.includes('#include <opaque_fragment>')||!src.includes('outgoingLight'))return false;
 shader.uniforms.rbShadowStrength=uniform;
 shader.fragmentShader=src.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\nuniform float rbShadowStrength;').replace('#include <opaque_fragment>','outgoingLight *= mix(1.0, getShadowMask(), rbShadowStrength);\n#include <opaque_fragment>');
 return true;
}
export function createWorldShadows(renderer,sun){
 const uniform={value:0},sources=new WeakMap(),wrapped=new Set();
 function material(source){
  if(!source?.isMeshStandardMaterial||wrapped.has(source))return source;
  let entry=sources.get(source);if(entry)return entry;
  entry=source.clone();
  entry.onBeforeCompile=function(shader,renderer){source.onBeforeCompile?.call(this,shader,renderer);injectShadow(shader,uniform)};
  entry.customProgramCacheKey=()=>source.customProgramCacheKey()+'|rb-world-shadow-v1';
  sources.set(source,entry);wrapped.add(entry);return entry;
 }
 function prepare(root,{cast=true,receive=true}={}){
  root?.traverse(o=>{if(!o.isMesh||o.userData?.rbSlot==='face')return;
   const list=Array.isArray(o.material)?o.material:[o.material];
   if(!list.some(m=>m?.isMeshStandardMaterial))return;
   o.castShadow=cast;o.receiveShadow=receive;
   if(receive){const next=list.map(material);o.material=Array.isArray(o.material)?next:next[0]}
  });
 }
 function update(c){
  uniform.value=c.shadowStrength;const enabled=c.shadowStrength>0;
  renderer.shadowMap.enabled=enabled;sun.castShadow=enabled;
  sun.position.set(...lightPosition(c.lightAzimuth,c.lightElevation));sun.intensity=c.lightIntensity;
  const extent=c.shadowExtent,cam=sun.shadow.camera;Object.assign(cam,{left:-extent,right:extent,top:extent,bottom:-extent,near:.5,far:100});cam.updateProjectionMatrix();
  sun.shadow.bias=-.0003;sun.shadow.normalBias=c.shadowNormalBias;sun.shadow.needsUpdate=true;
 }
 function dispose(){for(const m of wrapped)m.dispose();wrapped.clear()}
 return {prepare,update,dispose};
}
