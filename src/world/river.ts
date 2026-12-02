import * as T from 'three';
import { addDeadfall, addStoneLandmarks, makeStones } from './river/scenery';
import { makeWater, type RiverQuality } from './river/water';
import { bakeCascadeClearance } from './river/cascade-clearance';

export function createRiver(seed: number) {
  const group = new T.Group();
  group.name = 'River and survey trail';
  let state = (seed ^ 0x7d3bff9a) >>> 0;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const {wakes,boulders,gravelMesh,footprints} = makeStones(random,group);
  addDeadfall(random,group);
  const sill = addStoneLandmarks(group);
  const water = makeWater(wakes, bakeCascadeClearance([sill, ...boulders]));
  group.add(water.mesh,water.sheets);
  return {
    group, footprints, ripples: water.ripples,
    update(time: number, camera: T.Camera) {
      water.update(time);
      gravelMesh.visible = camera.position.y < 65;
    },
    setQuality(q: RiverQuality) {
      water.setQuality(q);
      gravelMesh.count = Math.floor(gravelMesh.instanceMatrix.count * (q === 'low' ? .44 : q === 'medium' ? .76 : 1));
    },
    setSun: water.setSun,
    dispose: water.dispose,
  };
}
