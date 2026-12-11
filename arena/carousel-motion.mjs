// Approved Smooth V2: one continuous unwrapped orbit phase, not per-card tweens.
export const SPRING_OMEGA=8.4;
export const SCROLL_SNAP_MS=140;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const wrapPhase=(n,total)=>total>0?((n%total)+total)%total:0;
export function relativePhase(i,phase,total){return wrapPhase(i-phase+total/2,total)-total/2}
export function orbitCard(i,phase,total){const d=relativePhase(i,phase,total),a=Math.abs(d),angle=clamp(d,-2.75,2.75)*Math.PI/5;return {x:Math.cos(angle)-1,y:Math.sin(angle),opacity:(1-.21*Math.min(a,3))*clamp((2.75-a)/.75,0,1),scale:1-.11*Math.min(a,3),z:Math.round(100-a*20)}}
export function springStep(phase,target,velocity,dt){dt=clamp(dt,0,.05);const omega=SPRING_OMEGA,delta=phase-target,j=velocity+omega*delta,decay=Math.exp(-omega*dt);let next=target+(delta+j*dt)*decay,v=(velocity-omega*j*dt)*decay;const still=Math.abs(next-target)<.0005&&Math.abs(v)<.003;if(still){next=target;v=0}return {phase:next,velocity:v,still}}
export function scrollTarget(target,delta){return target+clamp(delta/100,-1.25,1.25)}
export function motionBusy(phase,target,velocity,drag,snapTimer){return !!drag||Math.abs(target-phase)>.006||Math.abs(velocity)>.015||!!snapTimer}

// For small catalogs, repeat visual slots until the wrap seam lies behind the fade cutoff.
// A slot always maps to the original map ID; no extra map records are created.
export function orbitSlotIndices(total){if(!Number.isInteger(total)||total<1)return [];const count=total===1?1:total*Math.ceil(6/total);return Array.from({length:count},(_,i)=>i%total)}
