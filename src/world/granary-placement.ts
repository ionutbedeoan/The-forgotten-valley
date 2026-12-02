import { beds, buildDistrict, granarySize, type GranarySite } from './field-sites';
import { heightAt, pathDistance, riverDistance } from './land';
import type { ValleyNavigation } from './navigation';

export type Survey = { x: number; z: number; site?: GranarySite; reason?: string };

export function surveyGranary(
  x: number,
  z: number,
  nav: ValleyNavigation,
  routes: (x: number, z: number, w: number, d: number) => boolean,
): Survey {
  const { width, depth, clearance } = granarySize;
  const w = width / 2 + clearance,
    d = depth / 2 + clearance;
  const { west, east, north, south } = buildDistrict;
  const reject = (reason: string): Survey => ({ x, z, reason });
  if (x - w < west || x + w > east || z - d < north || z + d > south)
    return reject('Choose ground within the hay meadow.');
  if (beds.some((bed) => Math.abs(x - bed.x) < w + bed.width / 2 && Math.abs(z - bed.z) < d + bed.depth / 2))
    return reject('Leave room for the wheat beds.');
  if (routes(x, z, w, d)) return reject('Keep the settlers’ route clear.');
  let low = Infinity,
    high = -Infinity;
  for (let j = 0; j <= 14; j++)
    for (let i = 0; i <= 16; i++) {
      const sx = x + w * (i / 8 - 1),
        sz = z + d * (j / 7 - 1);
      if (riverDistance(sx, sz) < 1.1) return reject('Leave room for the stream bank.');
      if (pathDistance(sx, sz) < 0.85) return reject('Keep the meadow path clear.');
      if (nav.surface(sx, sz) === undefined)
        return reject('Clear the rocks and obstacles from the footprint.');
      const ground = heightAt(sx, sz);
      low = Math.min(low, ground);
      high = Math.max(high, ground);
    }
  const floor = high + 0.065;
  const approach = z + depth / 2 + 0.4;
  if (
    floor - low > 0.69 ||
    floor - heightAt(x, approach) > 0.28 ||
    !nav.segment([x, approach], [x, approach + 0.75])
  )
    return reject('Find an even terrace with a level approach to the door.');
  return { x, z, site: { x, z, floor, footing: floor - low + 0.13 } };
}
