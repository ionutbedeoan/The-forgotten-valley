import { describe, expect, it } from 'vitest';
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
import { bakeGroundOcclusion } from '../src/world/contact-shading';
import { farmSite, roomAllows, furnishings, farmPathDistance } from '../src/world/farm-site';

describe('world surfaces in metres', () => {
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
    expect(new Set(views.map((v) => v.id)).size).toBe(6);
  });
  it('supplies safe defaults if local storage is unavailable', () =>
    expect(readSettings()).toEqual(initialSettings));
  it('grounds trees and boulders at their own world coordinates', () => {
    const map = bakeGroundOcclusion([{ x: 0, z: 0, radius: 3 }], [{ x: 13, z: -21, radius: 1.5 }]);
    const at = (x: number, z: number, channel: number) =>
      map.image.data[
        (Math.floor((z / 256 + 0.5) * 512) * 512 + Math.floor((x / 256 + 0.5) * 512)) * 4 + channel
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
});
