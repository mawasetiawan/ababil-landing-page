// Global audio balance; personal player levels remain independent multipliers.
export const MIX_KEYS=['master','UI','Movement','Gameplay','Match','bgm','menu','gameplay'];
const gain=(v)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):1;
export function normalizeAudioMix(value){let v=value;if(typeof v==='string')try{v=JSON.parse(v)}catch{v={}}if(!v||typeof v!=='object'||Array.isArray(v))v={};const m=Object.fromEntries(MIX_KEYS.map(k=>[k,gain(v[k])]));m.muted=v.muted===true;m.bgmMuted=v.bgmMuted===true;m.slots={};if(v.slots&&typeof v.slots==='object'&&!Array.isArray(v.slots))for(const [k,x] of Object.entries(v.slots).slice(0,100))if(/^[a-zA-Z0-9_-]{1,40}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k))m.slots[k]=gain(x);return m}
export function encodeAudioMix(value){return JSON.stringify(normalizeAudioMix(value))}
export function globalSfxGain(m,group,slot){return m.muted?0:m.master*(m[group]??1)*(m.slots[slot]??1)}
export function globalMusicGain(m){return m.muted||m.bgmMuted?0:m.master*m.bgm}
