// Own a single unlit material per view; never mutate shared source materials.
export function createSilhouette(material){
 const originals=new Map(),seen=new Set();
 function restore(o,old){o.material=old.material;o.castShadow=old.castShadow;o.receiveShadow=old.receiveShadow;originals.delete(o)}
 function update(root){if(!root&&!originals.size)return;seen.clear();root?.traverse(o=>{if(!o.isMesh||!o.material)return;seen.add(o);if(originals.has(o))return;originals.set(o,{material:o.material,castShadow:o.castShadow,receiveShadow:o.receiveShadow});o.material=Array.isArray(o.material)?o.material.map(()=>material):material;o.castShadow=false;o.receiveShadow=false});for(const [o,old] of originals)if(!seen.has(o))restore(o,old)}
 return {update,dispose(){update(null);material.dispose()}}
}
