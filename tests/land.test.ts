import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three';
import {
  forestDensity,
  heightAt,
  pathDistance,
  riverCenter,
  riverDistance,
  riverWidth,
  waterHeight,
} from '../src/world/land';
import { views } from '../src/engine/camera';
import { readSettings, initialSettings } from '../src/engine/settings';
import { bakeGroundOcclusion, occlusionSpan, occlusionNorthOffset } from '../src/world/contact-shading';
import { northTrailDistance, overlook, stonebridge, tarn, valleyBounds } from '../src/world/valley-layout';
import { eastTrailX } from '../src/world/land';
import { farmSite, roomAllows, furnishings, farmPathDistance } from '../src/world/farm-site';
import { bakeCascadeClearance, cascadeBounds } from '../src/world/river/cascade-clearance';
import { barn, barnDoor, farmyardStart, pen } from '../src/world/barn-site';
import { createNavigation, findRoute, walkStarts } from '../src/world/navigation';
import { compileSettlement, settleAt } from '../src/world/settlement-plan';
import { advanceFarm, applyOrder, readFarm, startingFarm } from '../src/world/farm-economy';
import { applyCampaignOrder, campaignMilestones, campaignProblem, scopeOpen } from '../src/world/campaign';
import { calendarAt, cropSeconds, daySeconds, untilMorning } from '../src/world/calendar';
import { deliveryTimes, planDelivery } from '../src/world/delivery';
import { beds, granarySize, surveyedSites } from '../src/world/field-sites';
import { surveyGranary } from '../src/world/granary-placement';
import {
  flumeClearance,
  millAllows,
  millArrivalZ,
  millExitZ,
  millObstacles,
  millSite,
  millWheel,
} from '../src/world/mill-site';

describe('farm progress', () => {
  it('settles independent jobs once and preserves unfinished work on reload', () => {
    let farm = startingFarm();
    farm = applyOrder(farm, { type: 'sow', bed: 0 });
    expect(applyOrder(farm, { type: 'harvest', bed: 0 })).toBe(farm);
    expect(applyOrder(farm, { type: 'sow', bed: 0 })).toBe(farm);
    farm = advanceFarm(farm, 24);
    farm = applyOrder(farm, { type: 'harvest', bed: 0 });
    expect(farm.stock).toMatchObject({ seeds: 4, grain: 6 });
    expect(applyOrder(farm, { type: 'harvest', bed: 0 })).toBe(farm);
    farm = applyOrder(applyOrder(farm, { type: 'mill' }), { type: 'split' });
    farm = advanceFarm(farm, 4);
    farm = readFarm(JSON.stringify({ version: 1, ...farm }));
    expect(farm.stock).toMatchObject({ grain: 2, flour: 0, logs: 2, timber: 5 });
    const finished = advanceFarm(farm, 5);
    expect(finished.stock).toMatchObject({ grain: 2, flour: 3, timber: 9 });
    expect(advanceFarm(finished, 24).stock).toEqual(finished.stock);
    expect(readFarm('{invalid')).toEqual(startingFarm());
  });

  it('keeps cultivated ground and walking routes open and gates the finished bin', () => {
    const nav = createNavigation();
    const [lower, upper] = surveyedSites;
    const [crop] = beds;
    const check = (x: number, z: number) => surveyGranary(x, z, nav, () => false);
    expect(check(crop.x, crop.z).reason).toMatch(/wheat/);
    expect(check(3, 10).reason).toMatch(/meadow/);
    expect(check(eastTrailX(lower.z), lower.z).reason).toMatch(/path/);
    expect(surveyGranary(lower.x, lower.z, nav, () => true).reason).toMatch(/route/);
    expect(check(upper.x, upper.z).site).toBeDefined();
    const site = check(lower.x, lower.z).site!;
    let farm = startingFarm();
    const live = createNavigation([], [], [], () => farm.granary);
    farm = { ...farm, stock: { ...farm.stock, timber: 9, stone: 7, flour: 22 } };
    farm = applyOrder(farm, { type: 'build', site });
    expect(live.surface(site.x, site.z)).toBeUndefined();
    expect(applyOrder(farm, { type: 'store' })).toBe(farm);
    farm = advanceFarm(farm, 14);
    expect(live.surface(site.x, site.z)).toBe(site.floor);
    expect(live.surface(site.x + 2.5, site.z)).toBeUndefined();
    expect(live.segment([site.x, site.z + 2.65], [site.x, site.z + 0.2])).toBe(true);
    farm = applyOrder(farm, { type: 'store' });
    expect(farm.granary?.flour).toBe(granarySize.capacity);
    expect(farm.stock.flour).toBe(4);
    expect(applyOrder(farm, { type: 'store' })).toBe(farm);
  });
});

