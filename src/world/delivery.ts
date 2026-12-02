import type { GroundPoint } from './barn-site';
import { beds, granarySize, type GranarySite } from './field-sites';
import type { FarmProgress } from './farm-economy';
import { findRoute, type ValleyNavigation } from './navigation';
import { millTrail } from './settlement-plan';
import { southRoad, valleyBounds } from './valley-layout';

type Leg = { points: GroundPoint[]; distance: number[]; length: number };
const speed = 2.62;
const harvestBeat = 2.4;
const millBeat = 9;
const millstone = [-18.94, -21.43] as const;
export const deliveryWorkers = ['reto', 'mara', 'petru'] as const;
export type Worker = (typeof deliveryWorkers)[number];
export interface Delivery {
  worker: Worker;
  bed: number;
  start: number;
  legs: Leg[];
  collected: boolean;
  delivered: boolean;
}

function measured(points: GroundPoint[]): Leg {
  const distance = [0];
  for (let i = 1; i < points.length; i++)
    distance.push(
      distance[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    );
  return { points, distance, length: distance.at(-1)! };
}

function connect(nav: ValleyNavigation, points: readonly GroundPoint[]) {
  const path: GroundPoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const from = path.at(-1)!,
      to = points[i];
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.025) continue;
    const leg = findRoute(nav, from, to);
    if (!leg) return;
    path.push(...leg.slice(1));
  }
  if (path.length === 1) path.push(path[0]);
  return measured(path);
}

export function deliveryProblem(farm: FarmProgress, bed: number) {
  if (farm.delivery) return 'A courier is already on the road.';
  if (!farm.granary || farm.granary.readyAt !== null) return 'Finish the granary first.';
  if (farm.milling !== null) return 'Wait for the mill to finish its current batch.';
  if (farm.crops[bed] == null || farm.crops[bed]! > farm.time) return 'The wheat needs more time.';
}

export function planDelivery(
  nav: ValleyNavigation,
  bedIndex: number,
  worker: Worker,
  from: GroundPoint,
  site: GranarySite,
  time: number,
) {
  const bed = beds[bedIndex];
  if (!bed) return;
  const field = [bed.x, bed.z] as const;
  const south =
    bed.z > 45
      ? southRoad
          .filter(([, z]) => z < bed.z - 3)
          .slice()
          .reverse()
      : [];
  const wayToMill = millTrail.filter(([, z]) => z < bed.z - 2);
  const approach = [site.x, site.z + granarySize.depth / 2 + 0.63] as const;
  const inside = [site.x, site.z + 0.87] as const;
  const outward = [...millTrail].reverse().filter(([, z]) => z < site.z + 1);
  const legs = [
    connect(nav, [from, field]),
    connect(nav, [field, ...south, ...wayToMill, millstone]),
    connect(nav, [millstone, ...outward, approach, inside]),
    connect(nav, [inside, approach, ...(bed.z > 45 ? south.slice().reverse() : []), from]),
  ];
  if (legs.some((leg) => !leg)) return;
  return {
    worker,
    bed: bedIndex,
    start: time,
    legs: legs as Leg[],
    collected: false,
    delivered: false,
  } satisfies Delivery;
}

export function deliveryTimes(job: Delivery) {
  const crop = job.start + job.legs[0].length / speed;
  const collect = crop + harvestBeat;
  const mill = collect + job.legs[1].length / speed;
  const leave = mill + millBeat;
  const deliver = leave + job.legs[2].length / speed;
  const home = deliver + job.legs[3].length / speed;
  return { crop, collect, mill, leave, deliver, home };
}

function position(leg: Leg, fraction: number) {
  const distance = Math.min(1, Math.max(0, fraction)) * leg.length;
  const i = Math.max(
    1,
    leg.distance.findIndex((mark) => mark >= distance),
  );
  const a = leg.points[i - 1],
    b = leg.points[i];
  const progress = (distance - leg.distance[i - 1]) / Math.max(0.0001, leg.distance[i] - leg.distance[i - 1]);
  return {
    x: a[0] + (b[0] - a[0]) * progress,
    z: a[1] + (b[1] - a[1]) * progress,
    face: Math.atan2(b[0] - a[0], b[1] - a[1]),
  };
}

export function deliveryPose(job: Delivery, time: number) {
  const t = deliveryTimes(job);
  const place = beds[job.bed].name;
  if (time < t.crop)
    return {
      ...position(job.legs[0], (time - job.start) / Math.max(0.001, t.crop - job.start)),
      activity: 'walk' as const,
      label: 'Walking to the wheat',
      place,
      carrying: false,
    };
  if (time < t.collect)
    return {
      ...position(job.legs[0], 1),
      activity: 'feed' as const,
      label: 'Harvesting the wheat',
      place,
      carrying: false,
    };
  if (time < t.mill)
    return {
      ...position(job.legs[1], (time - t.collect) / Math.max(0.001, t.mill - t.collect)),
      activity: 'walk' as const,
      label: 'Carrying grain to the mill',
      place: 'Watermill',
      carrying: true,
    };
  if (time < t.leave)
    return {
      ...position(job.legs[1], 1),
      activity: 'mill' as const,
      label: 'Grinding the courier batch',
      place: 'Watermill',
      carrying: false,
    };
  if (time < t.deliver)
    return {
      ...position(job.legs[2], (time - t.leave) / Math.max(0.001, t.deliver - t.leave)),
      activity: 'walk' as const,
      label: 'Carrying flour to the granary',
      place: 'Granary',
      carrying: true,
    };
  return {
    ...position(job.legs[3], (time - t.deliver) / Math.max(0.001, t.home - t.deliver)),
    activity: 'walk' as const,
    label: 'Returning from the granary',
    place: 'Farmyard',
    carrying: false,
  };
}

export function readDelivery(data: unknown, time: number): Delivery | null {
  if (!data || typeof data !== 'object') return null;
  const source = data as Partial<Delivery>;
  if (
    !source.worker ||
    !deliveryWorkers.includes(source.worker) ||
    !Number.isInteger(source.bed) ||
    !beds[source.bed!] ||
    typeof source.start !== 'number' ||
    !Number.isFinite(source.start) ||
    source.start < 0 ||
    source.start > time + 0.01 ||
    !Array.isArray(source.legs) ||
    source.legs.length !== 4
  )
    return null;
  const legs: Leg[] = [];
  for (const leg of source.legs) {
    if (
      !Array.isArray(leg?.points) ||
      leg.points.length < 2 ||
      leg.points.length > 400 ||
      !leg.points.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 2 &&
          Number.isFinite(p[0]) &&
          Number.isFinite(p[1]) &&
          p[0] >= valleyBounds.west &&
          p[0] <= valleyBounds.east &&
          p[1] >= valleyBounds.north &&
          p[1] <= valleyBounds.south,
      )
    )
      return null;
    legs.push(measured(leg.points));
  }
  return {
    worker: source.worker,
    bed: source.bed!,
    start: source.start,
    legs,
    collected: source.collected === true,
    delivered: source.delivered === true,
  };
}
