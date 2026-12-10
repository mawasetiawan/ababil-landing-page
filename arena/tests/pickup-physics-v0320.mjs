import {settings,createWorld,tick} from '../core.mjs';
import {createMeshCollider} from '../mesh-collision.mjs?v=0.3.20';
import {defaultWorldLayout,normalizeActor,normalizeWorldLayout,serializeWorldLayout} from '../world-config.mjs?v=0.3.20';
import {stepPickupPhysics,wakePickup,pickupPhysicsStats} from '../pickup-physics.mjs?v=0.3.20';
let count=0;function check(label,ok){if(!ok)throw Error(label);count++}
const cfg=settings(),layout=defaultWorldLayout(cfg);layout.floorEnabled=false;
check('scene placement free from arena and floor',normalizeActor({id:'room',type:'scene',position:[-90,-8,70]},22).position.join()==='-90,-8,70');
check('floor flag round-trip',normalizeWorldLayout(serializeWorldLayout(layout,cfg),cfg).floorEnabled===false);
const world=createWorld({},cfg,1000,'waiting');world.items={a:{kind:'light',state:'ground',x:0,y:2,z:0,vx:0,vy:0,vz:0}};
for(let i=0;i<100;i++)stepPickupPhysics(world,cfg,.05,null,true);check('gravity and sleep',world.items.a.y===0&&pickupPhysicsStats(world).sleeping===1);
const before=JSON.stringify(world.items);for(let i=0;i<30;i++)stepPickupPhysics(world,cfg,.05,null,true);check('sleeping body does not change snapshot',JSON.stringify(world.items)===before);
world.players.p={hp:100,x:-.45,y:0,z:0,inputX:1,inputZ:0};stepPickupPhysics(world,cfg,.05,null,true);check('player contact wakes and pushes',world.items.a.x>0&&pickupPhysicsStats(world).active===1);
const platform=createMeshCollider([[[-4,1,-4],[4,1,-4],[4,1,4]],[[-4,1,-4],[4,1,4],[-4,1,4]]]);world.players={};world.items.a.y=3;wakePickup(world,'a');for(let i=0;i<120;i++)stepPickupPhysics(world,cfg,.05,platform,false);check('platform contact with default floor disabled',Math.abs(world.items.a.y-1)<.01&&pickupPhysicsStats(world).sleeping===1);
const off=createWorld({p:{name:'P'}},settings({worldLayout:serializeWorldLayout(layout,cfg)}),1000,'waiting');for(let i=0;i<12;i++)tick(off,{},cfg,.05,1000+i*50);check('player falls with no floor',off.players.p.y<0&&!off.players.p.grounded);
const pairs=createWorld({},cfg,1000,'waiting');pairs.items={a:{kind:'light',state:'ground',x:0,y:0,z:0,vx:2,vy:0,vz:0},b:{kind:'light',state:'ground',x:.45,y:0,z:0,vx:0,vy:0,vz:0},c:{kind:'interact',state:'ground',x:0,y:3,z:0,vx:0,vy:0,vz:0}};
stepPickupPhysics(pairs,cfg,.05,null,true);check('pickup contact transfers momentum',pairs.items.b.vx>0);check('interact item remains static',pairs.items.c.y===3);
console.log(count+' pickup physics checks passed');
