// Strategy bounds and surveyed trail waypoints, in the same metres as the terrain.
export const valleyBounds = { west: -100, east: 100, north: -165, south: 75 } as const;
export const tarn = { x: 19, z: -126, name: 'Glasswater Tarn' } as const;
export const overlook = { x: 50, z: -153, name: 'The surveyor’s rest' } as const;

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
