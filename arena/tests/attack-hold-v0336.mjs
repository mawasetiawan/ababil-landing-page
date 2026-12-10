import {settings,createWorld,tick,emptyInput} from '../core.mjs';
const cfg=settings(),members={a:{name:'A'}},stages=[{slot:'hit',ms:600,rate:1},{slot:'hit_combo_2',ms:400,rate:1},{slot:'hit_combo_3',ms:500,rate:1}];
let count=0;const check=(label,ok)=>{if(!ok)throw Error(label);count++};
function setup(){const w=createWorld(members,cfg,1000,'playing',null,stages);Object.assign(w.players.a,{x:0,z:0,conn:'a'});return w}
function step(w,t,hit,held,more={}){tick(w,{a:{...emptyInput(),conn:'a',hit,attackHeld:held,...more}},cfg,.05,t);return w.players.a}
let w=setup(),a=step(w,1000,1,true);check('press starts first clip',a.attackSlot==='hit'&&a.actionUntil===1600);
for(let j=1;j<=100;j++){step(w,1000+j*5,j+1,j%2===0);check('spam never queues '+j,!a.comboQueued&&a.actionSerial===1)}
step(w,1599,101,false);step(w,1600,101,false);check('released at boundary stops',a.action==='idle'&&a.actionSerial===1&&a.comboIndex===-1);
step(w,1650,101,false);check('no replay after boundary',a.actionSerial===1);
step(w,1700,102,true);check('new press starts first clip',a.actionSerial===2&&a.attackSlot==='hit');
w=setup();a=step(w,1000,1,true);step(w,1600,1,true);check('held without new counter continues',a.attackSlot==='hit_combo_2'&&a.actionSerial===2);step(w,2000,1,true);check('third stage on hold',a.attackSlot==='hit_combo_3'&&a.actionSerial===3);step(w,2500,1,true);step(w,3100,1,true);check('final stage stops even while held',a.action==='idle'&&a.actionSerial===3);step(w,3150,1,false);step(w,3200,2,true);check('new sequence after release',a.attackSlot==='hit'&&a.actionSerial===4);
w=setup();a=step(w,1000,1,true);step(w,1200,2,false);step(w,1599,3,true);step(w,1600,3,true);check('repress and hold at boundary continues once',a.attackSlot==='hit_combo_2'&&a.actionSerial===2);step(w,1999,100,false);step(w,2000,100,false);check('release second boundary stops third',a.actionSerial===2&&a.action==='idle');
w=setup();a=step(w,1000,1,true);step(w,1600,99,false);check('counter jump on boundary cannot chain or restart',a.actionSerial===1&&a.action==='idle');
w=setup();a=step(w,1000,1,true);step(w,2200,1,true,{at:1000});check('stale network hold cannot chain',a.actionSerial===1&&a.action==='idle');
w=setup();a=step(w,1000,1,true);step(w,1600,1,false);step(w,1650,2,true);check('late press starts 1 instead of old combo',a.attackSlot==='hit'&&a.actionSerial===2);
console.log(count+' hold combo checks passed');
