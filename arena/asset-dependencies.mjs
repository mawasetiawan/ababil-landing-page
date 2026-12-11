export function cleanDependencies(input,missing,opts={}){
 const value=JSON.parse(JSON.stringify(input)),changes=[],bad=v=>typeof v==='string'&&!!v&&missing(v),mark=p=>changes.push(p);
 function clear(o,k,p){if(o&&bad(o[k])){o[k]='';mark(p);return true}return false}
 function parse(raw,p,fn){if(typeof raw!=='string'||!raw)return raw;let x;try{x=JSON.parse(raw)}catch{throw Error('Invalid dependency data: '+p)}const before=JSON.stringify(x);fn(x);return before===JSON.stringify(x)?raw:JSON.stringify(x)}
 function layout(o,p){if(!o)return;if(Array.isArray(o.images)){const n=o.images.length;o.images=o.images.filter(v=>!bad(v));if(n!==o.images.length)mark(p+'.images')}for(const a of o.layers||[])if(bad(a.image)){delete a.image;mark(p+'.layer.'+a.id)}}
 function rules(o,p){const ids=new Set(opts.removedIds||[]),valid=opts.availableIds?new Set(opts.availableIds):null;
  if(clear(o,'modelUrl',p+'.modelUrl'))for(const k of Object.keys(o))if(/Clip$/.test(k)&&k!=='interactClip')o[k]='';
  if(clear(o,'masterMaterialAsset',p+'.masterMaterialAsset'))o.masterMaterialSlot='';
  for(const k of ['lightAsset','heavyAsset','interactAsset'])clear(o,k,p+'.'+k);
  if(typeof o.avatarCatalog==='string')o.avatarCatalog=parse(o.avatarCatalog,p+'.avatarCatalog',a=>{if(!Array.isArray(a))throw Error('Invalid avatar catalog');for(let i=a.length-1;i>=0;i--){const e=a[i];if(bad(e?.url)||(opts.invalidFace&&e?.slot==='face'&&opts.invalidFace(e.url))){ids.add(e.id);mark(p+'.avatar.'+e.id);a.splice(i,1)}else if(e?.id)valid?.add(e.id)}});
  if(typeof o.assetBindings==='string')o.assetBindings=parse(o.assetBindings,p+'.assetBindings',a=>{for(const k of Object.keys(a))if(bad(a[k])){delete a[k];mark(p+'.binding.'+k)}});
  if(typeof o.worldLayout==='string')o.worldLayout=parse(o.worldLayout,p+'.worldLayout',w=>{for(const a of w.definitions||[])clear(a,'visual',p+'.definition.'+a.id);for(const a of w.actors||[]){if(clear(a,'visual',p+'.actor.'+a.id)&&a.type==='scene')a.collision='off';clear(a.itemOverrides,'visual',p+'.override.'+a.id);clear(a.road,'texture',p+'.roadTexture.'+a.id);const parts=a.ai?.parts;if(parts)for(const [k,v] of Object.entries(parts)){if(/_side$|_hue$|_sat$|_light$/.test(k))continue;if(ids.has(v)||valid&&typeof v==='string'&&!valid.has(v)){delete parts[k];for(const s of ['_side','_hue','_sat','_light'])delete parts[k+s];mark(p+'.AI.'+a.id+'.'+k)}}}clear(w.areaConfig,'randomModel',p+'.area.randomModel');for(const [id,s] of Object.entries(w.areaConfig?.overrides||{})){clear(s,'texture',p+'.area.'+id+'.texture');clear(s,'model',p+'.area.'+id+'.model')}const assets=w.smartMaterials?.assets;if(assets)for(const k of Object.keys(assets))if(bad(k)){delete assets[k];mark(p+'.smartMaterial.'+k)}});
  for(const k of ['uiLayoutMain','uiLayoutHUD','uiLoadingScreen'])if(typeof o[k]==='string')o[k]=parse(o[k],p+'.'+k,a=>layout(a,p+'.'+k));
 }
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid dependency document');
 if(value.rules){rules(value.rules,'map.rules');clear(value,'thumbnail','map.thumbnail');layout(value.loading,'map.loading');if(typeof value.hud==='string')value.hud=parse(value.hud,'map.hud',a=>layout(a,'map.hud'))}
 else if(value.schema==='roundbox.ui-layout/1'||value.schema==='roundbox.loading-screen/1')layout(value,'layout');else rules(value,'settings');return {value,changes};
}
