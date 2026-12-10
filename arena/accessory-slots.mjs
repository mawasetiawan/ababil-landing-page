// Accessory slots and compatibility. Saved legacy IDs remain stable.
export const ACCESSORY_SLOTS=['accessory_head','accessory_hands','accessory_body','accessory_legs'];
export const SIDE_SLOTS=['accessory_head','accessory_hands','accessory_legs'];
export const SIDE_OPTIONS=['original','left','right','both'];
export function accessorySlot(entry){if(entry.slot!=='accessory')return entry.slot;const name=String(entry.name||'')+' '+String(entry.url||'');if(/watch|bracelet|wrist|jam[- _]tangan|glove|ring[- _]finger/i.test(name))return 'accessory_hands';if(/ankle|anklet|shoe|foot|kaki/i.test(name))return 'accessory_legs';if(/glasses|kaca[- _]mata|earring|ear[- _]|hat|cap|head/i.test(name))return 'accessory_head';return 'accessory_body'}
export function sideOfBone(name){const n=String(name).replace(/^.*[|:]/,'').replace(/_\d+$/,'');if(/^left/i.test(n)||/(?:[_.-]L|[_.-]left)$/i.test(n))return 'left';if(/^right/i.test(n)||/(?:[_.-]R|[_.-]right)$/i.test(n))return 'right';return ''}
export function oppositeBoneKey(name){const n=String(name).replace(/^.*[|:]/,'').replace(/_\d+$/,'');const side=sideOfBone(n);if(!side)return null;const other=/^(left|right)/i.test(n)?n.replace(/^(left|right)/i,side==='left'?'right':'left'):n.replace(/([_.-])(left|right|l|r)$/i,(_,sep,s)=>sep+(s.length===1?(side==='left'?'r':'l'):(side==='left'?'right':'left')));return other.replace(/[^a-z0-9]/gi,'').toLowerCase()}
export function mirrorChoices(choice,source='left'){return choice==='both'?[false,true]:choice==='left'||choice==='right'?[choice!==source]:[false]}
