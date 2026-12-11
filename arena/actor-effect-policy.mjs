import {activeEffect} from './actor-effects.mjs?v=0.3.44';
// Invisibility prevents target acquisition, not physical contact damage.
export function isTargetable(p,now){return !!p&&p.hp>0&&!activeEffect(p,'invisible',now)}
// NPCs may consume health-only items, including per-instance overrides.
export function canConsumeEffects(p,effects){if(p?.actorType!=='npc')return true;return effects?.health?.enabled===true&&!Object.entries(effects).some(([k,e])=>k!=='health'&&e?.enabled===true)}
