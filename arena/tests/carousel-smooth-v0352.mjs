import {springStep,orbitCard,scrollTarget,wrapPhase,motionBusy} from '../carousel-motion.mjs';
let count=0;const check=(n,v)=>{if(!v)throw Error(n);count++};
let phase=0,velocity=0;for(let i=0;i<180;i++){const next=springStep(phase,1,velocity,1/60);check('continuous monotonic spring '+i,next.phase>=phase&&next.phase<=1);phase=next.phase;velocity=next.velocity}check('exact snap',phase===1&&velocity===0);
check('fractional wheel',scrollTarget(0,20)===.2);check('wheel clamp',scrollTarget(0,900)===1.25);check('loop index',wrapPhase(-1,7)===6);
const before=orbitCard(1,0,7),mid=orbitCard(1,.5,7),after=orbitCard(1,1,7);check('position along continuous curve',before.y>mid.y&&mid.y>after.y&&before.x<mid.x&&mid.x<after.x);check('continuous scale and opacity',before.scale<mid.scale&&mid.scale<after.scale&&before.opacity<mid.opacity&&mid.opacity<after.opacity);
for(const N of [1,2,3,4,5,7,50])for(const t of [-.25,0,.25,1,49.8])check('finite pose '+N+' '+t,Array.from({length:N},(_,i)=>orbitCard(i,t,N)).every(p=>Object.values(p).every(Number.isFinite)&&p.opacity>=0&&p.opacity<=1&&p.scale>0));
check('play locked on fractional phase',motionBusy(.1,1,0,null,0));check('play locked until snap',motionBusy(1,1,0,null,1));check('play enabled on settle',!motionBusy(1,1,0,null,0));
console.log(count+' Smooth V2 motion checks passed');
