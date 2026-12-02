import { regionFarms } from './valley-layout';

export interface Bed {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  district?: number;
}
export const beds: readonly Bed[] = [
  { id: 'brook', name: 'Brook bed', x: 15.05, z: 5.2, width: 5.85, depth: 6.75 },
  { id: 'meadow', name: 'Meadow bed', x: 15.7, z: 14.45, width: 5.95, depth: 6.7 },
  ...regionFarms.flatMap(({ id, x, z }, district) => [
    {
      id: id + '-south',
      name: district === 0 ? 'Larchfold · lower bed' : 'High Meadow · lower bed',
      x: x + 6.6,
      z: z + 4.0,
      width: 5.8,
      depth: 6.25,
      district,
    },
    {
      id: id + '-north',
      name: district === 0 ? 'Larchfold · upper bed' : 'High Meadow · upper bed',
      x: x - 4.9,
      z: z - 5.8,
      width: 5.8,
      depth: 6.15,
      district,
    },
  ]),
];

export const buildDistrict = { west: 10.1, east: 28.1, north: -8.7, south: 29.8 } as const;
export const granarySize = { width: 5.4, depth: 4.1, door: 1.32, clearance: 0.62, capacity: 18 } as const;
export const surveyedSites = [
  { name: 'Lower meadow', x: 15.7, z: 23 },
  { name: 'Upper meadow', x: 24.5, z: -2 },
] as const;

export interface GranarySite {
  x: number;
  z: number;
  floor: number;
  footing: number;
}

export function isFieldGround(x: number, z: number) {
  return beds.some((bed) => Math.abs(x - bed.x) < bed.width / 2 && Math.abs(z - bed.z) < bed.depth / 2);
}

// Outside the structure this returns null. A blocked wall returns undefined.
export function granarySurface(site: GranarySite, x: number, z: number) {
  const across = Math.abs(x - site.x);
  const length = z - site.z;
  const { width, depth, door } = granarySize;
  if (across > width / 2 + 0.22 || Math.abs(length) > depth / 2 + 0.39) return null;
  if (across > width / 2 - 0.31 || length < -depth / 2 + 0.32) return undefined;
  if (length > depth / 2 - 0.28 && across > door / 2 - 0.19) return undefined;
  if (length < depth / 2 - 0.72 && across > 1.37) return undefined;
  if (length > depth / 2) return site.floor - 0.1;
  return site.floor;
}
