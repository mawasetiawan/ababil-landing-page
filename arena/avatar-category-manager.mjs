// Admin-only catalog manager, independent from the player's avatar draft.
import {categoryTargets} from './avatar-category-policy.mjs?v=0.3.75';
import {avatarCategoryInventory,avatarCategoryTokenReady,refreshAvatarCategoryInventory,moveAvatarCategories} from './asset-library.mjs?v=0.3.55';
import {SLOT_ROWS} from './asset-slot-catalog.mjs?v=0.3.55';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(text,run)=>{const n=el('button','rb3-avatar-anim',text);n.type='button';n.onclick=run;return n};
const option=(value,label)=>{const n=el('option','',label);n.value=value;return n};
export function mountAvatarCategoryManager(root,{isAdmin,canWrite,onOpen,onSaved,getCategory}){
 const details=el('details','rb3-avatar-admin'),summary=el('summary','rb3-avatar-admin-title','Admin · Manage Categories'),body=el('div','rb3-avatar-admin-body'),status=el('p','rb3-status'),controls=el('div','rb3-avatar-admin-controls'),list=el('div','rb3-avatar-admin-list'),actions=el('div','rb3-avatar-admin-controls'),tokenBox=el('details','rb3-avatar-admin-token'),tokenState=el('summary'),token=el('input','rb3-avatar-select'),source=el('select','rb3-avatar-select'),target=el('select','rb3-avatar-select'),search=el('input','rb3-avatar-select'),count=el('span','rb3-avatar-admin-count');
 token.type='password';token.autocomplete='off';token.placeholder='GitHub Contents read/write token';token.setAttribute('aria-label','GitHub token');token.spellcheck=false;tokenBox.append(tokenState,token,el('small','','Token stays in this browser tab, never in Firebase.'));search.type='search';search.placeholder='Search modular assets';search.setAttribute('aria-label','Search modular assets');source.setAttribute('aria-label','Source category');target.setAttribute('aria-label','Move to category');status.setAttribute('aria-live','polite');list.setAttribute('aria-label','Select modular assets to move');
 let rows=[],selected=new Set(),pending=false;
 const allowed=()=>details.open&&isAdmin()&&canWrite()&&root.isConnected;
 const labels=()=>Object.fromEntries(SLOT_ROWS.map(r=>[r.id,r.label]));
 const filtered=()=>rows.filter(a=>(!source.value||a.slot===source.value)&&(!search.value||[a.name,a.slot,a.path].join(' ').toLowerCase().includes(search.value.toLowerCase().trim())));
 const field=(label,node)=>{const n=el('label','rb3-avatar-admin-field',label);n.append(node);return n};
 const selectAll=button('Select visible',()=>{for(const a of filtered().filter(a=>a.movable)){if(selected.size>=50)break;selected.add(a.path)}render()});
 const clear=button('Clear selection',()=>{selected.clear();render()});
 const refresh=button('Refresh catalog',async()=>{if(!allowed()||pending)return;pending=true;render();try{await refreshAvatarCategoryInventory(allowed);reload();await onSaved(getCategory());status.textContent='Catalog refreshed.'}catch(e){status.textContent=e.message}finally{pending=false;render()}});
 const move=button('Move selected',async()=>{
  if(!allowed()||pending)return;
  const chosen=rows.filter(a=>selected.has(a.path)&&a.movable&&a.slot!==target.value),dest=target.value;
  if(!chosen.length||!dest)return;
  if(!avatarCategoryTokenReady()&&!token.value.trim()){tokenBox.open=true;token.focus();status.textContent='Connect a GitHub write token first.';return}
  if(!confirm('Move '+chosen.length+' asset(s) to '+(labels()[dest]||dest)+'? The GitHub catalog changes for all players. GLB paths and IDs stay unchanged. Existing equipment may conflict with a single-item target slot.'))return;
  pending=true;const supplied=token.value.trim();token.value='';render();status.textContent='Updating GitHub catalog…';
  try{const result=await moveAvatarCategories(chosen.map(a=>({id:a.id,path:a.path,from:a.slot,version:a.version})),dest,{tokenInput:supplied,canWrite:allowed});selected.clear();source.value=dest;search.value='';reload();status.textContent=result.warning||('Moved '+result.count+' asset(s) · GitHub '+result.commit.slice(0,8));if(!result.warning){try{await onSaved(dest)}catch(e){status.textContent+=' · Studio refresh: '+e.message}}else status.textContent+=' · Refresh catalog before continuing.'}
  catch(e){status.textContent=e.message}finally{pending=false;render()}
 });
 function reload(){
  rows=avatarCategoryInventory();const oldSource=source.value,oldTarget=target.value,l=labels(),available=categoryTargets(SLOT_ROWS);
  source.replaceChildren(option('','All categories'));for(const row of SLOT_ROWS.filter(r=>r.context.startsWith('avatar.')&&r.id!=='accessory'))source.append(option(row.id,row.label+' ('+rows.filter(a=>a.slot===row.id).length+')'));
  source.value=[...source.options].some(o=>o.value===oldSource)?oldSource:'';
  target.replaceChildren(option('','Choose destination'));for(const row of available)target.append(option(row.id,l[row.id]||row.id));
  target.value=available.some(r=>r.id===oldTarget)?oldTarget:'';
  const valid=new Set(rows.filter(a=>a.movable).map(a=>a.path));selected=new Set([...selected].filter(p=>valid.has(p)));
  tokenState.textContent=avatarCategoryTokenReady()?'GitHub access · token saved (change optional)':'GitHub access · connect token';
  render();
 }
 function render(){
  const l=labels(),visible=filtered(),enabled=allowed()&&!pending;
  list.replaceChildren();for(const a of visible){const row=el('label','rb3-avatar-admin-row'),check=el('input'),name=el('span','rb3-avatar-admin-name',a.name),category=el('small','',l[a.slot]||a.slot);check.type='checkbox';check.checked=selected.has(a.path);check.disabled=!enabled||!a.movable;check.setAttribute('aria-label','Select '+a.name);check.onchange=()=>{if(check.checked&&selected.size<50)selected.add(a.path);else selected.delete(a.path);render()};name.title=a.path;row.append(check,name,category);if(!a.movable)row.append(el('small','rb3-avatar-admin-protected','Protected / unavailable'));list.append(row)}
  if(!visible.length)list.append(el('p','rb3-status','No assets in this filter.'));
  count.textContent=selected.size+' selected · '+visible.length+' shown';
  for(const c of [search,source,target,selectAll,clear,refresh,token])c.disabled=!enabled;
  const n=rows.filter(a=>selected.has(a.path)&&a.movable&&a.slot!==target.value).length;
  move.disabled=!enabled||!target.value||!n;move.textContent=n?'Move '+n+' asset(s)':'Move selected';
 }
 source.onchange=search.oninput=target.onchange=render;
 controls.append(field('From',source),field('Search',search),field('Move to',target),refresh);actions.append(selectAll,clear,count,move);
 body.append(el('p','rb3-avatar-admin-help','Choose source, select assets, choose destination and commit. Defaults and Face expression packs are protected.'),controls,list,actions,tokenBox,status);
 details.append(summary,body);root.append(details);
 details.addEventListener('toggle',()=>{if(details.open){if(!isAdmin()){details.open=false;return}reload();if(getCategory()&&[...source.options].some(o=>o.value===getCategory()))source.value=getCategory();render();onOpen(true)}else{token.value='';onOpen(false)}});
 const sync=()=>{root.hidden=!isAdmin();if(root.hidden&&details.open){details.open=false;token.value='';onOpen(false)}if(details.open)render()};
 sync();return {sync,reload};
}
