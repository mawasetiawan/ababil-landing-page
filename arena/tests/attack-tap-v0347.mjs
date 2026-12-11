import {settings,createWorld,tick,emptyInput} from '../core.mjs';
const cfg=settings({comboWindow:.2}),members={a:{name:'A'}},stages=[{slot:'hit',ms:600,rate:1},{slot:'hit_combo_2',ms:400,rate:1},{slot:'hit_combo_3',ms:500,rate:1}];
let count=0;const check=(label,ok)=>{if(!ok)throw Error(label);count++};
function setup(c=cfg,clips=stages){const w=createWorld(members,c,1000,'playing',null,clips);w.items={};Object.assign(w.players.a,{x:0,z:0,conn:'a'});return w}
function step(w,t,hit,held=false,more={},c=cfg){tick(w,{a:{...emptyInput(),conn:'a',hit,attackHeld:held,...more}},c,.05,t);return w.players.a}
let w=setup(),a=step(w,1000,1,true);check('press starts attack one',a.attackSlot==='hit'&&a.actionUntil===1600);
for(let j=1;j<=75;j++){step(w,1000+j*5,j+1,true);check('early spam ignored '+j,!a.comboQueued&&a.actionSerial===1)}
step(w,1400,76,true);check('hold crossing open does not queue',!a.comboQueued);
step(w,1600,76,true);check('hold at clip end does not chain',a.action==='idle'&&a.actionSerial===1&&a.comboIndex===-1);
step(w,1700,77);check('new tap restarts first stage',a.actionSerial===2&&a.attackSlot==='hit');
w=setup();a=step(w,1000,1);step(w,1399,2);check('tap one ms before open rejected',!a.comboQueued);
step(w,1400,3);check('tap at open boundary accepted',a.comboQueued&&a.actionSerial===1);
step(w,1401,3,false);check('release preserves accepted tap',a.comboQueued);
for(let i=0;i<10;i++)step(w,1450+i*10,4+i);check('spam in open buffers only one stage',a.actionSerial===1&&a.comboQueued);
step(w,1600,13);check('stage 2 starts at clip end',a.attackSlot==='hit_combo_2'&&a.actionSerial===2&&!a.comboQueued);
step(w,1700,14);check('early stage 2 press ignored',!a.comboQueued);
step(w,1800,15);check('stage 2 has own open timing',a.comboQueued);
step(w,2000,15);check('stage 3 starts after stage 2',a.attackSlot==='hit_combo_3'&&a.actionSerial===3);
step(w,2400,16);check('final stage has no open',!a.comboQueued);step(w,2500,16,true);check('final stage does not loop',a.actionSerial===3&&a.action==='idle');step(w,2600,17);check('fresh tap begins new chain',a.attackSlot==='hit'&&a.actionSerial===4);
w=setup();a=step(w,1000,1);step(w,1600,2);check('tap at exact clip end accepted',a.attackSlot==='hit_combo_2');
w=setup();a=step(w,1000,1);step(w,1601,2);check('late tap not buffered',a.actionSerial===1&&a.action==='idle');step(w,1650,3);check('late new press begins stage 1',a.attackSlot==='hit'&&a.actionSerial===2);
w=setup();a=step(w,1000,1);step(w,1450,2);step(w,1650,2);check('accepted tap survives delayed simulation boundary',a.attackSlot==='hit_combo_2');
w=setup();a=step(w,1000,1);step(w,1450,2,false,{at:-2000});step(w,1600,2);check('stale tap not accepted',a.actionSerial===1);
w=setup();a=step(w,1000,1);step(w,1450,2);step(w,1500,0,false,{conn:'new'});step(w,1600,0,false,{conn:'new'});check('reconnect clears queue',a.actionSerial===1);
w=setup(cfg,[stages[0]]);a=step(w,1000,1);step(w,1500,2);step(w,1600,2);check('single clip never chains',a.actionSerial===1);
const long=settings({comboWindow:2});w=setup(long);a=step(w,1000,1,false,{},long);step(w,1001,2,false,{},long);check('open duration safely clamps to clip start',a.comboQueued);step(w,1600,2,false,{},long);check('clamped open chains once',a.actionSerial===2);
console.log(count+' tap Combo Open checks passed');
