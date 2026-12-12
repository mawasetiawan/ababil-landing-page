// Metadata-only moves. File paths, asset IDs and unrelated manifest fields stay unchanged.
export const categoryTargets=rows=>rows.filter(r=>r.context==='avatar.'+r.id&&r.id!=='accessory'&&r.id!=='face');
export function canMoveAvatarEntry(entry,normalize=v=>v){
 const path=normalize(entry?.url||'');
 return !!entry&&typeof entry.id==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(entry.id)&&!entry.id.startsWith('default-')&&entry.required!==true&&entry.slot!=='face'&&!entry.expressionManifest&&/^assets\/(?:library\/model\/avatar\.[a-z][a-z0-9_]*\/|characters\/)[^?#]+\.glb$/i.test(path)&&!path.includes('..')&&!/\/default_character\/|\/avatar\.face\//i.test(path);
}
export const effectiveAvatarSlot=(entry,classify)=>entry.categoryOverride===true?entry.slot:classify(entry);
export function mergeAvatarCatalogSources(defaults,saved,repo,normalize){
 const overrides=repo.filter(e=>e?.categoryOverride===true),ids=new Set(overrides.map(e=>e.id)),paths=new Set(overrides.map(e=>normalize(e.url)));
 return [...defaults,...saved.filter(e=>!e||!ids.has(e.id)&&!paths.has(normalize(e.url))),...overrides,...repo.filter(e=>e?.categoryOverride!==true&&!ids.has(e?.id)&&!paths.has(normalize(e?.url)))];
}
export function planCategoryMove(doc,rows,candidates,requests,target,normalize=v=>v){
 if(!Array.isArray(doc?.entries)||!Array.isArray(requests)||!requests.length||requests.length>50)throw Error('Select 1–50 modular assets.');
 if(!categoryTargets(rows).some(r=>r.id===target))throw Error('Invalid target category.');
 const entries=doc.entries.slice(),seen=new Set();let count=0;
 for(const req of requests){
  const path=normalize(req.path),matches=candidates.filter(e=>normalize(e.url)===path&&e.id===req.id);
  if(seen.has(path)||matches.length!==1)throw Error('Asset identity is ambiguous; refresh and retry.');
  seen.add(path);const e=matches[0];
  if(e.slot!==req.from||!canMoveAvatarEntry(e,normalize))throw Error('Asset category changed or protected: '+e.name);
  if(e.slot===target)continue;
  const related=entries.filter(x=>x&&(x.id===e.id||normalize(x.url)===path));
  if(related.length>1||related.some(x=>x.id!==e.id||normalize(x.url)!==path||!canMoveAvatarEntry(x,normalize)))throw Error('Catalog entry conflict: '+e.name);
  const next={...(related[0]||{id:e.id,name:e.name,url:path}),slot:target,categoryOverride:true};
  if(related.length)entries[entries.indexOf(related[0])]=next;else entries.push(next);
  count++;
 }
 if(!count)throw Error('Selected assets are already in this category.');
 return {catalog:{...doc,entries},count};
}
