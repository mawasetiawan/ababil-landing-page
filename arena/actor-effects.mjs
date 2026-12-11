// Host-authoritative consumable effects. Repeated consumption refreshes a single effect, never stacks.
export const EFFECT_FIELDS={health:{amount:15,min:1,max:500},speed:{amount:25,min:1,max:300},jump:{amount:25,min:1,max:300},invisible:{},flight:{}};
const bounded=(v,min,max,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
export function normalizeEffects(raw){const out={};for(const [k,d] of Object.entries(EFFECT_FIELDS)){const r=raw?.[k];if(!r||r.enabled!==true)continue;out[k]={enabled:true,...(d.amount!=null?{amount:bounded(r.amount,d.min,d.max,d.amount)}:{}),...(k!=='health'?{duration:bounded(r.duration,.1,600,10),unlimited:r.unlimited===true}:{})}}return out}
export function activeEffect(p,k,now){const r=p?.effects?.[k];return !!r&&(r.until===-1||r.until>now)}
export function effectMultiplier(p,k,now){return activeEffect(p,k,now)?1+(p.effects[k].amount||0)/100:1}
export function applyConsumable(p,raw,c,now){for(const [k,r] of Object.entries(normalizeEffects(raw))){if(k==='health'){p.hp=Math.min(c.health,p.hp+r.amount);continue}p.effects??={};p.effects[k]={until:r.unlimited?-1:now+r.duration*1000,...(r.amount!=null?{amount:r.amount}:{})}}}
export function expireEffects(p,now){if(p.consumeFx&&p.consumeFx.until<=now)delete p.consumeFx;if(!p.effects)return;for(const k of Object.keys(p.effects))if(!activeEffect(p,k,now))delete p.effects[k];if(!Object.keys(p.effects).length)delete p.effects}
export function actorHeight(p,c){return p.prone?Math.min(c.playerHeight,c.proneHeight??.48):c.playerHeight}
export function actorRadius(p,c){return Math.min(c.playerRadius,actorHeight(p,c)/2)}
export function clearMovementEffects(p){delete p.consumeFx;delete p.effects;p.prone=false;p.flying=false;p.dashUntil=0;p.dashCooldownUntil=0;p.dashX=0;p.dashZ=0}
