import {
  barn,
  barnDoor,
  barnWalls,
  hayStore,
  inBarn,
  penRails,
  penTrough,
  segmentDistance,
  stallRails,
  workbench,
  farmyardStart,
  type GroundBox,
  type GroundPoint,
} from './barn-site';
import { farmSite, roomAllows } from './farm-site';
import { heightAt, riverDistance, eastTrailX } from './land';
import { millAllows, millSite } from './mill-site';
import {
  cave,
  larchFarm,
  market,
  observatory,
  overlook,
  ridgeFarm,
  stonebridge,
  tarn,
  valleyBounds,
} from './valley-layout';
import type { Footprint } from './contact-shading';
import { granarySize, granarySurface, type GranarySite } from './field-sites';
import { regionSurface } from './region-sites';

const clearance = 0.235;
const barnObstacles = [
  ...barnWalls,
  ...stallRails,
  ...penRails,
  penTrough,
  hayStore,
  workbench,
  { x: 30.6, z: 20.81, w: 1.12, d: 0.64 },
  { x: 30.6, z: 23.75, w: 1.12, d: 0.64 },
];
const inBox = (x: number, z: number, item: GroundBox) =>
  Math.abs(x - item.x) < item.w / 2 + clearance && Math.abs(z - item.z) < item.d / 2 + clearance;

export const walkStarts = {
  farm: farmyardStart,
  barn: farmyardStart,
  fields: { x: eastTrailX(17), z: 17, yaw: Math.PI / 2 },
  mill: { x: 7.12, z: millSite.z, yaw: Math.PI / 2 },
  river: { x: eastTrailX(-31), z: -31, yaw: Math.PI / 2 },
  forest: { x: -27.1, z: -18.3, yaw: -0.45 },
  mountain: { x: 24.7, z: -54, yaw: 0.16 },
  golden: { x: 13.2, z: -13.1, yaw: Math.PI / 2 },
  tarn: { x: tarn.x + 2.4, z: tarn.z, yaw: Math.PI / 2 },
  'north-rest': { x: overlook.x - 2.3, z: overlook.z + 4.05, yaw: -0.45 },
  'larch-farm': { x: larchFarm.x, z: larchFarm.z + 7.7, yaw: 0 },
  'ridge-farm': { x: ridgeFarm.x, z: ridgeFarm.z + 7.7, yaw: 0 },
  market: { x: market.x, z: market.z + 5, yaw: 0 },
  cave: { x: cave.x, z: cave.z + 9.7, yaw: 0 },
  observatory: { x: observatory.x, z: observatory.z + 5.8, yaw: 0 },
  stonebridge: { x: stonebridge.east + 2, z: stonebridge.z, yaw: Math.PI / 2 },
} as const;

