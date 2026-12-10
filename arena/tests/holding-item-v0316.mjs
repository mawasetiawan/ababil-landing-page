import {layerSettings,animationPlan,createRotationLayer} from '../animation-layers.mjs';
import {createPlaybackTracker,playbackRule} from '../animation-playback.mjs';
let count=0;function check(n,v){if(!v)throw Error(n);count++}
const layers=layerSettings('{}'),clips=Object.fromEntries(['idle','walk','run','holding','pickup','charge','throw','jump','fall','land','death','interact','hit'].map(k=>['RB_slot_'+k,{getClip:()=>({duration:1})}]));
const base={hp:100,grounded:true,action:'idle',actionSerial:0,held:'prop1',inputX:0,inputZ:0,walking:true};
const tr=createPlaybackTracker();
function step(p={},dt=0,l=layers,c=clips){const player={...base,...p};return tr.update(animationPlan(player,1000,c,{}, {},l),player,dt,1,c,{},l)}
check('default upper',layers.holding==='upper');
check('holding cannot replace whole body',layerSettings({holding:'full'}).holding==='upper');
check('arms supported',layerSettings({holding:'arms'}).holding==='arms');
check('loop default',playbackRule({},'holding').mode==='loop');
let a=step();check('idle + holding',a.state==='idle'&&a.overlay.event==='holding'&&a.overlay.rule.mode==='loop');const serial=a.overlay.serial;
a=step({action:'move',inputX:1},.1);check('walk + holding phase stable',a.state==='walk'&&a.overlay.serial===serial);const walkKey=a.baseKey;
a=step({action:'charge',actionSerial:1,inputX:1},.1);check('charge overrides holding without base restart',a.overlay.event==='charge'&&a.baseKey===walkKey);
a=step({action:'throw',actionSerial:2,held:'',inputX:1},.1);check('throw overrides holding with walk intact',a.overlay.event==='throw'&&a.baseKey===walkKey);
a=step({action:'move',actionSerial:2,held:'',inputX:1},.4);check('throw visual tail',a.overlay.event==='throw');
a=step({action:'move',actionSerial:2,held:'',inputX:1},.61);check('release ends all layers',!a.overlay);
tr.reset();a=step({action:'pickup',actionSerial:3});check('pickup full body first',a.state==='pickup'&&!a.overlay);a=step({actionSerial:3},.3);check('pickup tail suppresses holding',a.state==='pickup'&&!a.overlay);a=step({actionSerial:3},.71);check('holding starts after pickup clip',a.state==='idle'&&a.overlay.event==='holding');
tr.reset();const masked=layerSettings({pickup:'arms'});a=step({action:'pickup',actionSerial:4},0,masked);check('masked pickup priority',a.overlay.event==='pickup');a=step({actionSerial:4},.3,masked);check('masked pickup tail priority',a.overlay.event==='pickup');a=step({actionSerial:4},.71,masked);check('holding resumes after masked pickup',a.overlay.event==='holding');
tr.reset();check('holding during jump',step({grounded:false,vy:3}).state==='jump'&&step({grounded:false,vy:3}).overlay.event==='holding');check('holding during fall',step({grounded:false,vy:-1}).state==='fall'&&step({grounded:false,vy:-1}).overlay.event==='holding');
check('KO overrides holding',step({hp:0,action:'death'}).clear&&!step({hp:0,action:'death'}).overlay);
check('no held no holding',!step({held:''}).overlay);
tr.reset();const missing={...clips};delete missing.RB_slot_holding;check('missing slot preserves idle',step({},0,layers,missing).state==='idle'&&!step({},0,layers,missing).overlay);
check('interact full body overrides holding',step({action:'interact'}).state==='interact'&&!step({action:'interact'}).overlay);
console.log(count+' holding checks passed');
