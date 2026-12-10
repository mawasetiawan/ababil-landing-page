// Read-only diagnostic reports. No auth, chat, player IDs, or raw settings stored.
export function isLowerBone(name){return /^(hips|pelvis|left(upleg|leg|foot|toebase)|right(upleg|leg|foot|toebase))/.test(String(name).replace(/_\d+$/,'').replace(/[^a-z0-9]/gi,'').toLowerCase())}
export function describeClips(clips,bones){
 const known=new Set(bones);
 return Object.entries(clips||{}).map(([name,action])=>{const c=action.getClip(),tracks=c.tracks.filter(t=>t.name.endsWith('.quaternion')),names=tracks.map(t=>t.name.slice(0,-11)),lower=tracks.filter(t=>isLowerBone(t.name.slice(0,-11))),animated=lower.filter(t=>{const v=t.values;for(let i=4;i<v.length;i+=4){const dot=Math.abs(v[0]*v[i]+v[1]*v[i+1]+v[2]*v[i+2]+v[3]*v[i+3]);if(dot<.99999)return true}return false});return {name,duration:c.duration,tracks:c.tracks.length,rotationTracks:tracks.length,lowerTracks:lower.length,animatedLowerTracks:animated.length,unknownBones:names.filter(n=>!known.has(n))}})
}
export function createTrace(limit=300,interval=100){
 let rows=[],last=-Infinity,epoch=null;
 function push(sample,t,e){if(e!==epoch){rows=[];last=-Infinity;epoch=e}if(t-last<interval)return false;last=t;rows.push({...sample,t});if(rows.length>limit)rows.shift();return true}
 return {push,clear(){rows=[];last=-Infinity},get rows(){return rows.slice()},get latest(){return rows.at(-1)||null},get last(){return last}}
}
export function inspectTrace({samples=[],rig=null,slots=[],config={},network={}}){
 const checks=[],add=(level,area,message)=>checks.push({level,area,message});
 if(!rig||rig.status!=='ready')add('warn','Rig',rig?.error||'Avatar belum dimuat; masuk game untuk verifikasi runtime.');
 else {add('ok','Rig',rig.bones.length+' bones · '+rig.skinnedMeshes+' skinned meshes');for(const w of rig.warnings||[])add('warn','Rig',w);for(const [k,v] of Object.entries(rig.fallbacks||{}))add('warn','Rig','Fallback '+k+': '+v);if(!rig.bones.some(n=>/^Hips(?:_|$)/i.test(n)))add('warn','Rig','Hips reference tidak ditemukan');for(const c of rig.clips||[]){if(c.unknownBones.length)add('warn','Animation',c.name+' unresolved rotation bones: '+c.unknownBones.join(', '));if(/RB_slot_(walk|run|move)$/.test(c.name)&&!c.animatedLowerTracks)add('warn','Animation',c.name+' tidak memiliki perubahan rotasi kaki')}} 
 for(const slot of ['idle','walk','run','jump','fall','land','charge','throw','hit','pickup','interact','death'])if(!slots.includes(slot))add(['land','hit','pickup'].includes(slot)?'info':'warn','Assets',slot+' belum memiliki slot GitHub; fallback dapat digunakan');
 if(config.layers?.throw==='full')add('warn','Animation','Throw disetel Full Body; Walk/Run memang digantikan. Pilih Upper Body atau Arms Only.');
 const moving=samples.filter(s=>s.action==='throw'&&s.grounded&&s.inputMagnitude>.05&&s.hp>0);
 if(moving.length){const bad=moving.filter(s=>!['walk','run','move','land'].includes(s.baseState)||!s.overlay||s.overlay.event!=='throw');add(bad.length?'warn':'ok','Throw',bad.length?bad.length+'/'+moving.length+' sample Throw bergerak tanpa base locomotion + overlay yang sesuai.':'Throw bergerak: base locomotion dan overlay terdeteksi pada '+moving.length+' sample.')}
 else add('info','Throw','Belum ada sample Throw sambil bergerak. Tutup Console, ulangi, lalu buka laporan.');
 const last=samples.at(-1);if(last){if(last.grounded&&last.y>.05)add('warn','Physics','Grounded tetapi posisi Y > 0.05');if(last.baseState==='fall'&&last.grounded)add('warn','Physics','Fall aktif ketika grounded');if(last.hp<=0&&last.baseState!=='death')add('warn','Animation','HP habis tetapi state bukan Death');if(last.baseClip&&last.baseRate<=0)add('warn','Animation','Playback rate tidak positif');if(last.snapshotAgeMs>500&&!network.local)add('warn','Network','Snapshot terlambat >500 ms');if(last.fps!=null&&last.fps<25)add('warn','Performance','FPS di bawah 25');if(last.inputMagnitude>.05&&last.grounded&&last.action!=='interact'&&last.hp>0&&last.speedMps!=null&&last.speedMps<.05)add('info','Movement','Input bergerak tetapi sample terakhir hampir diam (mungkin batas arena atau awal gerakan).')}
 if(!checks.some(c=>c.level==='warn'))add('ok','Summary','Tidak ditemukan anomali pada pemeriksaan yang tersedia; bukan jaminan semua sistem bebas bug.');
 return checks
}
export function makeReport(data){return {schema:'roundbox.troubleshoot/1',build:'0.3.14',createdAt:new Date().toISOString(),...data,checks:inspectTrace(data)}}
