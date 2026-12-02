export interface GroundBox {
  x: number;
  z: number;
  w: number;
  d: number;
}
export type GroundPoint = readonly [number, number];

export const barn = {
  name: 'The meadow barn',
  x: 34.6,
  z: 22.25,
  floor: 2.43,
  w: 4.65,
  d: 3.35,
  wall: 0.26,
  door: 1.12,
} as const;
export const farmyardStart = { x: 29.72, z: 12, yaw: Math.PI };
export const pen = {
  west: 28.9,
  east: 40.55,
  north: 27.1,
  south: 37.5,
  gate: barn.x,
  opening: 1.16,
} as const;
export const barnDoor = { north: barn.z - barn.d, south: barn.z + barn.d } as const;

// All walls, stall partitions and fence runs share their footprint with the walking surface.
const sideWidth = barn.w - barn.door;
export const barnWalls: GroundBox[] = [
  { x: barn.x - barn.w, z: barn.z, w: barn.wall, d: barn.d * 2 },
  { x: barn.x + barn.w, z: barn.z, w: barn.wall, d: barn.d * 2 },
  ...[barnDoor.north, barnDoor.south].flatMap((z) =>
    [-1, 1].map((side) => ({
      x: barn.x + side * (barn.door + sideWidth / 2),
      z,
      w: sideWidth,
      d: barn.wall,
    })),
  ),
];
export const stallRails: GroundBox[] = [
  { x: 31.52, z: 22.25, w: 2.88, d: 0.12 },
  ...[19.8, 22.25, 24.7].map((z) => ({ x: 33.02, z, w: 0.14, d: 0.64 })),
];
export const hayStore: GroundBox = { x: 38.08, z: 23.65, w: 1.65, d: 3.1 };
export const workbench: GroundBox = { x: 37.97, z: 19.83, w: 1.6, d: 0.74 };
export const penTrough: GroundBox = { x: 37.9, z: 34.8, w: 2.05, d: 0.72 };
export const penRails: GroundBox[] = [
  { x: pen.west, z: (pen.north + pen.south) / 2, w: 0.15, d: pen.south - pen.north },
  { x: pen.east, z: (pen.north + pen.south) / 2, w: 0.15, d: pen.south - pen.north },
  { x: (pen.west + pen.east) / 2, z: pen.south, w: pen.east - pen.west, d: 0.15 },
  { x: (pen.west + pen.gate - pen.opening) / 2, z: pen.north, w: pen.gate - pen.opening - pen.west, d: 0.15 },
  { x: (pen.east + pen.gate + pen.opening) / 2, z: pen.north, w: pen.east - pen.gate - pen.opening, d: 0.15 },
];

const yardSpine: readonly GroundPoint[] = [
  [22.5, 12],
  [29.72, 12],
  [29.72, 16.9],
  [34.6, 18],
  [34.6, 28.8],
  [35.1, 32.7],
];
export function segmentDistance(x: number, z: number, a: GroundPoint, b: GroundPoint) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}
export function barnPathDistance(x: number, z: number) {
  if (x < 20.5 || x > 38 || z < 10 || z > 34) return Infinity;
  let distance = Infinity;
  for (let i = 1; i < yardSpine.length; i++)
    distance = Math.min(distance, segmentDistance(x, z, yardSpine[i - 1], yardSpine[i]));
  return distance;
}
export function inBarn(x: number, z: number, margin = 0) {
  return Math.abs(x - barn.x) < barn.w + margin && Math.abs(z - barn.z) < barn.d + margin;
}
export function barnGroundClear(x: number, z: number) {
  return inBarn(x, z, 0.6) || barnPathDistance(x, z) < 0.96;
}
export function farmyardTreeClear(x: number, z: number) {
  return x > 25 && x < 43.5 && z > 13 && z < 40;
}
export function barnRoofAt(x: number, z: number) {
  if (!inBarn(x, z, 0.58)) return -Infinity;
  return barn.floor + 5.2 - Math.abs(z - barn.z) * 0.73;
}
