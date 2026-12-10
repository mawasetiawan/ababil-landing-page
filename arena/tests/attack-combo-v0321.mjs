import {settings,createWorld,tick,emptyInput} from '../core.mjs';
import {createMotionPredictor} from '../motion.mjs';
import {animationPlan,layerSettings} from '../animation-layers.mjs';
import {createPlaybackTracker,playbackSettings} from '../animation-playback.mjs';
import {parseAnimationCatalog,validateAnimationSlot} from '../asset-library.mjs';
let count=0;function check(label,ok){if(!ok)throw Error(label);count++}
const cfg=settings({comboWindow:.65}),members={a:{name:'A'}},stages=[{slot:'hit',ms:900,rate:1},{slot:'hit_combo_2',ms:650,rate:1.5},{slot:'hit_combo_3',ms:700,rate:1}],w=createWorld(members,cfg,1000,'playing',null,stages),a=w.players.a;Object.assign(a,{x:0,z:0,conn:'a'});
function step(t,hit,x=1,more={}){tick(w,{a:{...emptyInput(),conn:'a',hit,x,...more}},cfg,.05,t)}
step(1010,1,1,{jump:1,attackHeld:true});check('attack blocks first-frame movement and jump',a.x===0&&a.grounded&&a.action==='hit'&&a.actionUntil===1910);
const serial=a.actionSerial;step(1200,100,1,{attackHeld:true});check('spam is not queued and current clip not interrupted',!a.comboQueued&&a.actionSerial===serial&&a.x===0);
step(1910,100,1,{attackHeld:true});check('combo 2 begins on clip end without movement gap',a.attackSlot==='hit_combo_2'&&a.actionUntil===2560&&a.x===0&&a.attackRate===1.5);
step(2100,100,1,{attackHeld:true});step(2560,100,1,{attackHeld:true});check('combo 3 begins after combo 2',a.attackSlot==='hit_combo_3'&&a.x===0&&a.actionUntil===3260);
step(2700,101,1,{attackHeld:true});check('no auto-loop or extra stage while final attack running',!a.comboQueued&&a.attackSlot==='hit_combo_3');step(3260,101,1,{attackHeld:true});check('movement resumes after final clip',a.action==='move'&&a.x>0);
step(4000,102);check('expired combo starts attack 1',a.attackSlot==='hit'&&a.comboIndex===0);
const b=createWorld(members,cfg,1000,'playing',null,stages);Object.assign(b.players.a,{x:0,z:0,conn:'a'});const input=(hit)=>({a:{...emptyInput(),conn:'a',hit,x:1}});
tick(b,input(1),cfg,.05,1010);tick(b,input(1),cfg,.05,1910);check('no buffered input means return to locomotion',b.players.a.action==='move');tick(b,input(2),cfg,.05,2200);check('new press after release at boundary starts attack 1',b.players.a.attackSlot==='hit');
const c=createWorld(members,cfg,1000,'playing',null,stages);Object.assign(c.players.a,{x:0,z:0,conn:'a'});tick(c,input(1),cfg,.05,1010);tick(c,input(1),cfg,.05,3000);tick(c,input(2),cfg,.05,3010);check('late press resets chain',c.players.a.attackSlot==='hit');
const predictor=createMotionPredictor();predictor.feed({x:1,z:0},3010);predictor.sync(c,c.players.a,cfg,3010);check('client prediction locked',predictor.step(3060,c,c.players.a,cfg).x===c.players.a.x);
const clips=Object.fromEntries(['idle','walk','run','hit','hit_combo_2','hit_combo_3'].map(k=>['RB_slot_'+k,{getClip:()=>({duration:1})}]));const pl={...b.players.a,action:'hit',attackSlot:'hit_combo_2',attackRate:1.5,attackAt:2200,actionUntil:2850};const full=layerSettings({}),upper=layerSettings({hit:'upper',version:2});const tracker=createPlaybackTracker();
let raw=animationPlan(pl,2250,clips,{}, {},full),plan=tracker.update(raw,pl,.05,1,clips,{},full);
check('full-body combo uses correct catalog clip and host rate',plan.name==='RB_slot_hit_combo_2'&&plan.rule.mode==='once'&&plan.rule.rate===1.5);
raw=animationPlan(pl,2250,clips,{}, {},upper,{x:1,z:0});check('masked attack also locks locomotion and chooses combo clip',raw.state==='idle'&&raw.overlay.name==='RB_slot_hit_combo_2');
plan=tracker.update(raw,pl,.05,1,clips,playbackSettings({hit_combo_2:{rate:2}}),upper);check('masked combo uses host rate',plan.overlay.rule.rate===1.5&&plan.overlay.rule.mode==='once');
check('catalog admits new slot without fixed list',parseAnimationCatalog({animationSlots:[{id:'hit_combo_4',label:'Attack 4',mode:'once',event:'attack',order:4}]}).some(s=>s.id==='hit_combo_4'));
const path='assets/library/model/animation.hit_combo_4/test.glb';check('catalog-authorized manifest validates',!!validateAnimationSlot({schema:'roundbox.animation-slot/1',slot:'hit_combo_4',glb:path,clip:'Attack'},'hit_combo_4',new Set([path]),['hit_combo_4']));
check('unauthorized manifest rejected',!validateAnimationSlot({schema:'roundbox.animation-slot/1',slot:'hit_combo_4',glb:path,clip:'Attack'},'hit_combo_4',new Set([path]),['hit']));
console.log(count+' attack combo checks passed');
