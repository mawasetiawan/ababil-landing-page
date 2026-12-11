// Pre-match player consent is separate from the map asset-loading barrier.
export function allJoinersReady(meta){return !!meta&&meta.phase==='waiting'&&!!meta.members?.[meta.host]&&Object.entries(meta.members).every(([id,p])=>id===meta.host||p.ready===true)}
export function lobbyMembers(meta){return Object.entries(meta?.members||{}).sort(([a],[b])=>a===meta.host?-1:b===meta.host?1:0)}
export function resetLobbyReadiness(members){return Object.fromEntries(Object.entries(members||{}).map(([id,p])=>[id,{...p,ready:false}]))}
export function carouselPose(index,selected){const d=index-selected,a=Math.abs(d);return {offset:d,scale:a===0?1:a===1?.78:.57,opacity:a<=2?1:0,z:Math.max(0,5-a),visible:a<=2}}
export function chatPosition(x,width,viewport,padding=18){const half=Math.min(width/2,Math.max(0,viewport/2-padding));return Math.max(padding+half,Math.min(viewport-padding-half,viewport*Math.max(0,Math.min(1,x))))}
export function chatHeight(height,viewport){return Math.max(80,Math.min(Math.max(80,viewport*.62),Math.round(height)))}