export function createNavigation(
  trees: readonly Footprint[] = [],
  rocks: readonly Footprint[] = [],
  fences: readonly (readonly [GroundPoint, GroundPoint])[] = [],
  granary: () => { site: GranarySite; readyAt: number | null } | null = () => null,
  district: (index: number) => boolean = () => false,
  scope = () => false,
) {
  const cells = new Map<number, { x: number; z: number; radius: number }[]>();
  const stride = 512;
  const cellKey = (x: number, z: number) => x + z * stride;
  for (const [type, footprints] of [
    [0, trees],
    [1, rocks],
  ] as const) {
    for (const { x, z, radius, height } of footprints) {
      if (type === 1 && (radius < 0.29 || (height ?? 0) < 0.31)) continue;
      const r = (type === 0 ? Math.min(0.38, radius * 0.099) : radius * 0.7) + clearance;
      const obstacle = { x, z, radius: r };
      for (let iz = Math.floor((z - r) / 4); iz <= Math.floor((z + r) / 4); iz++) {
        for (let ix = Math.floor((x - r) / 4); ix <= Math.floor((x + r) / 4); ix++) {
          const key = cellKey(ix, iz),
            cell = cells.get(key) ?? [];
          cell.push(obstacle);
          cells.set(key, cell);
        }
      }
    }
  }

  function surface(x: number, z: number): number | undefined {
    if (
      x < valleyBounds.west + clearance ||
      x > valleyBounds.east - clearance ||
      z < valleyBounds.north + clearance ||
      z > valleyBounds.south - clearance
    )
      return;
    const building = granary();
    if (building) {
      const { x: bx, z: bz } = building.site;
      if (building.readyAt !== null) {
        if (
          Math.abs(x - bx) < granarySize.width / 2 + 0.24 &&
          Math.abs(z - bz) < granarySize.depth / 2 + 0.24
        )
          return;
      } else {
        const floor = granarySurface(building.site, x, z);
        if (floor !== null) return floor;
      }
    }
    const regional = regionSurface(x, z, district, scope());
    if (regional !== null) return regional;
    if (x > 27.5 && x < 42 && z > 17.5 && z < 38.3) {
      if (barnObstacles.some((item) => inBox(x, z, item))) return;
      if (
        inBarn(x, z) ||
        (Math.abs(x - barn.x) < barn.door - 0.24 &&
          Math.min(Math.abs(z - barnDoor.north), Math.abs(z - barnDoor.south)) < 0.27)
      )
        return barn.floor;
    }
    const houseAcross = z - farmSite.z,
      houseFront = farmSite.x - x;
    if (
      Math.abs(houseAcross) < farmSite.halfWidth + 0.35 &&
      houseFront >= -farmSite.halfDepth - 0.35 &&
      houseFront <= farmSite.halfDepth + 0.32
    ) {
      if (roomAllows(houseAcross, houseFront)) return farmSite.floor;
      return;
    }
    const millAcross = millSite.z - z,
      millFront = x - millSite.x;
    if (
      Math.abs(millAcross) < millSite.halfWidth + 0.35 &&
      millFront >= -millSite.halfDepth - 0.35 &&
      millFront <= millSite.halfDepth + 0.68
    ) {
      if (millAllows(millAcross, millFront)) return millSite.floor;
      return;
    }
    if (
      x > millSite.x + millSite.halfDepth + 0.31 &&
      x < millSite.bridgeEnd &&
      Math.abs(millAcross) < millSite.bridgeHalfWidth + 0.26
    ) {
      if (millAllows(millAcross, millFront)) return millSite.floor;
      return;
    }
    if (riverDistance(x, z) < 0.31) return;
    const cell = cells.get(cellKey(Math.floor(x / 4), Math.floor(z / 4)));
    if (cell?.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < o.radius * o.radius)) return;
    if (x > 25 && x < 36 && z > -0.5 && z < 27 && fences.some(([a, b]) => segmentDistance(x, z, a, b) < 0.31))
      return;
    const ground = heightAt(x, z);
    if (
      Math.abs(heightAt(x + 0.47, z) - heightAt(x - 0.47, z)) > 0.84 ||
      Math.abs(heightAt(x, z + 0.47) - heightAt(x, z - 0.47)) > 0.84
    )
      return;
    return ground;
  }

  function step(x: number, z: number, toX: number, toZ: number) {
    const from = surface(x, z),
      to = surface(toX, toZ);
    if (
      from === undefined ||
      to === undefined ||
      Math.abs(from - to) > 0.19 + Math.hypot(toX - x, toZ - z) * 0.73
    )
      return;
    return to;
  }

  function segment(a: GroundPoint, b: GroundPoint) {
    const size = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.24));
    let x = a[0],
      z = a[1];
    for (let i = 1; i <= size; i++) {
      const nextX = a[0] + ((b[0] - a[0]) * i) / size,
        nextZ = a[1] + ((b[1] - a[1]) * i) / size;
      if (step(x, z, nextX, nextZ) === undefined) return false;
      x = nextX;
      z = nextZ;
    }
    return true;
  }

  function landing(view: { id: string; x: number; z: number }, forceYard: boolean) {
    const anchor = walkStarts[view.id as keyof typeof walkStarts] ?? farmyardStart;
    if (forceYard || view.id === 'overview' || view.id === 'trailhead') return farmyardStart;
    if (surface(anchor.x, anchor.z) !== undefined) return anchor;
    for (let radius = 0.5; radius <= 6; radius += 0.5) {
      for (let i = 0; i < 12; i++) {
        const x = anchor.x + radius * Math.cos((i * Math.PI) / 6),
          z = anchor.z + radius * Math.sin((i * Math.PI) / 6);
        if (surface(x, z) !== undefined) return { x, z, yaw: anchor.yaw };
      }
    }
    return farmyardStart;
  }
  return { surface, step, segment, landing };
}

