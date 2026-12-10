// Host captures exact clip duration / configured rate once per round.
import {refreshLibrary,repositoryAnimationSlots} from './asset-library.mjs?v=0.3.19';
import {playbackSettings,playbackRule} from './animation-playback.mjs?v=0.3.19';
export function reactionTiming(duration,rate=1){
 if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(rate)||rate<=0)return null;
 return {ms:Math.ceil(duration/rate*1000),rate};
}
export async function resolveReactionTiming(cfg){
 // Use the same cached verified inventory as avatar loading if GitHub is unavailable.
 try{await refreshLibrary(true)}catch(e){console.warn('Roundbox reaction inventory refresh:',e)}
 const slot=repositoryAnimationSlots().hit_reaction;if(!slot)return null;
 const {loadGLB}=await import('./avatar.mjs?v=0.3.19'),g=await loadGLB(slot.glb),clip=g?.animations.find(c=>c.name===slot.clip);
 const timing=reactionTiming(clip?.duration,playbackRule(playbackSettings(cfg.animationPlayback),'hit_reaction').rate);
 if(!timing)throw Error('Hit Reaction clip invalid; publish a valid Action in Blender.');
 return timing
}
