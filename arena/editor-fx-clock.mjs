export function fxDuration(kind,c){const raw=kind==='hit'?c.hitFxLife:kind==='death'?c.deathFxLife:kind==='consume'?c.consumeFxDuration:c.damageTextLife;return Math.max(.01,Number(raw)||.01)}
export function advancePreview(time,dt,duration,rate,loop){const next=time+Math.max(0,dt)*rate;return next>=duration?{time:loop?next%duration:duration,playing:loop}:{time:next,playing:true}}
export function seededRandom(seed=731){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
export function stepPreview(from,to,step,run){let t=from;while(t+1e-8<to){const dt=Math.min(step,to-t);run(dt);t+=dt}return to}
