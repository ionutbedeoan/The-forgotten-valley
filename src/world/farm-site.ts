// Coordinates in metres. The door faces world west and local +Z.
export const farmSite = {
  x: 34,
  z: 12,
  floor: 2.51,
  halfWidth: 4.3,
  halfDepth: 3.4,
  doorWidth: 1.25,
  doorHeight: 2.13,
  wall: 0.3,
} as const;

export function farmPathDistance(x: number, z: number) {
  return Math.hypot(x - Math.max(22.5, Math.min(30.65, x)), z - farmSite.z);
}

export function isFarmGroundCleared(x: number, z: number) {
  const { halfWidth, halfDepth } = farmSite;
  return (
    (Math.abs(x - farmSite.x) < halfDepth + 0.59 && Math.abs(z - farmSite.z) < halfWidth + 0.59) ||
    (x > 21.7 && x < 30.9 && farmPathDistance(x, z) < 0.67)
  );
}

export const furnishings = {
  hearth: { x: -2.96, z: -2.49, width: 1.88, depth: 1.22 },
  table: { x: 2.32, z: -0.85, width: 2.1, depth: 0.95 },
  bench: { x: 2.32, z: -0.02, width: 1.96, depth: 0.39 },
  wallBench: { x: -3.5, z: 1.32, width: 0.54, depth: 2.06 },
  chest: { x: -0.3, z: -2.75, width: 1.28, depth: 0.57 },
};

const eyeClearance = 0.24;
export const doorPassage = farmSite.doorWidth / 2 - eyeClearance;
export const exitThreshold = 3.87;
export const interiorArrivalZ = 1.74;

export function farmRoofAt(x: number, z: number) {
  const acrossSlope = Math.abs(x - farmSite.x);
  if (acrossSlope > 4.1 || Math.abs(z - farmSite.z) > 4.88) return -Infinity;
  return farmSite.floor + 6.46 - acrossSlope * 0.79;
}

export function roomAllows(x: number, z: number) {
  if (Math.abs(x) > farmSite.halfWidth - farmSite.wall / 2 - eyeClearance) return false;
  if (z < -farmSite.halfDepth + farmSite.wall / 2 + eyeClearance || z > exitThreshold + 0.14) return false;
  if (z > farmSite.halfDepth - farmSite.wall / 2 - eyeClearance && Math.abs(x) >= doorPassage) return false;
  const endOfDoor = farmSite.halfDepth - 0.13 - farmSite.doorWidth;
  if (x > 0.39 && x < 0.91 && z > endOfDoor - eyeClearance && z < farmSite.halfDepth + 0.1) return false;
  return !Object.values(furnishings).some(
    (item) =>
      Math.abs(x - item.x) < item.width / 2 + eyeClearance &&
      Math.abs(z - item.z) < item.depth / 2 + eyeClearance,
  );
}
