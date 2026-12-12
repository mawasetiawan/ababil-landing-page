// Run notification module with deterministic mock DOM and clock; no browser required.
export function testNotificationSessions(source){
 let now=0,nextTimer=0,timers=new Map(),observer=null;
 class Node{
  constructor(tag,id=''){this.tagName=tag.toUpperCase();this.id=id;this.dataset={};this.children=[];this.parentNode=null;this.hidden=false;this.open=false;this.popped=false;this.className='';this.listeners={}}
  get isConnected(){return this===body||!!this.parentNode?.isConnected}
  append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parentNode=this}}
  replaceChildren(...nodes){for(const n of this.children.slice())n.remove();this.append(...nodes)}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null}}
  contains(n){return this===n||this.children.some(c=>c.contains(n))}
  closest(s){if(s==='[hidden]'){for(let n=this;n;n=n.parentNode)if(n.hidden)return n}return null}
  matches(s){if(s===':modal')return this.open;if(s===':popover-open')return this.popped;return s.includes('dialog.')&&this.tagName==='DIALOG'&&s.includes('dialog.'+this.className)}
  setAttribute(){} addEventListener(k,f){this.listeners[k]=f} emit(k,pointerType='mouse'){this.listeners[k]?.({pointerType})} showPopover(){this.popped=true} hidePopover(){this.popped=false}
 }
 const body=new Node('body'),game=new Node('div','rb3'),panel=new Node('div','rb3-panel');body.append(game);game.append(panel);game.hidden=true;panel.hidden=true;panel.dataset.type='dev';
 const all=(n=body)=>[n,...n.children.flatMap(c=>all(c))];
 const doc={body,createElement:t=>new Node(t),getElementById:id=>all().find(n=>n.id===id)||null,querySelectorAll:()=>all().filter(n=>n.tagName==='DIALOG'&&n.open),addEventListener(){},removeEventListener(){}};
 class Observer{constructor(f){this.f=f}observe(){observer=this.f}disconnect(){observer=null}}
 const advance=ms=>{const end=now+ms;for(;;){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn()}now=end};
 const api=new Function('document','MutationObserver','setTimeout','clearTimeout',source.replace(/^export\s+/gm,'')+'\nreturn {notify,startNotice,clearNoticeScope,NOTICE_MS}')(doc,Observer,(fn,ms)=>{const id=++nextTimer;timers.set(id,{fn,at:now+ms});return id},id=>timers.delete(id));
 const host=()=>doc.getElementById('rb3-notifications'),flush=()=>observer?.();let checks=0;const check=(ok,label)=>{if(!ok)throw Error(label);checks++};
 api.notify('warning','menu');check(!host(),'no main-menu toast');
 game.hidden=false;panel.hidden=false;api.notify('success','save');check(host()?.parentNode===panel,'console owns toast');advance(2999);check(!!host(),'visible before timeout');advance(1);check(!host(),'success expires exactly 3s');
 for(const kind of ['warning','error','info']){api.notify(kind,kind);advance(3000);check(!host(),kind+' expires')}
 api.notify('warning','hover');const hovered=host().children[0];advance(2500);hovered.emit('pointerenter');advance(5000);check(!!host(),'hover pauses expiry');hovered.emit('pointerleave');advance(2999);check(!!host(),'fresh three seconds after hover');advance(1);check(!host(),'hover release expiry');api.notify('success','touch');host().children[0].emit('pointerenter','touch');advance(3000);check(!host(),'touch does not hold toast');
 const op=api.startNotice('save');advance(3000);check(!host(),'pending disappears after 3s');op.success('confirmed');check(host()?.parentNode===panel,'completion appears in original console');advance(3000);check(!host(),'completion timeout');
 const old=api.startNotice('save');api.clearNoticeScope(panel);panel.hidden=true;game.hidden=true;flush();old.success('late');check(!host(),'late completion not in menu');
 game.hidden=false;panel.hidden=false;const stale=api.startNotice('old console');api.clearNoticeScope(panel);panel.hidden=true;panel.hidden=false;stale.error('late');check(!host(),'same DOM new console isolated');
 const dlg=new Node('dialog');dlg.className='rb3-asset-inspector';dlg.open=true;body.append(dlg);const asset=api.startNotice('asset');check(host()?.parentNode===dlg,'modal foreground');dlg.open=false;dlg.remove();flush();asset.success('done');check(host()?.parentNode===panel,'autoclosed modal result same console');advance(3000);
 const lateDlg=new Node('dialog');lateDlg.className='rb3-asset-inspector';lateDlg.open=true;body.append(lateDlg);const late=api.startNotice('asset');api.clearNoticeScope(panel);lateDlg.remove();panel.hidden=true;game.hidden=true;flush();late.success('done');check(!host(),'modal cannot escape closed console');
 game.hidden=false;api.notify('info','reload');check(host()?.parentNode===game,'game session');game.hidden=true;flush();check(!host(),'game leave clears');
 return checks;
}
