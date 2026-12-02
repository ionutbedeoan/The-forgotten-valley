import type { GroundPoint } from './barn-site';
import { findRoute, type ValleyNavigation } from './navigation';
import { market, regionFarms } from './valley-layout';
import { secondsPerHour } from './calendar';
export { openingHour, secondsPerHour } from './calendar';

export type Activity = 'rest' | 'idle' | 'feed' | 'mill' | 'carve' | 'graze' | 'root';
interface Stop {
  hour: number;
  at: GroundPoint;
  face: number;
  activity: Activity;
  label: string;
  place: string;
  via?: readonly GroundPoint[];
}
interface Resident {
  id: string;
  name: string;
  role: string;
  model: 'villager' | 'sheep' | 'pig';
  metresPerSecond: number;
  scale: number;
  district?: number;
  stops: readonly Stop[];
  line: string;
}

export const millTrail = [
  [23.4, 8],
  [18.8, 1],
  [13.2, -17],
  [9.4, -21.2],
  [5.3, -21.2],
] as const;
const stop = (
  hour: number,
  at: GroundPoint,
  face: number,
  activity: Activity,
  label: string,
  place: string,
  via?: readonly GroundPoint[],
): Stop => ({ hour, at, face, activity, label, place, via });
const yard = 'Farmyard',
  stable = 'Meadow barn',
  meadow = 'Livestock pen',
  house = 'Farmhouse',
  mill = 'Watermill';

