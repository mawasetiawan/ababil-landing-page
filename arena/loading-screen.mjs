// Loading artwork is presentation only. Image errors never hold gameplay readiness.
const RAW='https://raw.githubusercontent.com/mawasetiawan/roundbox-office-party/main/';
export const LOADING_MODES=['single','random','slideshow','random-slideshow'];
const num=(v,min,max,fallback)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
export function loadingImagePath(value){
 if(typeof value!=='string'||value.length>500)return '';
 try{const p=decodeURIComponent(value.startsWith(RAW)?value.slice(RAW.length):value);
 if(!p.startsWith('assets/')||!/\.(png|webp|jpe?g|gif|avif)$/i.test(p)||/[\x00-\x1f\\?#:%]/.test(p)||p.split('/').some(s=>!s||s==='.'||s==='..'))return '';
 return p}catch{return ''}
}
export function loadingImageUrl(value){const p=loadingImagePath(value);return p?RAW+p.split('/').map(encodeURIComponent).join('/'):''}
export function defaultLoading(){return {schema:'roundbox.loading-screen/1',kind:'loading',images:[],mode:'single',interval:4,minimum:0,fit:'cover',dim:.35,showProgress:true,title:'Loading playground…'}}
export function validateLoading(raw){
 if(!raw||raw.schema!=='roundbox.loading-screen/1'||raw.kind!=='loading')throw Error('Invalid loading screen settings');
 const d=defaultLoading(),images=[...new Set((Array.isArray(raw.images)?raw.images.slice(0,64):[]).map(loadingImagePath).filter(Boolean))].slice(0,24);
 return {...d,images,mode:LOADING_MODES.includes(raw.mode)?raw.mode:d.mode,interval:num(raw.interval,1,30,d.interval),minimum:num(raw.minimum,0,15,d.minimum),fit:raw.fit==='contain'?'contain':'cover',dim:num(raw.dim,0,.9,d.dim),showProgress:raw.showProgress!==false,title:typeof raw.title==='string'&&raw.title.trim()?raw.title.trim().slice(0,80):d.title}
}
export function nextLoadingIndex(mode,count,current=-1,random=Math.random){
 if(count<=0)return -1;if(count===1||mode==='single')return 0;
 if(mode==='slideshow')return (current+1)%count;
 if(mode==='random'&&current>=0)return current;
 if(current<0)return Math.min(count-1,Math.floor(random()*count));
 const k=Math.min(count-2,Math.floor(random()*(count-1)));return k>=current?k+1:k;
}
export function loadingRemaining(minimum,started,now){return Math.max(0,minimum*1000-(now-started))}
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
export function createLoadingScreen(parent,raw,{preview=false,onRetry=()=>{},onHome=()=>{},onCancel=()=>{},canCancel=()=>false}={}){
 const cfg=validateLoading(raw||defaultLoading()),started=performance.now();
 const root=el('div','rb3-loading-shell'),art=el('div','rb3-loading-art'),shade=el('div','rb3-loading-shade'),hud=el('div','rb3-loading-info'),brand=el('div','rb3-loading-brand','ROUNDBOX / OFFICE PARTY'),title=el('strong','rb3-loading-title',cfg.title),spinner=el('span','rb3-loading-spinner'),line=el('div','rb3-loading-line'),progress=el('progress','rb3-loading-progress'),detail=el('p','rb3-loading-detail','Preparing assets…'),recovery=el('div','rb3-loading-recovery'),error=el('p','rb3-loading-error'),actions=el('div','rb3-loading-recovery-actions');
 root.style.setProperty('--rb-load-dim',cfg.dim);art.dataset.fit=cfg.fit;root.setAttribute('role','status');root.setAttribute('aria-live','polite');spinner.setAttribute('aria-hidden','true');progress.setAttribute('aria-label','Character asset loading');progress.max=1;line.append(spinner,title);hud.append(brand,line,progress,detail,recovery);recovery.append(error,actions);root.append(art,shade,hud);parent.replaceChildren(root);
 const button=(text,fn)=>{const b=el('button','rb3-button',text);b.type='button';b.onclick=fn;return b};
 let dead=false,index=-1,imageGeneration=0,rotation=0,watchdog=0,slow=false,last={ready:0,total:0,complete:false,errors:[]};
 function recoveryState(){const errs=last.errors||[];recovery.hidden=preview||(!last.waiting&&(last.complete||(!slow&&!errs.length)));cancel.hidden=!canCancel();retry.hidden=!!last.waiting;error.textContent=errs.length?errs.slice(0,3).join(' · '):slow?'Loading takes longer than expected. Retry or return home.':''}
 function armWatchdog(){clearTimeout(watchdog);if(!preview&&!last.complete)watchdog=setTimeout(()=>{if(dead)return;slow=true;recoveryState()},20000)}
 function update(status={}){if(dead)return;last={ready:0,total:0,complete:false,errors:[],...status};const total=Math.max(0,Number(last.total)||0),ready=Math.min(total,Math.max(0,Number(last.ready)||0));progress.hidden=!cfg.showProgress;detail.hidden=!cfg.showProgress;progress.max=Math.max(1,total);if(total)progress.value=ready;else progress.removeAttribute('value');detail.textContent=last.waiting?'Waiting for all players…':last.complete?'Ready':total?ready+' / '+total+' assets ready':'Preparing assets…';title.textContent=last.errors?.length&&!preview?'Unable to load some assets':cfg.title;spinner.hidden=!!last.complete&&!last.waiting;root.setAttribute('aria-busy',String(!last.complete));if(last.complete){clearTimeout(watchdog);slow=false}else if(!watchdog)armWatchdog();recoveryState()}
 const retry=button('Retry',()=>{if(dead)return;slow=false;clearTimeout(watchdog);watchdog=0;update({...last,complete:false,errors:[]});armWatchdog();Promise.resolve().then(onRetry).catch(e=>update({...last,errors:[e.message||String(e)]}))});
 const cancel=button('Return to Lobby',()=>{if(!dead)onCancel()});actions.append(retry,cancel,button('Home',()=>{if(!dead)onHome()}));
 function advance(){if(dead||!cfg.images.length)return;const next=nextLoadingIndex(cfg.mode,cfg.images.length,index);if(next===index)return;index=next;const url=loadingImageUrl(cfg.images[index]),gen=++imageGeneration;const im=new Image();im.alt='';im.decoding='async';im.onload=()=>{if(dead||gen!==imageGeneration)return;im.className='rb3-loading-image';art.replaceChildren(im)};im.onerror=()=>{};im.src=url}
 advance();if(cfg.images.length>1&&['slideshow','random-slideshow'].includes(cfg.mode))rotation=setInterval(advance,cfg.interval*1000);
 armWatchdog();update(preview?{ready:2,total:4,complete:false,errors:[]}:last);
 return {update,remaining:()=>loadingRemaining(cfg.minimum,started,performance.now()),dispose(){if(dead)return;dead=true;imageGeneration++;clearInterval(rotation);clearTimeout(watchdog)}}
}
