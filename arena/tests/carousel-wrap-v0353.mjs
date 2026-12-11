import {orbitSlotIndices,orbitCard,wrapPhase} from '../carousel-motion.mjs';
let count=0;const check=(name,ok)=>{if(!ok)throw Error(name);count++};
for(let n=0;n<=50;n++){const slots=orbitSlotIndices(n);check('slot count '+n,n===0?slots.length===0:n===1?slots.length===1:slots.length>=6&&slots.length%n===0);check('valid map index '+n,slots.every(i=>i>=0&&i<n));if(n>1)for(const t of [0,.25,.5,.75,1,slots.length-.01]){check('map identity '+n+' '+t,slots[wrapPhase(Math.round(t),slots.length)]===wrapPhase(Math.round(t),n));check('invisible seam '+n,orbitCard(0,slots.length/2,slots.length).opacity===0)}}
console.log(count+' carousel visual slot / wrap checks passed');
