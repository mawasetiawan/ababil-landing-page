import {layerSettings,maskBone,animationPlan,createRotationLayer} from '../animation-layers.mjs';
import {settings} from '../core.mjs';
let count=0;
function check(name,condition){if(!condition)throw Error(name);count++}
const modes=layerSettings('{}'),clips=Object.fromEntries(['idle','walk','run','jump','fall','charge','hit','throw','death','interact'].map(k=>['RB_slot_'+k,{}])),base={hp:100,grounded:true,action:'charge',actionSerial:8,inputX:1,inputZ:0,walking:true};
const plan=(p,opts=modes,input=null,c=clips)=>animationPlan({...base,...p},100,c,{}, {},opts,input);
check('default charge upper',modes.charge==='upper');
check('throw upper, hit full',modes.hit==='full'&&modes.throw==='upper');
check('invalid config safely defaults',layerSettings('bad').charge==='upper'&&layerSettings({charge:'invalid',blend:999}).blend===.5);
check('walk plus charge',plan({}).name==='RB_slot_walk'&&plan({}).overlay.name==='RB_slot_charge');
check('run plus charge',plan({walking:false}).name==='RB_slot_run');
check('idle plus charge',plan({inputX:0}).name==='RB_slot_idle');
check('local prediction',plan({},modes,{x:1,z:0,walk:false}).name==='RB_slot_run');
check('jump plus charge',plan({grounded:false,vy:2}).state==='jump');
check('fall plus charge',plan({grounded:false,vy:-2}).state==='fall');
check('KO overrides layers',plan({hp:0}).state==='death'&&plan({hp:0}).overlay===null&&plan({hp:0}).clear);
check('full body charge',plan({},layerSettings({charge:'full'})).name==='RB_slot_charge'&&!plan({},layerSettings({charge:'full'})).overlay);
check('full body attack',plan({action:'hit'}).state==='hit'&&plan({action:'hit'}).clear);
check('arms only throw',plan({action:'throw'},layerSettings({throw:'arms'})).overlay.mask==='arms');
check('release resumes same walk clip',plan({action:'move'}).name===plan({}).name&&!plan({action:'move'}).overlay);
check('missing charge preserves locomotion',plan({},modes,null,{'RB_slot_walk':{}}).name==='RB_slot_walk'&&!plan({},modes,null,{'RB_slot_walk':{}}).overlay);
check('interact base idle',plan({action:'interact'},layerSettings({interact:'upper'})).state==='idle');
for(const b of ['Spine_01','Spine1_02','Head_05','LeftEye_06','RightArm_014','LeftHand_011'])check('upper '+b,maskBone(b,'upper'));
for(const b of ['Hips_00','LeftUpLeg_019','RightLeg_024','LeftFoot_021'])check('lower excluded '+b,!maskBone(b,'upper')&&!maskBone(b,'arms'));
check('arms excludes spine and head',!maskBone('Spine_01','arms')&&!maskBone('Head_05','arms')&&maskBone('RightShoulder_013','arms'));
check('settings roundtrip',layerSettings(settings({animationLayers:JSON.stringify({charge:'arms',blend:.2})}).animationLayers).charge==='arms');
// Scalar rotation test double; verifies mask, lifetime, restoration and blend control flow, not WebGL.
class Q{constructor(v=0){this.v=v}clone(){return new Q(this.v)}copy(q){this.v=q.v;return this}fromArray(a){this.v=a[0];return this}normalize(){return this}slerp(q,w){this.v+=(q.v-this.v)*w;return this}}
const arm={isBone:true,name:'LeftArm_09',quaternion:new Q(1)},spine={isBone:true,name:'Spine_01',quaternion:new Q(2)},leg={isBone:true,name:'LeftLeg_020',quaternion:new Q(3)};
const root={traverse(fn){[arm,spine,leg].forEach(fn)}},track=(bone,v)=>({name:bone.name+'.quaternion',getValueSize:()=>4,createInterpolant:()=>({evaluate:t=>[v+t]})});
const action={getClip:()=>({duration:1,tracks:[track(arm,10),track(spine,20),track(leg,30)]})},controller=createRotationLayer(root,{charge:action}),overlay={name:'charge',mask:'arms',serial:1};
controller.prepare();controller.update(overlay,.1,.2);check('blend in',arm.quaternion.v>1&&arm.quaternion.v<10.1);check('arms mask leaves spine and leg',spine.quaternion.v===2&&leg.quaternion.v===3);
controller.prepare();check('restore base before mixer',arm.quaternion.v===1);arm.quaternion.v=4;controller.update(overlay,.1,.2);check('overlay at full weight',Math.abs(arm.quaternion.v-10.2)<1e-8);
controller.prepare();arm.quaternion.v=5;controller.update(overlay,2,.2);check('hold last pose',arm.quaternion.v===11);
controller.prepare();controller.update(null,.1,.2);check('smooth fade out',arm.quaternion.v>5&&arm.quaternion.v<11);
controller.prepare();controller.update(null,.1,.2);check('restored locomotion after release',arm.quaternion.v===5);
controller.update({...overlay,mask:'upper',serial:2},.2,.2);check('upper includes spine but not legs',spine.quaternion.v>20&&leg.quaternion.v===3);
controller.prepare();controller.update(null,0,.2,true);check('KO clears layer immediately',spine.quaternion.v===2&&arm.quaternion.v===5);
controller.dispose();console.log(count+' animation layer checks passed');
