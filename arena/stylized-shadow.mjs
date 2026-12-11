// Single directional multiply shadow: smooth, flat or procedural comic halftone.
import * as THREE from 'three';
export function lightPosition(azimuth,elevation,radius=40){const a=azimuth*Math.PI/180,e=elevation*Math.PI/180;return [Math.sin(a)*Math.cos(e)*radius,Math.sin(e)*radius,Math.cos(a)*Math.cos(e)*radius]}
export function shadowMask(value,hard,threshold){return hard===1||hard===true?(value>=threshold?1:0):value}

// Independent controls, shared by all compatible receiving materials. RGB is linear.
export function shadowAdvancedUniforms(){return {rbShadowContrast:{value:1},rbShadowSoftness:{value:0},rbShadowHatchWidth:{value:.18},rbShadowMix:{value:.5},rbShadowTint:{value:[0,0,0]},rbShadowLayerTypes:{value:[0,1,2]},rbShadowLayerThresholds:{value:[.15,.45,.7]},rbShadowLayerWeights:{value:[.35,.45,.65]},rbShadowScatterStrength:{value:.65},rbShadowScatterWidth:{value:.4},rbShadowScatterPower:{value:1.4},rbShadowScatterColor:{value:[1,.216,.08]}}}
const linearHex=s=>{const hex=/^#[0-9a-f]{6}$/i.test(s||'')?s:'#000000';return [1,3,5].map(i=>{const v=parseInt(hex.slice(i,i+2),16)/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)})};
export function updateShadowAdvanced(u,c){for(const [name,key,base] of [['Contrast','shadowContrast',1],['Softness','shadowSoftness',0],['HatchWidth','shadowHatchWidth',.18],['Mix','shadowMix',.5],['ScatterStrength','shadowScatterStrength',.65],['ScatterWidth','shadowScatterWidth',.4],['ScatterPower','shadowScatterPower',1.4]])u['rbShadow'+name].value=c[key]??base;u.rbShadowTint.value=linearHex(c.shadowTint||'#000000');u.rbShadowScatterColor.value=linearHex(c.shadowScatterColor||'#ff8050');for(const [name,key,base] of [['Types','Type',[0,1,2]],['Thresholds','Threshold',[.15,.45,.7]],['Weights','Weight',[.35,.45,.65]]])u['rbShadowLayer'+name].value=base.map((v,i)=>c['shadowLayer'+(i+1)+key]??v)}
const advancedGLSL=`
uniform float rbShadowContrast, rbShadowSoftness, rbShadowHatchWidth, rbShadowMix;
uniform vec3 rbShadowTint, rbShadowLayerTypes, rbShadowLayerThresholds, rbShadowLayerWeights;
uniform float rbShadowScatterStrength, rbShadowScatterWidth, rbShadowScatterPower;
uniform vec3 rbShadowScatterColor;
float rbShadowFlat(float d){
 float edge=1.0-rbShadowThreshold;
 return rbShadowSoftness<0.0001?step(edge,d):smoothstep(edge-rbShadowSoftness*0.5,edge+rbShadowSoftness*0.5,d);
}
float rbShadowPattern(float mode,float d){
 d=clamp(d,0.0,1.0);
 if(mode<0.5)return d;
 if(mode<1.5)return rbShadowFlat(d);
 float a=rbShadowDotAngle;
 mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
 vec2 rbCell=r*(gl_FragCoord.xy/max(1.0,rbShadowPixelRatio))*(rbShadowDotDensity/100.0);
 float aa=max(0.001,0.65*rbShadowDotDensity/(100.0*max(1.0,rbShadowPixelRatio)));
 float gate=smoothstep(0.0,0.04,d)*step(0.0001,d);
 if(mode<2.5){
  float dist=length(fract(rbCell)-0.5),radius=rbShadowDotSize*sqrt(d);
  return (1.0-smoothstep(radius-aa,radius+aa,dist))*gate;
 }
 float width=rbShadowHatchWidth*sqrt(d);
 float x=(1.0-smoothstep(width-aa,width+aa,abs(fract(rbCell.x)-0.5)))*gate;
 if(mode<3.5)return x;
 float y=(1.0-smoothstep(width-aa,width+aa,abs(fract(rbCell.y)-0.5)))*gate;
 return 1.0-(1.0-x)*(1.0-y);
}
float rbShadowLayer(float d,float type,float edge,float weight){
 float soft=max(0.002,rbShadowSoftness);
 float coverage=smoothstep(max(0.0,edge-soft*0.5),min(1.0,edge+soft*0.5),d);
 float shape=type>0.5&&type<1.5?coverage:rbShadowPattern(type,coverage);
 return clamp(shape*weight,0.0,1.0);
}
`;
const advancedApply=`
float rbMask=clamp(getShadowMask(),0.0,1.0);
float rbDark=pow(1.0-rbMask,max(0.001,rbShadowContrast));
float rbMode=rbShadowHard;
float rbShade=rbDark;
vec3 rbTint=rbShadowTint;
if(rbMode<4.5){rbShade=rbShadowPattern(rbMode,rbDark);}
else if(rbMode<5.5){rbShade=mix(rbShadowFlat(rbDark),rbShadowPattern(2.0,rbDark),rbShadowMix);}
else if(rbMode<6.5){rbShade=mix(rbDark,rbShadowPattern(2.0,rbDark),rbShadowMix);}
else if(rbMode<7.5){
 float l1=rbShadowLayer(rbDark,rbShadowLayerTypes.x,rbShadowLayerThresholds.x,rbShadowLayerWeights.x);
 float l2=rbShadowLayer(rbDark,rbShadowLayerTypes.y,rbShadowLayerThresholds.y,rbShadowLayerWeights.y);
 float l3=rbShadowLayer(rbDark,rbShadowLayerTypes.z,rbShadowLayerThresholds.z,rbShadowLayerWeights.z);
 rbShade=1.0-(1.0-l1)*(1.0-l2)*(1.0-l3);
}else{
 // Stylized colored transmission at the shadow penumbra; not physical SSS.
 float edge=1.0-smoothstep(0.0,max(0.001,rbShadowScatterWidth),rbDark);
 float scatter=clamp(pow(edge,rbShadowScatterPower)*rbShadowScatterStrength,0.0,1.0);
 rbTint=mix(rbTint,rbShadowScatterColor,scatter);
 rbShade=rbDark;
}
rbShade*=step(0.0001,rbDark);
outgoingLight*=mix(vec3(1.0),rbTint,clamp(rbShade*rbShadowStrength,0.0,1.0));
#include <opaque_fragment>
`;

export function injectShadow(shader,uniform,hard,threshold,lights=THREE.ShaderChunk.lights_fragment_begin,dots={density:{value:12},size:{value:.4},angle:{value:Math.PI/4},pixelRatio:{value:1}},advanced=shadowAdvancedUniforms()){
 const src=shader.fragmentShader;
 if(!src.includes('#include <shadowmap_pars_fragment>')||!src.includes('#include <opaque_fragment>')||!src.includes('outgoingLight'))return false;
 // Avoid applying the same directional shadow twice: once to direct light, once to final color.
 const directional=/^[ \t]*directLight\.color \*= .*getShadow\( directionalShadowMap\[ i \].*;\s*$/m;
 if(!src.includes('#include <lights_fragment_begin>')||!directional.test(lights))return false;
 shader.uniforms.rbShadowStrength=uniform;shader.uniforms.rbShadowHard=hard;shader.uniforms.rbShadowThreshold=threshold;shader.uniforms.rbShadowDotDensity=dots.density;shader.uniforms.rbShadowDotSize=dots.size;shader.uniforms.rbShadowDotAngle=dots.angle;shader.uniforms.rbShadowPixelRatio=dots.pixelRatio;Object.assign(shader.uniforms,advanced);
 shader.fragmentShader=src.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\nuniform float rbShadowStrength;\nuniform float rbShadowHard;\nuniform float rbShadowThreshold;\nuniform float rbShadowDotDensity;\nuniform float rbShadowDotSize;\nuniform float rbShadowDotAngle;\nuniform float rbShadowPixelRatio;'+advancedGLSL).replace('#include <lights_fragment_begin>',lights.replace(directional,'')).replace('#include <opaque_fragment>',advancedApply);
 return true;
}
export function createWorldShadows(renderer,sun){
 const uniform={value:0},hard={value:1},threshold={value:.5},advanced=shadowAdvancedUniforms(),dots={density:{value:12},size:{value:.4},angle:{value:Math.PI/4},pixelRatio:{value:1}},sources=new WeakMap(),wrapped=new Set(),listeners=new Map();
 function material(source){
  if(!source?.isMeshStandardMaterial||wrapped.has(source))return source;
  let entry=sources.get(source);if(entry)return entry;
  entry=source.clone();
  entry.onBeforeCompile=function(shader,renderer){source.onBeforeCompile?.call(this,shader,renderer);injectShadow(shader,uniform,hard,threshold,THREE.ShaderChunk.lights_fragment_begin,dots,advanced)};
  entry.customProgramCacheKey=()=>source.customProgramCacheKey()+'|rb-world-shadow-v4';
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
  uniform.value=c.shadowStrength;hard.value=c.shadowHard;threshold.value=c.shadowThreshold;dots.density.value=c.shadowDotDensity??12;dots.size.value=c.shadowDotSize??.4;dots.angle.value=(c.shadowDotAngle??45)*Math.PI/180;dots.pixelRatio.value=renderer.getPixelRatio?.()||1;updateShadowAdvanced(advanced,c);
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