export type ValleyNavigation = ReturnType<typeof createNavigation>;

// Settle routes between authored work sites on the same collision surface the player uses.
export function findRoute(
  nav: ValleyNavigation,
  from: GroundPoint,
  to: GroundPoint,
): GroundPoint[] | undefined {
  if (nav.surface(...from) === undefined || nav.surface(...to) === undefined) return;
  if (nav.segment(from, to)) return [from, to];
  const interval = 0.5;
  const left = Math.floor(Math.min(from[0], to[0]) - 11),
    top = Math.floor(Math.min(from[1], to[1]) - 11);
  const cols = Math.ceil((Math.max(from[0], to[0]) + 11 - left) / interval) + 1;
  const rows = Math.ceil((Math.max(from[1], to[1]) + 11 - top) / interval) + 1;
  const index = (x: number, z: number) =>
    Math.round((z - top) / interval) * cols + Math.round((x - left) / interval);
  const point = (key: number): GroundPoint => [
    left + (key % cols) * interval,
    top + Math.floor(key / cols) * interval,
  ];
  const first = index(...from),
    last = index(...to);
  const distances = new Float32Array(cols * rows).fill(Infinity);
  const previous = new Int32Array(cols * rows).fill(-1);
  const closed = new Uint8Array(cols * rows);
  const open = new Map<number, number>();
  distances[first] = 0;
  open.set(first, 0);
  const neighbours = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  // The graph is local to these two destinations and is solved once at load.
  while (open.size) {
    let current = -1,
      best = Infinity;
    for (const [key, cost] of open)
      if (cost < best) {
        current = key;
        best = cost;
      }
    open.delete(current);
    closed[current] = 1;
    const start = current === first ? from : point(current);
    if (
      current === last ||
      (Math.hypot(start[0] - to[0], start[1] - to[1]) < 0.9 && nav.segment(start, to))
    ) {
      if (!nav.segment(start, to)) continue;
      const points: GroundPoint[] = [to];
      for (let position = current; position !== first; position = previous[position])
        points.push(point(position));
      points.push(from);
      points.reverse();
      const route = [points[0]];
      for (let i = 1; i < points.length; ) {
        let next = points.length - 1;
        // Keep turning points around door frames and rails, and remove redundant grid corners.
        while (
          next > i &&
          (Math.hypot(
            points[next][0] - route[route.length - 1][0],
            points[next][1] - route[route.length - 1][1],
          ) > 6 ||
            !nav.segment(route[route.length - 1], points[next]))
        )
          next--;
        route.push(points[next]);
        i = next + 1;
      }
      return route;
    }
    const col = current % cols,
      row = Math.floor(current / cols);
    for (const [dx, dz] of neighbours) {
      const c = col + dx,
        r = row + dz;
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
      const key = r * cols + c;
      if (closed[key]) continue;
      const next = point(key);
      const cost = distances[current] + Math.hypot(start[0] - next[0], start[1] - next[1]);
      if (cost >= distances[key] || !nav.segment(start, next)) continue;
      distances[key] = cost;
      previous[key] = current;
      open.set(key, cost + Math.hypot(to[0] - next[0], to[1] - next[1]));
    }
  }
}
