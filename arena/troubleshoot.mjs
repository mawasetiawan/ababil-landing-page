// Read-only diagnostic reports. No auth, chat, player IDs, or raw settings stored.
export function isLowerBone(name){return /^(left|right)(upleg|leg|foot|toebase)/.test(String(name).replace(/_\d+$/,'').replace(/[^a-z0-9]/gi,'').toLowerCase())}
export function describeClips(clips,bones){
 const known=new Set(bones);
 return Object.entries(clips||{}).map(([name,action])=>{const c=action.getClip(),tracks=c.tracks.filter(t=>t.name.endsWith('.quaternion')),names=tracks.map(t=>t.name.slice(0,-11)),lower=tracks.filter(t=>isLowerBone(t.name.slice(0,-11))),animated=lower.filter(t=>{const v=t.values;for(let i=4;i<v.length;i+=4){const dot=Math.abs(v[0]*v[i]+v[1]*v[i+1]+v[2]*v[i+2]+v[3]*v[i+3]);if(dot<.99999)return true}return false});return {name,duration:c.duration,tracks:c.tracks.length,rotationTracks:tracks.length,lowerTracks:lower.length,animatedLowerTracks:animated.length,unknownBones:names.filter(n=>!known.has(n))}})
}
export function createTrace(limit=300,interval=100){
 let rows=[],last=-Infinity,epoch=null;
 function push(sample,t,e){if(e!==epoch){rows=[];last=-Infinity;epoch=e}if(t-last<interval)return false;last=t;rows.push({...sample,t});if(rows.length>limit)rows.shift();return true}
 return {push,clear(){rows=[];last=-Infinity},get rows(){return rows.slice()},get latest(){return rows.at(-1)||null},get last(){return last}}
}
export function inspectTrace({samples=[],rig=null,slots=[],config={},network={},assetScan=null}){
 const checks=[],add=(level,area,message)=>checks.push({level,area,message});
 if(!rig||rig.status!=='ready')add('warn','Rig',rig?.error||'Avatar belum dimuat; masuk game untuk verifikasi runtime.');
 else {add('ok','Rig',rig.bones.length+' bones · '+rig.skinnedMeshes+' skinned meshes');for(const w of rig.warnings||[])add('warn','Rig',w);for(const [k,v] of Object.entries(rig.fallbacks||{}))add('warn','Rig','Fallback '+k+': '+v);if(!rig.bones.some(n=>/^Hips(?:_|$)/i.test(n)))add('warn','Rig','Hips reference tidak ditemukan');for(const c of rig.clips||[]){if(c.unknownBones.length)add('warn','Animation',c.name+' unresolved rotation bones: '+c.unknownBones.join(', '));if(/RB_slot_(walk|run|move)$/.test(c.name)&&!c.animatedLowerTracks)add('warn','Animation',c.name+' tidak memiliki perubahan rotasi kaki')}} 
 for(const slot of ['idle','walk','run','jump','fall','land','charge','throw','hit','pickup','interact','death','holding','holding_small','holding_heavy','hit_reaction'])if(!slots.includes(slot))add(['land','hit','pickup','holding','holding_small','holding_heavy','hit_reaction'].includes(slot)?'info':'warn','Assets',slot+' belum memiliki slot GitHub; fallback dapat digunakan');
 if(config.layers?.throw==='full')add('warn','Animation','Throw disetel Full Body; Walk/Run memang digantikan. Pilih Upper Body atau Arms Only.');
 const moving=samples.filter(s=>s.action==='throw'&&s.grounded&&s.inputMagnitude>.05&&s.hp>0);
 if(moving.length){const bad=moving.filter(s=>!['walk','run','move','land'].includes(s.baseState)||!s.overlay||s.overlay.event!=='throw');add(bad.length?'warn':'ok','Throw',bad.length?bad.length+'/'+moving.length+' sample Throw bergerak tanpa base locomotion + overlay yang sesuai.':'Throw bergerak: base locomotion dan overlay terdeteksi pada '+moving.length+' sample.')}
 else add('info','Throw','Belum ada sample Throw sambil bergerak. Tutup Console, ulangi, lalu buka laporan.');
 const missingOverlay=moving.filter(s=>Array.isArray(s.overlayMixer)&&s.overlay?.event==='throw'&&!s.overlayMixer.some(m=>m.event==='throw'&&m.trackCount>0));if(missingOverlay.length)add('warn','Mixer',missingOverlay.length+' sample memiliki rencana Throw tetapi tidak ada track overlay yang diterapkan. Periksa bone mask dan source clip.');
 const legSamples=moving.filter(s=>s.legDeltaDeg!=null&&s.baseClip&&['walk','run','move'].includes(s.baseState));
 if(legSamples.length>=4){const movingLegs=legSamples.filter(s=>s.legDeltaDeg>.05).length;add(movingLegs?'ok':'warn','Rig motion',movingLegs?'Rotasi lower-body berubah pada '+movingLegs+'/'+legSamples.length+' sample Throw.':'Lower-body tidak berubah pada '+legSamples.length+' sample Throw bergerak; periksa track, mixer dan rate.')}
 const scan=assetScan;if(scan){if(!scan.reference||scan.referenceError)add('warn','Assets','Reference Body tidak dapat diperiksa: '+(scan.referenceError||'missing'));for(const row of scan.avatar||[]){if(row.status!=='ok')add('warn','Rig',row.slot+' · '+(row.error||row.differences?.map(d=>d.bone+' ('+d.reason+')').join(', ')||row.status));}for(const row of scan.animations||[]){if(row.status!=='ok')add('warn','Animation',row.slot+' · '+(row.error||row.status))}add('info','Assets','Scan: '+(scan.avatar||[]).length+' avatar · '+(scan.animations||[]).length+' animation slots')}

 const reactions=samples.filter(s=>s.action==='hit_reaction'&&s.hp>0);if(reactions.length){const bad=reactions.filter(s=>!s.movementLocked||s.baseState!=='hit_reaction'||s.overlay);add(bad.length?'warn':'ok','Hit Reaction',bad.length?bad.length+' samples without full-body lock.':'Full-body reaction + movement lock detected on '+reactions.length+' samples.')}const last=samples.at(-1);if(last){if(last.grounded&&last.y>.05)add('warn','Physics','Grounded tetapi posisi Y > 0.05');if(last.baseState==='fall'&&last.grounded)add('warn','Physics','Fall aktif ketika grounded');if(last.hp<=0&&last.baseState!=='death')add('warn','Animation','HP habis tetapi state bukan Death');if(last.baseClip&&last.baseRate<=0)add('warn','Animation','Playback rate tidak positif');if(last.snapshotAgeMs>500&&!network.local)add('warn','Network','Snapshot terlambat >500 ms');if(last.fps!=null&&last.fps<25)add('warn','Performance','FPS di bawah 25');if(last.inputMagnitude>.05&&last.grounded&&!last.movementLocked&&last.action!=='interact'&&last.hp>0&&last.speedMps!=null&&last.speedMps<.05)add('info','Movement','Input bergerak tetapi sample terakhir hampir diam (mungkin batas arena atau awal gerakan).')}
 if(!checks.some(c=>c.level==='warn'))add('ok','Summary','Tidak ditemukan anomali pada pemeriksaan yang tersedia; bukan jaminan semua sistem bebas bug.');
 return checks
}
export function makeReport(data){return {schema:'roundbox.troubleshoot/1',build:'0.3.18',createdAt:new Date().toISOString(),...data,checks:inspectTrace(data)}}

