import assert from 'node:assert/strict';
import {cleanDependencies} from '../asset-dependencies.mjs?v=0.3.57';
const sample={
  "rules": {
    "modelUrl": "assets/dead.glb",
    "masterMaterialAsset": "assets/dead.glb",
    "masterMaterialSlot": "old",
    "idleClip": "old",
    "avatarCatalog": "[{\"id\":\"a\",\"url\":\"assets/dead.glb\"},{\"id\":\"b\",\"url\":\"assets/live.glb\"}]",
    "assetBindings": "{\"a\":\"assets/dead.glb\",\"b\":\"assets/live.glb\"}",
    "worldLayout": "{\"actors\":[{\"id\":\"scene\",\"type\":\"scene\",\"visual\":\"assets/dead.glb\",\"collision\":\"mesh\",\"position\":[1,2,3]},{\"id\":\"item\",\"type\":\"item\",\"itemOverrides\":{\"visual\":\"assets/dead.glb\",\"damage\":32}},{\"id\":\"npc\",\"ai\":{\"parts\":{\"hair\":\"a\",\"hair_side\":\"left\",\"body\":\"b\"}}}],\"definitions\":[{\"id\":\"d\",\"visual\":\"assets/dead.glb\",\"damage\":15}],\"smartMaterials\":{\"assets\":{\"assets/dead.glb\":{\"a\":1},\"assets/live.glb\":{\"b\":2}}}}"
  },
  "thumbnail": "assets/dead.glb",
  "loading": {
    "images": [
      "assets/dead.glb",
      "assets/live.glb"
    ]
  },
  "hud": null,
  "revision": 5
};
const missing=v=>v==='assets/dead.glb',out=cleanDependencies(sample,missing).value,wd=JSON.parse(out.rules.worldLayout);
assert.equal(out.rules.modelUrl,'');assert.equal(out.rules.masterMaterialSlot,'');assert.equal(out.rules.idleClip,'');assert.equal(JSON.parse(out.rules.avatarCatalog).length,1);assert.equal(wd.actors[0].collision,'off');assert.deepEqual(wd.actors[0].position,[1,2,3]);assert.equal(wd.actors[1].itemOverrides.damage,32);assert.equal(wd.actors[1].itemOverrides.visual,'');assert.equal(wd.actors[2].ai.parts.hair,undefined);assert.equal(wd.actors[2].ai.parts.body,'b');assert.equal(wd.definitions[0].damage,15);assert.equal(out.revision,5);assert.equal(cleanDependencies(out,missing).changes.length,0);assert.equal(sample.rules.modelUrl,'assets/dead.glb');console.log('Asset dependency checks passed');
