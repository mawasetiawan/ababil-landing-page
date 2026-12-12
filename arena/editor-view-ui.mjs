import {VIEW_CATEGORIES,VIEW_HELPERS,normalizeViewPrefs,placeToolPopup} from './editor-view-policy.mjs?v=0.3.77';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const icons={object:'<path d="M2 8s2-4.5 6-4.5S14 8 14 8s-2 4.5-6 4.5S2 8 2 8Z"/><circle cx="8" cy="8" r="1.8"/>',label:'<path d="M2.5 3.5h6l5 5-5 5-6-6Z"/><circle cx="5.5" cy="6.4" r=".7"/>'};
function icon(kind,on){return '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">'+icons[kind]+(on?'':'<path d="M2 2l12 12"/>')+'</svg>'}
export function createViewMenu(prefs,onChange){
 const menu=el('details','rb3-editor-toolgroup rb3-editor-view-menu'),summary=el('summary','','View Management'),body=el('div','rb3-editor-view-fields');menu.append(summary,body);
 const controls=[];function toggle(label,kind,get,set){const b=el('button','rb3-view-toggle');b.type='button';const paint=()=>{const on=get();b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',(on?'Hide ':'Show ')+label);b.title=(on?'Hide ':'Show ')+label;b.innerHTML=icon(kind,on)};b.onclick=()=>{set(!get());sync();onChange()};controls.push(paint);paint();return b}
 function row(label,children){const r=el('div','rb3-view-row');r.append(el('span','',label),...children);body.append(r)}
 const header=el('div','rb3-view-row rb3-view-column-head');header.append(el('span','','Categories'),el('span','','Object'),el('span','','Label'));body.append(header);
 row('All categories',[toggle('all objects','object',()=>prefs.objects,v=>prefs.objects=v),toggle('all labels','label',()=>prefs.labels,v=>prefs.labels=v)]);
 for(const [id,label] of VIEW_CATEGORIES)row(label,[toggle(label+' objects','object',()=>prefs.categories[id].object,v=>prefs.categories[id].object=v),toggle(label+' labels','label',()=>prefs.categories[id].label,v=>prefs.categories[id].label=v)]);
 body.append(el('h4','','Viewport helpers'));
 for(const [id,label] of VIEW_HELPERS){const r=el('label','rb3-view-helper'),n=el('input');n.type='checkbox';n.checked=prefs.helpers[id];n.onchange=()=>{prefs.helpers[id]=n.checked;onChange()};controls.push(()=>n.checked=prefs.helpers[id]);r.append(el('span','',label),n);body.append(r)}
 const reset=el('button','rb3-button rb3-view-reset','Reset view filters');reset.type='button';reset.onclick=()=>{Object.assign(prefs,normalizeViewPrefs());sync();onChange()};body.append(reset);
 function sync(){for(const f of controls)f()}return {menu,body,sync};
}
// Native details retain stable collapsed footprint; their contents live in local
// popup regions on the toolbar, not in a shared flex row or rail.
export function mountToolPopups(toolbar,entries,obstacles,{signal}={}){
 let pending=0,disposed=false;const options=signal?{signal}:undefined;
 const items=entries.map(({menu,side,width},index)=>{const summary=menu.querySelector('summary'),panel=el('div','rb3-editor-local-popup');panel.id='rb3-editor-popup-'+index;summary.setAttribute('aria-controls',panel.id);summary.setAttribute('aria-expanded','false');panel.hidden=true;panel.setAttribute('role','group');panel.setAttribute('aria-label',summary.textContent);for(const child of [...menu.children])if(child!==summary)panel.append(child);toolbar.append(panel);return {menu,summary,panel,side,width}});
 function rect(node,base){const r=node.getBoundingClientRect();return {x:r.left-base.left,y:r.top-base.top,w:r.width,h:r.height}}
 function arrange(){pending=0;if(disposed||!toolbar.isConnected)return;const base=toolbar.getBoundingClientRect();if(base.width<1||base.height<1)return;const bounds={width:base.width,height:base.height};for(const item of items){const {menu,panel,summary,side,width}=item;panel.hidden=!menu.open;if(!menu.open)continue;panel.style.width=Math.min(width,base.width)+'px';panel.style.maxHeight=base.height+'px';const anchor=rect(summary,base),blocks=obstacles.filter(n=>n!==menu&&!n.hidden&&n.getClientRects().length).map(n=>rect(n,base));const natural=Math.min(panel.scrollHeight+2,base.height),p=placeToolPopup(bounds,anchor,blocks,width,natural,side);panel.style.left=p.x+'px';panel.style.top=p.y+'px';panel.style.maxHeight=p.h+'px'}}
 function schedule(){if(!disposed&&!pending)pending=requestAnimationFrame(arrange)}
 for(const item of items)item.menu.addEventListener('toggle',()=>{if(item.menu.open)for(const other of items)if(other!==item)other.menu.open=false;for(const other of items){other.panel.hidden=!other.menu.open;other.summary.setAttribute('aria-expanded',String(other.menu.open))}schedule()},options);
 document.addEventListener('pointerdown',e=>{for(const {menu,panel} of items)if(menu.open&&!menu.contains(e.target)&&!panel.contains(e.target))menu.open=false},options);
 document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const item=items.find(({menu})=>menu.open);if(item){item.menu.open=false;item.summary.focus();e.stopPropagation()}},options);
 toolbar.addEventListener('scroll',schedule,{...options,capture:true});const resize=new ResizeObserver(schedule);resize.observe(toolbar);for(const n of obstacles)resize.observe(n);schedule();
 return {schedule,dispose(){disposed=true;if(pending)cancelAnimationFrame(pending);resize.disconnect();for(const {panel} of items)panel.remove()}};
}