describe('the connected campaign', () => {
  it('migrates the two-bed save and keeps all four seasons and the rest clock deterministic', () => {
    const old = startingFarm();
    const farm = readFarm(
      JSON.stringify({ ...old, version: 1, crops: [18, null], stock: { ...old.stock, logs: 8 } }),
    );
    expect(farm.stock.logs).toBe(8);
    expect(farm.crops).toEqual([18, null, null, null, null, null]);
    expect(farm.campaign.inheritance).toBe(false);
    expect([0, 2, 4, 6].map((day) => calendarAt(day * daySeconds).season)).toEqual([
      'Spring',
      'Summer',
      'Autumn',
      'Winter',
    ]);
    expect(cropSeconds(6 * daySeconds)).toBeGreaterThan(cropSeconds(2 * daySeconds));
    expect(calendarAt(untilMorning(0)).hour).toBeCloseTo(6, 6);
  });

  it('reserves the courier’s crop and deposits a single batch across repeated saves', () => {
    let farm = startingFarm();
    const nav = createNavigation([], [], [], () => farm.granary);
    const lower = surveyedSites[0];
    const site = surveyGranary(lower.x, lower.z, createNavigation(), () => false).site!;
    farm = { ...farm, granary: { site, readyAt: null, flour: 17 } };
    farm = advanceFarm(applyOrder(farm, { type: 'sow', bed: 0 }), 24);
    const job = planDelivery(nav, 0, 'reto', [22.8, 12], site, farm.time);
    expect(job).toBeDefined();
    const when = deliveryTimes(job!);
    farm = { ...farm, delivery: job! };
    expect(applyOrder(farm, { type: 'harvest', bed: 0 })).toBe(farm);
    farm = advanceFarm(farm, when.collect - farm.time + 0.01);
    expect(farm.stock.grain).toBe(2);
    farm = readFarm(JSON.stringify({ version: 2, ...farm }));
    farm = advanceFarm(farm, when.home - farm.time + 0.03);
    expect(farm.delivery).toBeNull();
    expect(farm.granary?.flour).toBe(18);
    expect(farm.stock.flour).toBe(2);
    expect(farm.campaign.deliveries).toBe(1);
    expect(advanceFarm(farm, 320).stock.flour).toBe(2);
  });

  it('makes the survey clues and trade lens lead to the second farmhouse and contract', () => {
    const original = startingFarm();
    let farm = { ...original, stock: { ...original.stock, stone: 19, timber: 22, flour: 18 } };
    expect(campaignProblem(farm, { type: 'farm', index: 1 })).toMatch(/observatory/);
    expect(campaignProblem(farm, { type: 'solve' })).toMatch(/drawer stays shut/);
    for (const dial of [0, 0, 1, 2, 2]) farm = applyCampaignOrder(farm, { type: 'turn', dial });
    for (const action of [
      { type: 'inheritance' },
      { type: 'northChart' },
      { type: 'caveNote' },
      { type: 'solve' },
      { type: 'trade', offer: 'flour' },
      { type: 'trade', offer: 'flour' },
      { type: 'trade', offer: 'lens' },
      { type: 'observatory' },
    ] as const)
      farm = applyCampaignOrder(farm, action);
    expect(farm.campaign.lens).toBe(true);
    expect(scopeOpen(farm)).toBe(false);
    farm = advanceFarm(farm, 16);
    expect(scopeOpen(farm)).toBe(true);
    expect(campaignMilestones(farm)[6].done).toBe(true);
    farm = applyCampaignOrder(farm, { type: 'farm', index: 1 });
    expect(applyOrder(farm, { type: 'sow', bed: 4 })).toBe(farm);
    farm = advanceFarm(farm, 16);
    farm = advanceFarm(applyOrder(farm, { type: 'sow', bed: 4 }), 24);
    farm = applyOrder(farm, { type: 'harvest', bed: 4 });
    expect(farm.campaign.harvests[1]).toBe(1);
    expect(campaignProblem(farm, { type: 'trade', offer: 'contract' })).toMatch(/both southern farms/);
  });
});

