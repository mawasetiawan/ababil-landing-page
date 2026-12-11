// In-place visual locomotion. Simulation owns capsule translation and heading.
export const locomotionSlot=s=>['idle','move','walk','run','fly_idle','fly_move','dash_loop','prone_idle'].includes(s);
export function loopHeight(values,times,loop){const out=Array.from(values);if(!loop||out.length<2)return out;const duration=times[times.length-1]-times[0];if(!(duration>0))return out;const drift=out.at(-1)-out[0];return out.map((y,i)=>y-drift*(times[i]-times[0])/duration)}
export function motionRootName(key){return ['root','rootmotion','motionroot','rootbone','armatureroot'].includes(key)}