export const residents: readonly Resident[] = [
  {
    id: 'reto',
    name: 'Reto',
    role: 'Herdsman',
    model: 'villager',
    metresPerSecond: 1.39,
    scale: 1.02,
    line: 'The ewes know the sound of the hay rack. By evening they walk back to their stalls on their own.',
    stops: [
      stop(0, [32.7, 12.17], -1.42, 'rest', 'Resting', house),
      stop(5.65, [36.55, 23.12], 1.53, 'feed', 'Gathering hay', stable),
      stop(8.15, [37.0, 31.25], -1.9, 'feed', 'Tending the flock', meadow),
      stop(12.1, [31.0, 17.35], -0.54, 'idle', 'Taking a midday break', yard),
      stop(14.4, [38.5, 33.85], 0.09, 'feed', 'Checking the water trough', meadow),
      stop(18.9, [34.95, 23.8], -1.46, 'feed', 'Feeding the animals', stable),
      stop(22.1, [32.7, 12.17], -1.42, 'rest', 'Resting', house),
    ],
  },
  {
    id: 'ansel',
    name: 'Ansel',
    role: 'Miller',
    model: 'villager',
    metresPerSecond: 1.52,
    scale: 0.985,
    line: 'Upstream water drives the stones. I keep an eye on how fast the grain runs from the hopper.',
    stops: [
      stop(0, [32.53, 11.51], 1.68, 'rest', 'Resting', house),
      stop(8.05, [-18.94, -21.43], Math.PI, 'mill', 'Grinding grain', mill, millTrail),
      stop(12.35, [-14.3, -21.18], 0.78, 'idle', 'Watching the river', mill),
      stop(14.05, [-18.59, -21.4], Math.PI, 'mill', 'Checking the hopper', mill),
      stop(19.9, [28.7, 12.7], 0.15, 'idle', 'Returning for supper', yard, [...millTrail].reverse()),
      stop(22.32, [32.53, 11.51], 1.68, 'rest', 'Resting', house),
    ],
  },
  {
    id: 'ivo',
    name: 'Ivo',
    role: 'Carpenter',
    model: 'villager',
    metresPerSecond: 1.28,
    scale: 0.96,
    line: 'A split larch rail lasts longer if you keep its ends off the ground. I cut the joints here at the barn.',
    stops: [
      stop(0, [32.82, 12.68], 2.08, 'rest', 'Resting', house),
      stop(6.6, [37.83, 20.72], Math.PI, 'carve', 'Shaping a fence rail', stable),
      stop(11.62, [35.62, 28.27], 2.81, 'carve', 'Mending the pen gate', meadow),
      stop(13.45, [32.53, 17.78], 0.53, 'idle', 'Sorting larch offcuts', yard),
      stop(16.05, [37.83, 20.72], Math.PI, 'carve', 'Fitting a timber joint', stable),
      stop(21.18, [32.82, 12.68], 2.08, 'rest', 'Resting', house),
    ],
  },
  {
    id: 'clover',
    name: 'Clover',
    role: 'Sheep',
    model: 'sheep',
    metresPerSecond: 1,
    scale: 1,
    line: 'Clover crops the short grass and lifts her head between mouthfuls.',
    stops: [
      stop(0, [31.86, 20.85], -1.64, 'rest', 'Resting in the stall', stable),
      stop(6.05, [31.89, 20.85], -1.64, 'graze', 'Eating hay', stable),
      stop(8.42, [33.75, 31.22], 0.81, 'graze', 'Grazing', meadow, [
        [34.55, 26.06],
        [34.55, 28.54],
      ]),
      stop(12.3, [32.2, 34.34], -0.93, 'graze', 'Grazing by the west fence', meadow),
      stop(15.85, [35.58, 33.31], 0.68, 'graze', 'Grazing', meadow),
      stop(18.58, [31.86, 20.85], -1.64, 'rest', 'Returning to the stall', stable, [
        [34.5, 28.09],
        [34.5, 26.1],
      ]),
    ],
  },
  {
    id: 'bracken',
    name: 'Bracken',
    role: 'Sheep',
    model: 'sheep',
    metresPerSecond: 0.94,
    scale: 0.86,
    line: 'Bracken keeps within sight of the flock and grazes along the outer rails.',
    stops: [
      stop(0, [32.0, 21.43], 2.2, 'rest', 'Resting in the stall', stable),
      stop(6.55, [32.0, 21.22], -1.18, 'graze', 'Eating hay', stable),
      stop(8.72, [36.35, 30.23], -1.18, 'graze', 'Grazing', meadow, [
        [34.83, 25.89],
        [34.83, 28.04],
      ]),
      stop(12.72, [30.52, 33.15], 0.93, 'graze', 'Grazing near the rails', meadow),
      stop(16.1, [33.95, 35.81], 2.3, 'graze', 'Grazing', meadow),
      stop(18.95, [32.0, 21.43], 2.2, 'rest', 'Returning to the stall', stable, [
        [34.78, 28.04],
        [34.78, 25.89],
      ]),
    ],
  },
  {
    id: 'truffle',
    name: 'Truffle',
    role: 'Pig',
    model: 'pig',
    metresPerSecond: 0.84,
    scale: 0.92,
    line: 'Truffle snuffles around the damp ground beside the trough.',
    stops: [
      stop(0, [31.82, 23.78], 2.46, 'rest', 'Resting in the stall', stable),
      stop(7.05, [32.2, 23.65], -1.58, 'root', 'Feeding in the stall', stable),
      stop(9.12, [38.12, 32.13], -1.32, 'root', 'Rooting for food', meadow, [
        [34.34, 26.15],
        [34.34, 28.24],
      ]),
      stop(13.37, [36.43, 34.9], 1.2, 'root', 'Foraging near the trough', meadow),
      stop(16.65, [38.78, 30.2], 0.44, 'root', 'Rooting along the fence', meadow),
      stop(19.23, [31.82, 23.78], 2.46, 'rest', 'Returning to the stall', stable, [
        [34.45, 28.28],
        [34.45, 26.12],
      ]),
    ],
  },
  {
    id: 'mara',
    name: 'Mara',
    role: 'Grower',
    model: 'villager',
    district: 0,
    metresPerSecond: 1.55,
    scale: 0.91,
    line: 'The clay here holds water long after the hillside dries. Tell me which bed to bring in when the wheat is ready.',
    stops: [
      stop(0, [regionFarms[0].x - 1.6, regionFarms[0].z + 4.4], 0.2, 'rest', 'Resting', regionFarms[0].name),
      stop(
        6.7,
        [regionFarms[0].x + 6, regionFarms[0].z + 1],
        0.7,
        'idle',
        'Checking the wheat beds',
        regionFarms[0].name,
      ),
      stop(
        12.6,
        [regionFarms[0].x - 4.9, regionFarms[0].z + 1.5],
        1.4,
        'idle',
        'Taking a midday break',
        regionFarms[0].name,
      ),
      stop(
        16.2,
        [regionFarms[0].x + 6, regionFarms[0].z + 6.6],
        2.65,
        'feed',
        'Gathering straw',
        regionFarms[0].name,
      ),
      stop(
        21.4,
        [regionFarms[0].x - 1.6, regionFarms[0].z + 4.4],
        0.2,
        'rest',
        'Resting',
        regionFarms[0].name,
      ),
    ],
  },
  {
    id: 'petru',
    name: 'Petru',
    role: 'Grower',
    model: 'villager',
    district: 1,
    metresPerSecond: 1.49,
    scale: 1.04,
    line: 'The upper meadow ripens slowly. Keep seed in the bin and there will always be another crop to send downstream.',
    stops: [
      stop(0, [regionFarms[1].x - 1.8, regionFarms[1].z + 4.1], 0.4, 'rest', 'Resting', regionFarms[1].name),
      stop(
        7.7,
        [regionFarms[1].x + 6, regionFarms[1].z + 1],
        0.7,
        'idle',
        'Checking the wheat beds',
        regionFarms[1].name,
      ),
      stop(
        11.9,
        [regionFarms[1].x - 4.9, regionFarms[1].z + 1.5],
        1.4,
        'idle',
        'Taking a midday break',
        regionFarms[1].name,
      ),
      stop(
        15.7,
        [regionFarms[1].x + 5.9, regionFarms[1].z + 6.6],
        2.65,
        'feed',
        'Gathering straw',
        regionFarms[1].name,
      ),
      stop(
        21.3,
        [regionFarms[1].x - 1.8, regionFarms[1].z + 4.1],
        0.4,
        'rest',
        'Resting',
        regionFarms[1].name,
      ),
    ],
  },
  {
    id: 'klara',
    name: 'Klara',
    role: 'Merchant',
    model: 'villager',
    district: 2,
    metresPerSecond: 1.31,
    scale: 0.96,
    line: 'I can take flour down the old road. If you have surplus grain or timber, we can keep a regular route open.',
    stops: [
      stop(0, [market.x - 3.85, market.z - 0.73], 0.2, 'rest', 'Resting', market.name),
      stop(6.1, [market.x - 1.82, market.z + 0.22], 0.1, 'idle', 'Arranging wares', market.name),
      stop(12.1, [market.x + 2.01, market.z + 0.36], 0.42, 'idle', 'Trading at the stall', market.name),
      stop(18.9, [market.x - 3.93, market.z + 0.1], 0.52, 'carve', 'Checking the supply crates', market.name),
      stop(22.0, [market.x - 3.85, market.z - 0.73], 0.21, 'rest', 'Resting', market.name),
    ],
  },
];

