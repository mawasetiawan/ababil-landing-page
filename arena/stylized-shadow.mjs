// Single directional multiply shadow: smooth, flat or procedural comic halftone.
import * as THREE from 'three';
export function lightPosition(azimuth,elevation,radius=40){const a=azimuth*Math.PI/180,e=elevation*Math.PI/180;return [Math.sin(a)*Math.cos(e)*radius,Math.sin(e)*radius,Math.cos(a)*Math.cos(e)*radius]}
export function shadowMask(value,hard,threshold){return hard===1||hard===true?(value>=threshold?1:0):value}
export function injectShadow(shader,uniform,hard,threshold,lights=THREE.ShaderChunk.lights_fragment_begin,dots={density:{value:12},size:{value:.4},angle:{value:Math.PI/4},pixelRatio:{value:1}}){
 const src=shader.fragmentShader;
 if(!src.includes('#include <shadowmap_pars_fragment>')||!src.includes('#include <opaque_fragment>')||!src.includes('outgoingLight'))return false;
 // Avoid applying the same directional shadow twice: once to direct light, once to final color.
 const directional=/^[ \t]*directLight\.color \*= .*getShadow\( directionalShadowMap\[ i \].*;\s*$/m;
 if(!src.includes('#include <lights_fragment_begin>')||!directional.test(lights))return false;
 shader.uniforms.rbShadowStrength=uniform;shader.uniforms.rbShadowHard=hard;shader.uniforms.rbShadowThreshold=threshold;shader.uniforms.rbShadowDotDensity=dots.density;shader.uniforms.rbShadowDotSize=dots.size;shader.uniforms.rbShadowDotAngle=dots.angle;shader.uniforms.rbShadowPixelRatio=dots.pixelRatio;
 shader.fragmentShader=src.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\nuniform float rbShadowStrength;\nuniform float rbShadowHard;\nuniform float rbShadowThreshold;\nuniform float rbShadowDotDensity;\nuniform float rbShadowDotSize;\nuniform float rbShadowDotAngle;\nuniform float rbShadowPixelRatio;').replace('#include <lights_fragment_begin>',lights.replace(directional,'')).replace('#include <opaque_fragment>','float rbMask = clamp(getShadowMask(), 0.0, 1.0);\n if(rbShadowHard > 1.5){\n  float rbDark=1.0-rbMask;\n  float rbAngle=rbShadowDotAngle;\n  mat2 rbRot=mat2(cos(rbAngle),sin(rbAngle),-sin(rbAngle),cos(rbAngle));\n  vec2 rbCell=rbRot*(gl_FragCoord.xy/max(1.0,rbShadowPixelRatio))*(rbShadowDotDensity/100.0);\n  float rbDist=length(fract(rbCell)-0.5);\n  float rbRadius=rbShadowDotSize*sqrt(rbDark);\n  float rbAA=max(0.001,0.65*rbShadowDotDensity/(100.0*max(1.0,rbShadowPixelRatio)));\n  float rbDot=(1.0-smoothstep(rbRadius-rbAA,rbRadius+rbAA,rbDist))*smoothstep(0.0,0.04,rbDark);\n  rbMask=1.0-rbDot*step(0.0001,rbDark);\n }else if(rbShadowHard > 0.5){rbMask=step(rbShadowThreshold,rbMask);}\n outgoingLight *= mix(1.0, rbMask, rbShadowStrength);\n#include <opaque_fragment>');
 return true;
}
export function createWorldShadows(renderer,sun){
 const uniform={value:0},hard={value:1},threshold={value:.5},dots={density:{value:12},size:{value:.4},angle:{value:Math.PI/4},pixelRatio:{value:1}},sources=new WeakMap(),wrapped=new Set(),listeners=new Map();
 function material(source){
  if(!source?.isMeshStandardMaterial||wrapped.has(source))return source;
  let entry=sources.get(source);if(entry)return entry;
  entry=source.clone();
  entry.onBeforeCompile=function(shader,renderer){source.onBeforeCompile?.call(this,shader,renderer);injectShadow(shader,uniform,hard,threshold,THREE.ShaderChunk.lights_fragment_begin,dots)};
  entry.customProgramCacheKey=()=>source.customProgramCacheKey()+'|rb-world-shadow-v3';
  sources.set(source,entry);wrapped.add(entry);const release=()=>{source.removeEventListener('dispose',release);listeners.delete(source);if(wrapped.delete(entry))entry.dispose();sources.delete(source)};source.addEventListener('dispose',release);listeners.set(source,release);return entry;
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
  uniform.value=c.shadowStrength;hard.value=c.shadowHard;threshold.value=c.shadowThreshold;dots.density.value=c.shadowDotDensity??12;dots.size.value=c.shadowDotSize??.4;dots.angle.value=(c.shadowDotAngle??45)*Math.PI/180;dots.pixelRatio.value=renderer.getPixelRatio?.()||1;
  const enabled=c.shadowStrength>0;renderer.shadowMap.enabled=enabled;sun.castShadow=enabled;
  sun.position.set(...lightPosition(c.lightAzimuth,c.lightElevation));sun.intensity=c.lightIntensity;
  const extent=c.shadowExtent,cam=sun.shadow.camera;Object.assign(cam,{left:-extent,right:extent,top:extent,bottom:-extent,near:.5,far:100});cam.updateProjectionMatrix();
  // WebGL r180 does not reallocate an existing shadow target just from mapSize changes.
  const max=renderer.capabilities.maxTextureSize,size=Math.min(max,[1024,2048,4096][c.shadowResolution]||2048);
  if(sun.shadow.mapSize.x!==size||sun.shadow.mapSize.y!==size){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size)}
  sun.shadow.bias=c.shadowBias;sun.shadow.normalBias=c.shadowNormalBias;sun.shadow.needsUpdate=true;
 }
 function dispose(){for(const [source,fn] of listeners)source.removeEventListener('dispose',fn);listeners.clear();for(const m of wrapped)m.dispose();wrapped.clear();sun.shadow.dispose()}
 return {prepare,update,dispose};
}
