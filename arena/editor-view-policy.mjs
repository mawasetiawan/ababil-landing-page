// Local editor display preferences. Never serialized with world layout.
export const VIEW_CATEGORIES=[['scene','Scene Objects'],['spawn','Player Spawn'],['item','Items'],['npc','NPC'],['enemy','Enemy'],['ai_spawner','AI Spawner'],['route','Routes'],['road','Roads'],['area','Generated Areas']];
export const VIEW_HELPERS=[['grid','Grid'],['floor','Floor / boundaries'],['axisX','X axis'],['axisY','Y axis'],['axisZ','Z axis'],['origin','World origin'],['coordinates','XYZ coordinates'],['points','Route points'],['roadGuides','Road guides'],['outlines','Selection outline']];
export function normalizeViewPrefs(raw={}){
 const p={objects:raw?.objects!==false,labels:raw?.labels!==false,categories:{},helpers:{}};
 for(const [id] of VIEW_CATEGORIES)p.categories[id]={object:raw?.categories?.[id]?.object!==false,label:typeof raw?.categories?.[id]?.label==='boolean'?raw.categories[id].label:id!=='area'};
 for(const [id] of VIEW_HELPERS)p.helpers[id]=typeof raw?.helpers?.[id]==='boolean'?raw.helpers[id]:['grid','floor','points','roadGuides','outlines'].includes(id);
 return p;
}
export const objectShown=(p,id)=>p.objects&&p.categories[id]?.object!==false;
export const labelShown=(p,id)=>p.labels&&objectShown(p,id)&&p.categories[id]?.label!==false;
export const actorShown=(p,row)=>!!row&&(objectShown(p,row.type)||row.type==='route'&&row.road?.enabled&&objectShown(p,'road'));
export const floorShown=(p,layout)=>p.helpers.floor&&layout?.floorEnabled!==false;
// Choose a popup position in the available viewport, prioritizing no intersection
// with other controls; never change the source/sibling size or anchor.
export function placeToolPopup(bounds,anchor,obstacles,width,height,side='down'){
 const gap=5,W=Math.max(0,bounds.width),H=Math.max(0,bounds.height),w=Math.min(width,W),h=Math.min(height,H);
 const clamp=(v,min,max)=>Math.min(Math.max(v,min),Math.max(min,max));
 const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
 const positions={down:[anchor.x,anchor.y+anchor.h+gap],downEnd:[anchor.x+anchor.w-w,anchor.y+anchor.h+gap],right:[anchor.x+anchor.w+gap,anchor.y],left:[anchor.x-w-gap,anchor.y],up:[anchor.x,anchor.y-h-gap],upEnd:[anchor.x+anchor.w-w,anchor.y-h-gap]};
 const order=side==='left'?['left','downEnd','upEnd','right','down','up']:side==='right'?['right','down','up','left','downEnd','upEnd']:side==='end'?['downEnd','left','upEnd','down','right','up']:['down','right','left','downEnd','up','upEnd'];
 let best=null;for(const [rank,key] of order.entries()){const [x,y]=positions[key],b={x:clamp(x,0,W-w),y:clamp(y,0,H-h),w,h};const score=obstacles.concat(anchor).reduce((s,o)=>s+overlap(b,o),0)*100+Math.abs(b.x-x)+Math.abs(b.y-y)+rank;if(!best||score<best.score)best={...b,score}}
 if(best.score<100)return best;
 // A tall popup can scroll instead of covering another panel. Search free rectangles
 // bounded by nearby controls, keeping the source anchor and every sibling fixed.
 const all=obstacles.concat(anchor),xs=new Set([0,W-w,anchor.x,anchor.x+anchor.w-w]);for(const o of all){xs.add(o.x-w-gap);xs.add(o.x+o.w+gap)}
 let free=null;for(const rawX of xs){const x=clamp(rawX,0,W-w),cross=all.filter(o=>o.x<x+w&&o.x+o.w>x).map(o=>[Math.max(0,o.y-gap),Math.min(H,o.y+o.h+gap)]).sort((a,b)=>a[0]-b[0]);let y=0;const spans=[];for(const [lo,hi] of cross){if(lo>y)spans.push([y,lo]);y=Math.max(y,hi)}if(y<H)spans.push([y,H]);for(const [lo,hi] of spans){const height=Math.min(h,hi-lo);if(height<Math.min(h,75))continue;const top=clamp(anchor.y+anchor.h+gap,lo,hi-height),score=(h-height)*2+Math.abs(x-anchor.x)+Math.abs(top-anchor.y-anchor.h-gap);if(!free||score<free.score)free={x,y:top,w,h:height,score}}}
 return free||best;
}
