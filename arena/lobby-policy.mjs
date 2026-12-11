// Pre-match player consent is separate from the map asset-loading barrier.
export function allJoinersReady(meta){return !!meta&&meta.phase==='waiting'&&!!meta.members?.[meta.host]&&Object.entries(meta.members).every(([id,p])=>id===meta.host||p.ready===true)}
export function lobbyMembers(meta){return Object.entries(meta?.members||{}).sort(([a],[b])=>a===meta.host?-1:b===meta.host?1:0)}
export function resetLobbyReadiness(members){return Object.fromEntries(Object.entries(members||{}).map(([id,p])=>[id,{...p,ready:false}]))}
// Vertical orbital adaptation of the supplied CircularCarousel: angle, depth and fade.
export const CAROUSEL_DURATION=650;
export function wrapCarouselIndex(index,total){return total>0?((index%total)+total)%total:0}
export function carouselOffset(index,selected,total=0,direction=1){let d=index-selected;if(total>0){d=wrapCarouselIndex(d+total/2,total)-total/2;if(d===-total/2&&direction<0)d=-d}return d}
const bound=(x,a,b)=>Math.max(a,Math.min(b,x));
export function orbitalPose(d){const a=Math.abs(d),angle=bound(d,-2.65,2.65)*Math.PI/5,opacity=Math.max(.3,1-a/3*.7)*bound((2.65-a)/.65,0,1);return {offset:d,x:Math.cos(angle)-1,y:Math.sin(angle),scale:Math.max(.65,1-a/3*.3),opacity,z:Math.max(0,Math.round(100-a*20)),visible:opacity>0}}
export function carouselPose(index,selected,total=0,direction=1){return orbitalPose(carouselOffset(index,selected,total,direction))}
// Invert the reference cubic-bezier(.22,1,.36,1) to obtain an eased timeline.
export function carouselEase(t){if(t<=0)return 0;if(t>=1)return 1;let lo=0,hi=1;for(let i=0;i<20;i++){const u=(lo+hi)/2,v=1-u,x=3*v*v*u*.22+3*v*u*u*.36+u*u*u;if(x<t)lo=u;else hi=u}const u=(lo+hi)/2,v=1-u;return 3*v*v*u+3*v*u*u+u*u*u}
export function carouselTween(from,to,t,direction){if(t<=0)return from;if(t>=1)return to;const d=to.offset-from.offset,lerp=(a,b,u)=>a+(b-a)*u;
 // A wrapped card exits at its current side and returns from the opposite side.
 // This avoids a visible jump/crossing through the selected card even with 2–4 maps.
 if(from.offset*to.offset<0&&d*direction>0){const first=t<.5,u=first?t*2:(t-.5)*2,start=first?from.offset:Math.sign(to.offset)*Math.max(2.65,Math.abs(to.offset)),end=first?Math.sign(from.offset)*Math.max(2.65,Math.abs(from.offset)):to.offset,p=orbitalPose(lerp(start,end,u));p.opacity=Math.min(p.opacity,first?from.opacity*(1-u):to.opacity*u);p.visible=p.opacity>.001;return p}
 const p=orbitalPose(lerp(from.offset,to.offset,t));const start=orbitalPose(from.offset).opacity;p.opacity=bound(p.opacity+(from.opacity-start)*(1-t),0,1);p.visible=p.opacity>.001;return p
}
export function chatPosition(x,width,viewport,padding=18){const half=Math.min(width/2,Math.max(0,viewport/2-padding));return Math.max(padding+half,Math.min(viewport-padding-half,viewport*Math.max(0,Math.min(1,x))))}
export function chatHeight(height,viewport){return Math.max(80,Math.min(Math.max(80,viewport*.62),Math.round(height)))}
