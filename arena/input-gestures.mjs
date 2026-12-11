// Shared physical key, independent tap / double tap / hold bindings.
export const KEY_BEHAVIORS=Object.freeze({keyForward:'hold',keyBack:'hold',keyLeft:'hold',keyRight:'hold',keyInteract:'tap',keyAttack:'hold',keyOrbit:'hold',keyJump:'tap',keyWalk:'tap',keyProne:'hold',keyFlyUp:'hold',keyFlyDown:'hold',keyDash:'tap'});
export const INPUT_KEYS=Object.keys(KEY_BEHAVIORS),GESTURES=['tap','double','hold'];
export const validKey=k=>/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Mouse[0-4])$/.test(k);
export function behaviors(raw){let a=raw;try{if(typeof a==='string')a=JSON.parse(a)}catch{a={}}return Object.fromEntries(INPUT_KEYS.map(k=>[k,GESTURES.includes(a?.[k])?a[k]:KEY_BEHAVIORS[k]]))}
export function bindingConflict(cfg,key,code,mode){const modes=behaviors(cfg.inputBehaviors);return INPUT_KEYS.find(k=>k!==key&&cfg[k]===code&&modes[k]===mode)||''}
export function createGestures(config,start,end,clock=()=>performance.now()){
 const keys=new Map(),active=new Set(),pulses=new Map(),holdMs=230,doubleMs=280;
 const on=(id,e)=>{if(id&&!active.has(id)){active.add(id);start(id,e)}},off=(id,e)=>{if(id&&active.delete(id))end(id,e)};
 function pulse(id,e,t){if(!id)return;if(pulses.has(id))off(id,e);on(id,e);pulses.set(id,t+120)}
 function bindings(code){const c=config(),m=behaviors(c.inputBehaviors),out={};for(const id of INPUT_KEYS)if(c[id]===code&&!out[m[id]])out[m[id]]=id;return out}
 function advance(t=clock()){for(const [id,until] of pulses)if(t>=until){pulses.delete(id);off(id)}
  for(const [code,s] of keys){if(s.down&&s.b.hold&&!s.held&&t-s.at>=holdMs){s.held=true;s.pending=0;on(s.b.hold,s.event)}
   if(!s.down&&s.pending&&t>=s.pending){pulse(s.b.tap,s.event,t);s.pending=0}
   if(!s.down&&!s.pending)keys.delete(code)}}
 function press(code,e,t=clock()){advance(t);const b=bindings(code);if(!Object.keys(b).length)return false;const prior=keys.get(code);if(prior?.down)return true;const s={b,down:true,at:t,event:e,held:false,pending:prior?.pending||0};keys.set(code,s);
 if(b.hold&&!b.tap&&!b.double){s.held=true;on(b.hold,e)}else if(b.tap&&!b.hold&&!b.double){pulse(b.tap,e,t);s.fired=true}return true}
 function release(code,e,t=clock()){advance(t);const s=keys.get(code);if(!s?.down)return;s.down=false;if(s.held){off(s.b.hold,e);s.pending=0}else if(!s.fired){if(s.b.double){if(s.pending&&t<=s.pending){pulse(s.b.double,e,t);s.pending=0}else s.pending=t+doubleMs}else pulse(s.b.tap,e,t)}if(!s.pending)keys.delete(code)}
 function clear(){keys.clear();pulses.clear();for(const id of [...active])off(id)}
 return {press,release,advance,clear,active:id=>active.has(id)}
}