export function mountTroubleshoot(section,{snapshot,scan,clearAndPlay}){
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
 const button=(label,fn)=>{const e=el('button','rb3-button',label);e.type='button';e.onclick=fn;return e};
 let report=null,assetScan=null;
 section.append(el('h4',null,'Troubleshoot'),el('p','rb3-status','Read-only · 30 detik terakhir gameplay (10 Hz). Ulangi masalah, buka Console, lalu Refresh report. Scan GitHub memeriksa bind matrix dan animation clip. Tidak ada perubahan aset atau rules.'));
 const controls=el('div','rb3-dev-field'),status=el('p','rb3-status'),overview=el('div','rb3-catalog-list'),results=el('div','rb3-catalog-list');
 function refresh(){report=makeReport({...snapshot(),assetScan});overview.replaceChildren();const s=report.samples?.at(-1),m=s?.overlay;const lines=s?[
 ['Action / base',s.action+' → '+s.baseState],['Base clip',s.baseClip||'—'],['Overlay',m?m.event+' · '+m.mask:'None'],['Overlay mixer',(s.overlayMixer||[]).map(a=>a.event+' · '+a.trackCount+' tracks · '+a.weight.toFixed(2)+'w · '+a.time.toFixed(2)+'s').join(' / ')||'None'],['Playback',s.baseMode+' · '+(s.baseRate??'—')+'× · t '+Number(s.baseTime||0).toFixed(2)+' s'],['Speed actual / expected',(s.speedMps==null?'—':s.speedMps.toFixed(2))+' / '+Number(s.expectedSpeedMps||0).toFixed(2)+' m/s'],['Ground / velocity',(s.grounded?'Grounded':'Air')+' · '+Number(s.verticalVelocity||0).toFixed(2)+' m/s'],['Leg change',s.legDeltaDeg==null?'—':s.legDeltaDeg.toFixed(2)+'° / sample'],['FPS / snapshot',String(s.fps??'—')+' FPS · '+s.snapshotAgeMs+' ms'],['Prediction error',Number(s.predictionError||0).toFixed(3)+' m']
 ]:[['Runtime','Masuk game untuk merekam sample']];for(const [k,v] of lines){const row=el('div','rb3-dev-field-head');row.append(el('span',null,k),el('small',null,v));overview.append(row)}
 results.replaceChildren(el('h4',null,'Checks · '+report.checks.length));for(const c of report.checks){const row=el('p','rb3-status',(c.level==='ok'?'✓ ':c.level==='warn'?'⚠ ':'· ')+c.area+' — '+c.message);if(c.level==='warn')row.style.color='#e5b773';results.append(row)}
 status.textContent=report.samples.length+' samples · '+report.checks.filter(x=>x.level==='warn').length+' warnings';return report
 }
 const scanBtn=button('Scan GitHub assets',async()=>{scanBtn.disabled=true;status.textContent='Checking published GLB assets…';try{assetScan=await scan();refresh()}catch(e){status.textContent='Scan gagal: '+e.message}finally{scanBtn.disabled=false}});
 const copy=button('Copy JSON',async()=>{try{const data=JSON.stringify(report||refresh(),null,2);await navigator.clipboard.writeText(data);status.textContent='Report copied'}catch(e){status.textContent='Copy gagal; gunakan Download JSON.'}});
 const download=button('Download JSON',()=>{const data=JSON.stringify(report||refresh(),null,2),url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=el('a');a.href=url;a.download='roundbox-troubleshoot-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 controls.append(button('Refresh report',refresh),button('Clear trace & play',clearAndPlay),scanBtn,copy,download);section.append(controls,status,overview,results);refresh();return {refresh}
}
