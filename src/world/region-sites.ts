import { farmSite } from './farm-site';
import { heightAt } from './land';
import { bridgeFloor, cave, market, observatory, overlook, regionFarms, stonebridge } from './valley-layout';

export const cottageSize = { width: 6.8, depth: 5.4, door: 1.52 };
export const grottoSize = { width: 5.5, depth: 9.0, door: 2.22 };
export const scopeSize = { width: 5.9, depth: 5.4, door: 1.44 };
export const supplies = {
  wood: { x: 41.1, z: 72.6 },
  stone: { x: 71.4, z: 105.9 },
};
export const encounters = {
  inheritance: {
    name: 'Read the inheritance letter',
    x: farmSite.x + 0.48,
    z: farmSite.z + 1.12,
    radius: 2.05,
  },
  northChart: { name: 'Read the survey chart', x: overlook.x - 0.84, z: overlook.z + 1.4, radius: 2.25 },
  caveNote: { name: 'Read the grotto note', x: cave.x - 1.11, z: cave.z - 2.27, radius: 1.55 },
  dial: { name: 'Inspect the survey rings', x: cave.x + 0.65, z: cave.z - 2.64, radius: 1.56 },
  market: { name: 'Trade with the merchant', x: market.x, z: market.z + 2.01, radius: 2.6 },
  wood: { name: 'Gather larch logs', ...supplies.wood, radius: 2.45 },
  stone: { name: 'Gather limestone', ...supplies.stone, radius: 2.35 },
  observatory: { name: 'Inspect the observatory', x: observatory.x, z: observatory.z + 3.1, radius: 2.4 },
  larch: { name: 'Inspect Larchfold Farm', x: regionFarms[0].x, z: regionFarms[0].z + 3.5, radius: 2.55 },
  ridge: { name: 'Inspect High Meadow Farm', x: regionFarms[1].x, z: regionFarms[1].z + 3.5, radius: 2.55 },
  flock: { name: 'Tend the flock', x: 37.23, z: 32.68, radius: 1.75 },
  loom: {
    name: 'Use the Larchfold loom',
    x: regionFarms[0].x + 1.54,
    z: regionFarms[0].z - 0.61,
    radius: 1.52,
  },
} as const;
export type Encounter = keyof typeof encounters;

export function scopeFloor() {
  return heightAt(observatory.x, observatory.z) + 0.105;
}

function threshold(
  x: number,
  z: number,
  site: { x: number; z: number; floor: number },
  size: typeof cottageSize,
) {
  const across = Math.abs(x - site.x),
    length = z - site.z,
    w = size.width / 2,
    d = size.depth / 2;
  if (across > w + 0.23 || Math.abs(length) > d + 0.24) return null;
  if (across > w - 0.33 || length < -d + 0.31 || (length > d - 0.27 && across > size.door / 2 - 0.22))
    return undefined;
  return site.floor;
}

export function regionSurface(x: number, z: number, opened: (index: number) => boolean, repaired: boolean) {
  if (
    x >= stonebridge.west - 0.14 &&
    x <= stonebridge.east + 0.14 &&
    Math.abs(z - stonebridge.z) < stonebridge.halfWidth + 0.42
  )
    return Math.abs(z - stonebridge.z) < stonebridge.halfWidth - 0.24 ? bridgeFloor(x) : undefined;
  if (z > 53) {
    for (let i = 0; i < regionFarms.length; i++) {
      const site = regionFarms[i];
      const floor = threshold(x, z, site, cottageSize);
      if (floor === null) continue;
      if (!opened(i) || (Math.abs(x - site.x) > 2.05 && z < site.z + 1.28)) return undefined;
      return floor;
    }
    if (Math.abs(x - cave.x) < 6.9 && Math.abs(z - cave.z) < 7) {
      const across = x - cave.x,
        forward = z - cave.z;
      if (forward >= 4.63) return null;
      if (forward < -4.18 || Math.abs(across) > (forward > 3.78 ? 0.91 : 2.49)) return undefined;
      if (forward > -3.6 && forward < -2.3 && Math.abs(across - 0.64) < 1.17) return undefined;
      if (forward > -3.1 && forward < -1.92 && Math.abs(across + 1.59) < 0.67) return undefined;
      return cave.floor;
    }
    if (Math.abs(x - market.x) < 3.05 && z > market.z - 2.4 && z < market.z - 0.73) return undefined;
  }
  if (z < -143 && x > 50.8 && x < 61) {
    const floor = threshold(x, z, { ...observatory, floor: scopeFloor() }, scopeSize);
    if (floor !== null) {
      if (
        !repaired ||
        (x < observatory.x - 1.28 && Math.abs(z - observatory.z + 1.3) < 0.86) ||
        (Math.abs(x - observatory.x) < 0.61 && Math.abs(z - observatory.z + 1.54) < 0.69)
      )
        return undefined;
      return floor;
    }
  }
  return null;
}

export function regionRoof(x: number, z: number) {
  if (z > 55) {
    for (const site of regionFarms)
      if (Math.abs(x - site.x) < 3.9 && Math.abs(z - site.z) < 3.4) return site.floor + 5.25;
    if (Math.abs(x - cave.x) < 6.4 && Math.abs(z - cave.z) < 5.5) return cave.floor + 5.1;
    if (Math.abs(x - market.x) < 4.0 && Math.abs(z - market.z) < 2.7) return market.floor + 3.6;
  }
  if (Math.abs(x - observatory.x) < 3.65 && Math.abs(z - observatory.z) < 3.7) return scopeFloor() + 6.25;
  return -Infinity;
}
