import {settings,createWorld,tick,emptyInput} from '../core.mjs';
import {createMeshCollider,bindWorldCollider} from '../mesh-collision.mjs?v=0.3.20';
let count=0;function check(label,ok){if(!ok)throw Error(label);count++}
const cfg=settings({comboWindow:.2}),stages=[{slot:'hit',ms:800,rate:1},{slot:'hit_combo_2',ms:600,rate:1}],members={a:{name:'A'},b:{name:'B'}};
function setup(c=cfg,stage=stages,rx=1.8){const w=createWorld(members,c,1000,'playing',null,stage);Object.assign(w.players.a,{x:0,y:0,z:0,conn:'a'});Object.assign(w.players.b,{x:rx,y:0,z:0});return w}
function step(w,t,hit=1,dt=.03,c=cfg){tick(w,{a:{...emptyInput(),conn:'a',hit,attackHeld:hit===2,x:0,z:-1}},c,dt,t)}
let w=setup(),a=w.players.a,b=w.players.b;step(w,1000);check('first step smooth, not teleport',a.x>0&&a.x<.2&&a.z===0);let previous=a.x;for(let n=1;n<6;n++){step(w,1000+n*30);check('warp progresses monotonically '+n,a.x>=previous&&a.z===0);previous=a.x}
check('stop at configurable distance',Math.abs(b.x-a.x-cfg.attackStopDistance)<1e-6);check('movement input remains blocked',a.action==='hit'&&a.inputX===0&&a.inputZ===0);const reached=a.x;step(w,1250);check('no movement after warp until clip ends',a.x===reached&&a.z===0);
w=setup(cfg,stages,.85);step(w,1000);check('no backward warp when already close',w.players.a.x===0);
w=setup(cfg,stages,4);step(w,1000);check('miss does not warp',w.players.a.x===0&&w.players.a.attackTarget==='');
w=setup();step(w,1000);w.players.b.x=4;for(let n=1;n<8;n++)step(w,1000+n*30);check('moving target never causes unlimited chase',Math.abs(w.players.a.x-(1.8-cfg.attackStopDistance))<1e-6);
w=setup();const wall=createMeshCollider([[[.55,-1,-3],[.55,3,-3],[.55,3,3]],[[.55,-1,-3],[.55,3,3],[.55,-1,3]]]);bindWorldCollider(w,wall,1);for(let n=0;n<10;n++)step(w,1000+n*30);check('capsule warp blocked by triangle wall',w.players.a.x<.55-cfg.playerRadius+.02);
w=setup(settings({attackStopDistance:.5}),stages);const closeCfg=settings({attackStopDistance:.5});for(let n=0;n<8;n++)step(w,1000+n*30,1,.03,closeCfg);check('minimum capsule clearance enforced',w.players.b.x-w.players.a.x>=2*closeCfg.playerRadius+.039);
w=setup();step(w,1000);w.players.a.action='hit_reaction';w.players.a.actionUntil=1500;const stopped=w.players.a.x;step(w,1030);check('hit reaction cancels remaining warp',w.players.a.x===stopped);
w=setup();step(w,1000);step(w,1030,2);for(let n=2;n<8;n++)step(w,1000+n*30,2);w.players.b.x=2.5;step(w,1700,3);step(w,1800,3);check('combo starts a fresh warp',w.players.a.attackSlot==='hit_combo_2'&&w.players.a.x>reached);
const short=[{slot:'hit',ms:90,rate:1}];w=setup(cfg,short);for(let n=0;n<3;n++)step(w,1000+n*30);check('warp finishes within short attack animation',Math.abs(w.players.b.x-w.players.a.x-cfg.attackStopDistance)<1e-6);
console.log(count+' attack position warp checks passed');
