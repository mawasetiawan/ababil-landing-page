// UI motion is explicit: default ON, user toggle OFF. OS preference must not
// silently snap direct manipulation or disable the requested artwork idle loop.
import {springStep} from './carousel-motion.mjs?v=0.3.53';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function mountMenuMotion(doc=document,{initial=true,bindToggle=true}={}){
 const stage=doc.querySelector('#stage'),toggle=doc.querySelector('#motion'),win=doc.defaultView;if(!stage||!win)return null;
 const layers=[...stage.querySelectorAll('.layer')],body=doc.body;let enabled=!!initial,disposed=false,frame=0,last=0,tx=0,ty=0,x=0,y=0,vx=0,vy=0,scroll=0,ts=0,vs=0,active=null;
 const events=[];function listen(n,k,fn,opt){n.addEventListener(k,fn,opt);events.push(()=>n.removeEventListener(k,fn,opt))}
 function allowed(){return enabled&&!disposed&&!doc.hidden&&!body.classList.contains('rb3-active')}
 function cancel(){if(frame)win.cancelAnimationFrame(frame);frame=last=0}
 function draw(){const mobile=win.innerWidth<=700,range=mobile?20:38;for(const l of layers){const d=Number(mobile?l.dataset.mobileDepth:l.dataset.depth)||0;l.style.setProperty('--px',(x*range*d).toFixed(3)+'px');l.style.setProperty('--py',(y*range*d+scroll*d*9).toFixed(3)+'px')}}
 function zero(){tx=ty=x=y=vx=vy=scroll=ts=vs=0;active=null;draw()}
 function run(){if(!frame&&allowed()){last=0;frame=win.requestAnimationFrame(tick)}}
 function tick(now){frame=0;if(!allowed()){last=0;return}const dt=last?Math.min(.05,Math.max(0,(now-last)/1000)):1/60;last=now;const a=springStep(x,tx,vx,dt),b=springStep(y,ty,vy,dt),c=springStep(scroll,ts,vs,dt);x=a.phase;vx=a.velocity;y=b.phase;vy=b.velocity;scroll=c.phase;vs=c.velocity;draw();if(!a.still||!b.still||!c.still)frame=win.requestAnimationFrame(tick);else last=0}
 function sync(){body.classList.toggle('motion-off',!enabled);if(toggle){toggle.setAttribute('aria-pressed',String(!enabled));const label=toggle.querySelector('span');if(label)label.textContent=enabled?'Motion on':'Motion off'}if(!allowed()){cancel();zero();for(const hit of stage.querySelectorAll('.hit.pop'))hit.classList.remove('pop')}else run()}
 function setEnabled(v){v=!!v;if(enabled===v)return;enabled=v;sync()}
 function target(e){if(!allowed())return;const r=stage.getBoundingClientRect();if(!r.width||!r.height)return;tx=clamp((e.clientX-r.left)/r.width*2-1,-1,1);ty=clamp((e.clientY-r.top)/r.height*2-1,-1,1);run()}
 function reset(){tx=ty=0;run()}
 listen(stage,'pointerdown',e=>{if(e.pointerType!=='mouse'&&allowed()){active=e.pointerId;target(e)}});
 listen(stage,'pointermove',e=>{if(e.pointerType==='mouse'||e.pointerId===active)target(e)},{passive:true});
 listen(stage,'pointerleave',e=>{if(e.pointerType==='mouse')reset()});
 for(const event of ['pointerup','pointercancel'])listen(win,event,e=>{if(e.pointerId===active){active=null;reset()}});
 listen(win,'scroll',()=>{if(!allowed())return;ts=clamp(-stage.getBoundingClientRect().top/400,0,1);run()},{passive:true});
 listen(win,'resize',()=>{if(allowed())run()});
 listen(doc,'visibilitychange',()=>{if(allowed())run();else cancel()});
 if(bindToggle&&toggle)listen(toggle,'click',()=>setEnabled(!enabled));
 // Pause when the game covers the menu, resume without requiring pointer movement.
 let gameActive=body.classList.contains('rb3-active');const observer=new MutationObserver(()=>{const next=body.classList.contains('rb3-active');if(next===gameActive)return;gameActive=next;if(allowed())run();else{cancel();zero()}});observer.observe(body,{attributes:true,attributeFilter:['class']});
 sync();return {get enabled(){return enabled},setEnabled,reset,dispose(){disposed=true;cancel();observer.disconnect();for(const fn of events)fn();zero()}}
}