describe('world surfaces in metres', () => {
  it('uses the visible tops of overlapping rock instances in the cascade mask', () => {
    const stone = new InstancedMesh(new BoxGeometry(1.2, 1, 1.4), new MeshBasicMaterial(), 2);
    const bank = new Group();
    bank.position.set(1, 0.3, -33);
    bank.add(stone);
    stone.setMatrixAt(0, new Matrix4().makeTranslation(1.85, 0.7, 0.5));
    stone.setMatrixAt(1, new Matrix4().makeTranslation(2.65, 1.7, 0.5));
    const texture = bakeCascadeClearance([stone]);
    const { data, width, height } = texture.image;
    const lookup = (x: number, z: number) => {
      const col = Math.floor(((x - cascadeBounds.x) / cascadeBounds.width) * width);
      const row = Math.floor(((z - cascadeBounds.z) / cascadeBounds.length) * height);
      const offset = (row * width + col) * 2;
      return -4 + ((data[offset] * 256 + data[offset + 1]) / 65535) * 10;
    };
    expect(lookup(2.7, -32.5)).toBeCloseTo(1.5, 3);
    expect(lookup(3.2, -32.5)).toBeCloseTo(2.5, 3);
    expect(lookup(3.65, -31.58)).toBeGreaterThan(2.3);
    expect(lookup(3.65, -31.3)).toBe(-4);
    expect(lookup(8, -32.5)).toBe(-4);
    texture.dispose();
    stone.geometry.dispose();
    stone.material.dispose();
    stone.dispose();
  });
  it('keeps both shorelines at the visual water level with a submerged channel', () => {
    for (let z = -75; z <= 75; z += 0.75) {
      const center = riverCenter(z),
        w = riverWidth(z);
      expect(w).toBeGreaterThan(2);
      expect(heightAt(center, z)).toBeLessThan(waterHeight(z));
      for (const x of [center - w, center + w]) {
        expect(riverDistance(x, z)).toBeCloseTo(0, 8);
        expect(heightAt(x, z)).toBeCloseTo(waterHeight(z), 6);
      }
    }
  });
  it('reserves the meadow and places a cascade above the lower pool', () => {
    expect(Math.abs(heightAt(25, 11) - heightAt(30, 18))).toBeLessThan(0.5);
    expect(forestDensity(26, 12)).toBe(0);
    expect(waterHeight(-35) - waterHeight(-28)).toBeGreaterThan(2.6);
  });
  it('reproduces terrain and forest queries across the strategy bounds', () => {
    const sample = () =>
      Array.from({ length: 300 }, (_, i) => {
        const x = Math.sin(i * 17.31) * 75,
          z = Math.cos(i * 13.9) * 75;
        const density = forestDensity(x, z);
        expect(density).toBeGreaterThanOrEqual(0);
        expect(density).toBeLessThanOrEqual(1);
        expect(pathDistance(x, z)).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(heightAt(x, z))).toBe(true);
        return [heightAt(x, z), density, pathDistance(x, z)];
      });
    expect(sample()).toEqual(sample());
    expect(new Set(views.map((v) => v.id)).size).toBe(17);
  });
  it('supplies safe defaults if local storage is unavailable', () =>
    expect(readSettings()).toEqual(initialSettings));
  it('grounds trees and boulders at their own world coordinates', () => {
    const map = bakeGroundOcclusion([{ x: 0, z: 0, radius: 3 }], [{ x: 13, z: -21, radius: 1.5 }]);
    const at = (x: number, z: number, channel: number) =>
      map.image.data[
        (Math.floor(((z + occlusionNorthOffset) / occlusionSpan + 0.5) * 512) * 512 +
          Math.floor((x / occlusionSpan + 0.5) * 512)) *
          4 +
          channel
      ];
    expect(at(0, 0, 0)).toBeLessThan(160);
    expect(at(13, -21, 0)).toBeLessThan(160);
    expect(at(13, -21, 2)).toBe(255);
    expect(at(-60, -60, 0)).toBe(255);
    map.dispose();
  });
  it('connects level farm terrain to the real threshold', () => {
    const { x, z, floor, halfWidth, halfDepth } = farmSite;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const ground = heightAt(x + sx * halfDepth, z + sz * halfWidth);
        expect(floor - ground).toBeGreaterThan(0);
        expect(floor - ground).toBeLessThan(0.31);
      }
    expect(floor - heightAt(x - halfDepth, z)).toBeCloseTo(0.15, 2);
    expect(farmPathDistance(x - halfDepth, z)).toBeLessThan(0.1);
  });
  it('leaves the central corridor passable and stops at walls and furniture', () => {
    for (let z = -1.5; z <= 3.9; z += 0.1) expect(roomAllows(0, z)).toBe(true);
    expect(roomAllows(0.5, 3.55)).toBe(false);
    expect(roomAllows(4.0, 1.5)).toBe(false);
    expect(roomAllows(0, -3.15)).toBe(false);
    for (const f of Object.values(furnishings)) expect(roomAllows(f.x, f.z)).toBe(false);
  });
  it('keeps the expanded north waters connected to their banks', () => {
    for (let z = valleyBounds.north; z <= -75; z += 1) {
      const center = riverCenter(z),
        width = riverWidth(z);
      expect(heightAt(center, z)).toBeLessThan(waterHeight(z));
      for (const x of [center - width, center + width]) {
        expect(heightAt(x, z)).toBeCloseTo(waterHeight(z), 6);
      }
    }
    expect(riverWidth(tarn.z)).toBeGreaterThan(13);
    expect(heightAt(overlook.x, overlook.z)).toBeGreaterThan(heightAt(tarn.x, tarn.z) + 12);
  });
  it('connects the old trail to both new destinations', () => {
    for (let z = -75; z < -28; z++) expect(riverDistance(eastTrailX(z), z)).toBeGreaterThan(2.5);
    for (const point of [{ x: 23.3, z: -71 }, tarn, overlook]) {
      expect(northTrailDistance(point.x, point.z)).toBeLessThan(0.005);
      expect(riverDistance(point.x, point.z)).toBeGreaterThan(1.3);
    }
    expect(valleyBounds.east - valleyBounds.west).toBe(386);
    expect(valleyBounds.south - valleyBounds.north).toBe(375);
  });
  it('connects both banks to the mill threshold on one level, with clear wheel and flume beds', () => {
    const { x, z, floor, bridgeStart, bridgeEnd, halfDepth } = millSite;
    expect(riverDistance(bridgeStart, z)).toBeGreaterThan(2);
    expect(riverDistance(bridgeEnd, z)).toBeGreaterThan(2);
    expect(heightAt(bridgeEnd, z)).toBeCloseTo(floor - 0.1, 2);
    expect(heightAt(x + halfDepth, z)).toBeLessThan(floor);
    expect(heightAt(millWheel.x, millWheel.z)).toBeLessThan(millWheel.y - millWheel.radius);
    const flume = flumeClearance(-8.52, -28.35)!;
    expect(flume.distance).toBeCloseTo(0);
    expect(heightAt(-8.52, -28.35)).toBeLessThanOrEqual(flume.floor);
  });
  it('keeps the complete bridge to mill route traversable and rejects sides and machinery', () => {
    for (let z = -2; z < millExitZ; z += 0.07) expect(millAllows(0, z)).toBe(true);
    expect(millAllows(0, millArrivalZ)).toBe(true);
    expect(millAllows(1.05, 14)).toBe(false);
    expect(millAllows(0.75, millSite.halfDepth)).toBe(false);
    expect(millAllows(-0.82, millSite.halfDepth + 0.96)).toBe(false);
    for (const prop of millObstacles) expect(millAllows(prop.x, prop.z)).toBe(false);
  });
});

