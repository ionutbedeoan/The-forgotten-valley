// Strategy bounds and surveyed trail waypoints, in the same metres as the terrain.
export const valleyBounds = { west: -193, east: 193, north: -165, south: 210 } as const;
export const tarn = { x: 19, z: -126, name: 'Glasswater Tarn' } as const;
export const overlook = { x: 50, z: -153, name: 'The surveyor’s rest' } as const;
export const larchFarm = { id: 'larch-farm', x: 46, z: 68, floor: 3.9, name: 'Larchfold Farm' } as const;
export const ridgeFarm = { id: 'ridge-farm', x: 68, z: 153, floor: 7.35, name: 'High Meadow Farm' } as const;
export const market = { id: 'market', x: 52.3, z: 111.5, floor: 5.25, name: 'Stonebridge Market' } as const;
export const cave = { id: 'cave', x: 75, z: 99.5, floor: 5.85, name: 'The limestone grotto' } as const;
export const observatory = {
  id: 'observatory',
  x: 55.8,
  z: -151.8,
  name: 'The mountain observatory',
} as const;
export const stonebridge = {
  id: 'stonebridge',
  name: 'The old stone bridge',
  x: 4.475,
  z: 116,
  west: -5.85,
  east: 14.8,
  floor: -0.55,
  halfWidth: 1.55,
} as const;
export function bridgeFloor(x: number) {
  const across = Math.min(1, 2 * Math.abs((x - stonebridge.x) / (stonebridge.east - stonebridge.x)));
  return stonebridge.floor + 0.53 * Math.cos((across * Math.PI) / 2);
}
export const regionFarms = [larchFarm, ridgeFarm] as const;

export const southRoad = [
  [24.9, 29],
  [29.6, 43],
  [33.7, 57],
  [32, 73],
  [29.4, 88],
  [34, 101],
  [46.9, 114],
  [49.3, 133],
  [49, 153],
  [53, 175],
  [49, 204],
  [46, 216],
] as const;
const southBranches = [
  [
    [32, 73],
    [40, 73],
    [larchFarm.x, larchFarm.z + 4.4],
  ],
  [
    [34, 101],
    [52, 97],
    [65, 103],
    [cave.x, cave.z + 8],
  ],
  [
    [46.9, 114],
    [market.x, market.z + 3.4],
  ],
  [
    [46.9, 114],
    [35.8, 119],
    [28, 116],
    [16.4, 116],
    [stonebridge.east, stonebridge.z],
  ],
  [
    [stonebridge.west, stonebridge.z],
    [-14, 115],
    [-22, 121],
  ],
  [
    [49, 153],
    [58, 158],
    [ridgeFarm.x, ridgeFarm.z + 4.4],
  ],
] as const;
export function southTrailDistance(x: number, z: number) {
  if (x < -24 || x > 82 || z < 28 || z > 221) return Infinity;
  return Math.min(
    routeDistance(x, z, southRoad),
    ...southBranches.map((branch) => routeDistance(x, z, branch)),
  );
}

const trail = [
  [23.3, -71],
  [24.9, -84],
  [28.6, -96],
  [27.2, -107],
  [23.0, -117],
  [25.0, -128],
  [32.1, -139],
  [43.0, -145],
  [overlook.x, overlook.z],
] as const;
const lakeside = [
  [23, -117],
  [21, -121],
  [tarn.x, tarn.z],
] as const;

function routeDistance(x: number, z: number, points: readonly (readonly [number, number])[]) {
  let nearest = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1],
      [bx, bz] = points[i];
    const dx = bx - ax,
      dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    nearest = Math.min(nearest, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return nearest;
}

export function northTrailDistance(x: number, z: number) {
  if (z > -64 || z < -170 || x < 6 || x > 66) return Infinity;
  return Math.min(routeDistance(x, z, trail), routeDistance(x, z, lakeside));
}
