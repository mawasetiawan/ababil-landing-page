// Host captures exact clip duration / configured rate once per round.
import {refreshLibrary,repositoryAnimationSlots,repositoryAnimationCatalog} from './asset-library.mjs?v=0.3.29';
import {playbackSettings,playbackRule} from './animation-playback.mjs?v=0.3.21';
export function reactionTiming(duration,rate=1){
 if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(rate)||rate<=0)return null;
 return {ms:Math.ceil(duration/rate*1000),rate};
}
export async function resolveReactionTiming(cfg){
 // Use the same cached verified inventory as avatar loading if GitHub is unavailable.
 try{await refreshLibrary(true)}catch(e){console.warn('Roundbox reaction inventory refresh:',e)}
 const slot=repositoryAnimationSlots().hit_reaction;if(!slot)return null;
 const {loadGLB}=await import('./avatar.mjs?v=0.3.30'),g=await loadGLB(slot.glb),clip=g?.animations.find(c=>c.name===slot.clip);
 const timing=reactionTiming(clip?.duration,playbackRule(playbackSettings(cfg.animationPlayback),'hit_reaction').rate);
 if(!timing)throw Error('Hit Reaction clip invalid; publish a valid Action in Blender.');
 return timing
}

// Only consecutive published attack stages participate.
export async function resolveAttackCombo(cfg){try{await refreshLibrary(true)}catch(e){console.warn('Roundbox attack inventory:',e)}const published=repositoryAnimationSlots(),catalog=repositoryAnimationCatalog().filter(s=>s.event==='attack'&&s.order).sort((a,b)=>a.order-b.order),out=[],{loadGLB}=await import('./avatar.mjs?v=0.3.30');const playback=playbackSettings(cfg.animationPlayback);for(const row of catalog){if(row.order!==out.length+1)break;const asset=published[row.id];if(!asset)break;const g=await loadGLB(asset.glb),clip=g?.animations.find(c=>c.name===asset.clip),t=reactionTiming(clip?.duration,playbackRule(playback,row.id).rate);if(!t)throw Error(row.label+' animation invalid; publish a valid Action.');out.push({slot:row.id,...t})}if(!out.length&&cfg.modelUrl&&cfg.hitClip){try{const g=await loadGLB(cfg.modelUrl),clip=g?.animations.find(c=>c.name===cfg.hitClip),t=reactionTiming(clip?.duration,playbackRule(playback,'hit').rate);if(t)out.push({slot:'hit',...t})}catch(e){console.warn('Legacy attack timing:',e)}}return out.length?out:null}
