export const CONSUME_FX_PRESETS=['auto','healing','speed','jump','invisible','flight','magic','none'];
export const CONSUME_FX_COLORS={healing:'#68ff9b',speed:'#ffce63',jump:'#62d7ff',invisible:'#bdc7e8',flight:'#a9adff',magic:'#df8aff'};
export function consumeFxPreset(v){return CONSUME_FX_PRESETS.includes(v)?v:'auto'}
export function resolveConsumeFx(def){const p=consumeFxPreset(def?.consumeFx);if(p!=='auto')return p;const e=def?.effects||{};for(const [key,value] of [['invisible','invisible'],['flight','flight'],['health','healing'],['speed','speed'],['jump','jump']])if(e[key]?.enabled===true)return value;return 'magic'}
export function triggerConsumeFx(actor,def,c,now){const preset=resolveConsumeFx(def);if(preset==='none'){delete actor.consumeFx;return}actor.consumeFx={preset,at:now,until:now+1000*c.consumeFxDuration}}
export const consumeColorKey=p=>'consumeFxColor'+p[0].toUpperCase()+p.slice(1);
export function consumeFxColor(p,c){const v=c?.[consumeColorKey(p)];return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:CONSUME_FX_COLORS[p]||CONSUME_FX_COLORS.magic}