describe('farmyard and settlement navigation', () => {
  const nav = createNavigation();
  it('connects the house, both barn doors, open stall and pen entrance', () => {
    expect(nav.segment([31.5, 12], [farmyardStart.x, farmyardStart.z])).toBe(true);
    expect(nav.segment([farmyardStart.x, farmyardStart.z], [29.72, 17])).toBe(true);
    expect(nav.segment([29.72, 17], [barn.x, 17])).toBe(true);
    expect(nav.segment([barn.x, 17], [barn.x, 29])).toBe(true);
    expect(nav.segment([barn.x, 20.86], [31.8, 20.86])).toBe(true);
    expect(nav.surface(barn.x + 2.2, barnDoor.north)).toBeUndefined();
    expect(nav.surface(barn.x + 3, 23.5)).toBeUndefined();
    expect(nav.surface(pen.east, 32)).toBeUndefined();
    expect(nav.surface(riverCenter(-32), -32)).toBeUndefined();
  });
  it('solves daily routes for the original and new residents over a full day', () => {
    const plan = compileSettlement(nav);
    expect(plan).toHaveLength(9);
    for (const resident of plan) {
      expect(resident.legs.every(Boolean)).toBe(true);
      for (let hour = 0; hour < 24; hour += 0.08) {
        const state = settleAt(resident, hour);
        expect(nav.surface(state.x, state.z)).not.toBeUndefined();
      }
    }
    const miller = plan.find((a) => a.id === 'ansel')!;
    expect(settleAt(miller, 7).activity).toBe('walk');
    expect(settleAt(miller, 9.5).activity).toBe('mill');
    expect(settleAt(miller, 23.2).activity).toBe('rest');
  });
  it('connects the meadow footpath to the tarn and the northern overlook', () => {
    const yard = [farmyardStart.x, farmyardStart.z] as const;
    const tarnside = [walkStarts.tarn.x, walkStarts.tarn.z] as const;
    const rest = [walkStarts['north-rest'].x, walkStarts['north-rest'].z] as const;
    expect(findRoute(nav, yard, tarnside)?.at(-1)).toEqual(tarnside);
    expect(findRoute(nav, tarnside, rest)?.at(-1)).toEqual(rest);
  });
  it('joins the expanded farms, grotto, market, observatory and stone bridge to the walkable valley', () => {
    const at = (id: keyof typeof walkStarts) => [walkStarts[id].x, walkStarts[id].z] as const;
    const routes = [
      [[farmyardStart.x, farmyardStart.z], at('larch-farm')],
      [at('larch-farm'), at('market')],
      [at('market'), at('ridge-farm')],
      [at('market'), at('cave')],
      [at('market'), at('stonebridge')],
      [at('stonebridge'), [stonebridge.west - 1.15, stonebridge.z]],
      [at('north-rest'), at('observatory')],
    ] as const;
    for (const [from, to] of routes) {
      const path = findRoute(nav, from, to);
      expect(path?.at(-1), `No route from ${from.join(', ')} to ${to.join(', ')}`).toEqual(to);
      expect(path?.every((point, i, points) => !i || nav.segment(points[i - 1], point))).toBe(true);
    }
  });
});
