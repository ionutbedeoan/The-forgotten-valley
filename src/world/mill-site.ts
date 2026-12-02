export const millSite = {
  name: 'The watermill',
  x: -19,
  z: -21.2,
  floor: 2.64,
  halfWidth: 3.65,
  halfDepth: 3.25,
  wall: 0.32,
  doorWidth: 1.4,
  doorHeight: 2.23,
  bridgeStart: -14,
  bridgeEnd: 8.2,
  bridgeHalfWidth: 1.31,
} as const;

export const millWheel = { x: -14.5, y: 1.72, z: -24.24, radius: 1.64 } as const;
export const millFlume = [
  [2.4, 3.464, -35.35],
  [-0.76, 3.43, -33.91],
  [-4.25, 3.405, -30.77],
  [-8.52, 3.374, -28.35],
  [-12.42, 3.327, -26.64],
  [millWheel.x, 3.277, -25.23],
] as const;

export function flumeClearance(x: number, z: number) {
  for (let i = 1; i < millFlume.length; i++) {
    const [ax, ay, az] = millFlume[i - 1];
    const [bx, by, bz] = millFlume[i];
    if (z < az || z > bz) continue;
    const f = (z - az) / (bz - az);
    return { distance: Math.abs(x - ax - (bx - ax) * f), floor: ay + (by - ay) * f - 0.22 };
  }
}

export const millArrivalZ = 26.1;
export const millExitZ = 27.01;
const clearance = 0.24;
export const millDoorPassage = millSite.doorWidth / 2 - clearance;

export const millObstacles = [
  { x: 2.15, z: 0.04, width: 2.01, depth: 2.58 },
  { x: -2.52, z: -1.92, width: 1.48, depth: 1.38 },
  { x: -2.83, z: 1.23, width: 0.8, depth: 1.72 },
];

export function millAllows(x: number, z: number) {
  const { halfWidth, halfDepth, wall } = millSite;
  const roomEdge = wall / 2 + clearance;
  if (z > millExitZ + 0.12 || z < -halfDepth + roomEdge) return false;
  if (z > halfDepth - 0.17 && z < halfDepth + 1.57 && x < -millDoorPassage) return false;
  if (z >= halfDepth + roomEdge) return Math.abs(x) < millSite.bridgeHalfWidth - 0.35;
  if (z > halfDepth - roomEdge) return Math.abs(x) < millDoorPassage;
  if (Math.abs(x) > halfWidth - roomEdge) return false;
  return !millObstacles.some(
    (item) =>
      Math.abs(x - item.x) < item.width / 2 + clearance && Math.abs(z - item.z) < item.depth / 2 + clearance,
  );
}

export function millPathDistance(x: number, z: number) {
  return Math.min(
    Math.hypot(x - Math.max(-15.9, Math.min(12.7, x)), z - millSite.z),
    Math.hypot(x - Math.max(-28.5, Math.min(-22.6, x)), z + 18.9),
  );
}

export function isMillGroundCleared(x: number, z: number) {
  return (
    (Math.abs(x - millSite.x) < 4.12 && Math.abs(z - millSite.z) < 4.24) ||
    (x >= -16.2 && x < 12.9 && Math.abs(z - millSite.z) < 1.52) ||
    (x >= -15.57 && x <= -9 && Math.abs(z - millWheel.z) < 2.03)
  );
}

export function millRoofAt(x: number, z: number) {
  if (Math.abs(x - millSite.x) > 3.89 || Math.abs(z - millSite.z) > 4.25) return -Infinity;
  return millSite.floor + 6.2 - Math.abs(z - millSite.z) * 0.77;
}
