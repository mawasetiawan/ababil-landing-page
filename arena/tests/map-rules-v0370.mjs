import {settings,createWorld,tick} from '../core.mjs';
import {newMap,normalizeMap,beginLoading,activateLoadedWorld,rulesForWorld} from '../map-catalog.mjs';
let count=0;const check=(label,ok)=>{if(!ok)throw Error(label);count++};
const legacy=settings(),off=settings({timeTrial:false,koScoring:false,autoRespawn:false}),members={host:{name:'Host'}};
check('legacy defaults',legacy.timeTrial&&legacy.koScoring&&legacy.autoRespawn);check('flags',!off.timeTrial&&!off.koScoring&&!off.autoRespawn);
const timed=newMap('arena-timed','Timed',legacy),free=newMap('arena-free','Free',off);check('independent map rules',timed.rules.timeTrial&&!free.rules.timeTrial);check('serialization',normalizeMap(JSON.parse(JSON.stringify(free))).rules.autoRespawn===false);
for(const map of [timed,free]){const w=beginLoading(createWorld(members,map.rules,1000,'playing'),map);check('loading no deadline',w.endAt===0);check('ready gate blocks',!activateLoadedWorld(w,members,{},2000));check('ready starts',activateLoadedWorld(w,members,{host:{epoch:w.epoch,mapId:w.mapId}},2000));check('deadline',w.endAt===(map.rules.timeTrial?2000+map.rules.duration*1000:0));check('captured rules',rulesForWorld(w).koScoring===map.rules.koScoring);w.players={};w.items={};tick(w,{},map.rules,.05,999999);check('expiry',w.phase===(map.rules.timeTrial?'finished':'playing'))}
for(const cfg of [legacy,off]){const w=createWorld(members,cfg,1000,'playing');w.items={};Object.assign(w.players.host,{hp:0,deadUntil:1001,grounded:true,aiHome:{x:1,y:0,z:2}});tick(w,{},cfg,.05,2000);check('respawn',w.players.host.hp===(cfg.autoRespawn?cfg.health:0))}
console.log(count+' map rule checks passed');