function buildLeg(nav: ValleyNavigation, from: Stop, to: Stop) {
  const sites = [from.at, ...(to.via ?? []), to.at];
  const path: GroundPoint[] = [from.at];
  for (let i = 1; i < sites.length; i++) {
    const segment = findRoute(nav, sites[i - 1], sites[i]);
    if (!segment) return undefined;
    path.push(...segment.slice(1));
  }
  const distances = [0];
  for (let i = 1; i < path.length; i++)
    distances.push(distances[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return { path, distances, length: distances[distances.length - 1] };
}

export function compileSettlement(nav: ValleyNavigation) {
  return residents.map((actor) => ({
    ...actor,
    legs: actor.stops.map((from, i) => buildLeg(nav, from, actor.stops[(i + 1) % actor.stops.length])),
  }));
}

export type SettlementPlan = ReturnType<typeof compileSettlement>[number];
export function settleAt(plan: SettlementPlan, hour: number) {
  const following = plan.stops.findIndex((stop) => stop.hour > hour);
  const index = following === -1 ? plan.stops.length - 1 : following - 1;
  const at = plan.stops[index],
    next = plan.stops[(index + 1) % plan.stops.length];
  const end = index === plan.stops.length - 1 ? 24 : next.hour;
  const leg = plan.legs[index];
  const travel = leg ? Math.min(end - at.hour, leg.length / (plan.metresPerSecond * secondsPerHour)) : 0;
  if (leg && travel > 0 && hour >= end - travel) {
    const distance = (leg.length * (hour - end + travel)) / travel;
    const firstPast = leg.distances.findIndex((d) => d >= distance);
    const i = firstPast < 0 ? leg.distances.length - 1 : Math.max(1, firstPast);
    const a = leg.path[i - 1],
      b = leg.path[i];
    const mix = (distance - leg.distances[i - 1]) / Math.max(0.0001, leg.distances[i] - leg.distances[i - 1]);
    return {
      x: a[0] + (b[0] - a[0]) * mix,
      z: a[1] + (b[1] - a[1]) * mix,
      face: Math.atan2(b[0] - a[0], b[1] - a[1]),
      activity: 'walk' as const,
      label: `Walking to ${next.place}`,
      place: next.place,
    };
  }
  return { x: at.at[0], z: at.at[1], face: at.face, activity: at.activity, label: at.label, place: at.place };
}
