import {describe,expect,it} from 'vitest';
import {forestDensity,heightAt,pathDistance,riverCenter,riverDistance,riverWidth,waterHeight} from '../src/world/land';
import {views} from '../src/engine/camera';
import {readSettings,initialSettings} from '../src/engine/settings';

describe('world surfaces in metres',()=>{
  it('keeps both shorelines at the visual water level with a submerged channel',()=>{
    for(let z=-75;z<=75;z+=.75){
      const center=riverCenter(z),w=riverWidth(z);
      expect(w).toBeGreaterThan(2);
      expect(heightAt(center,z)).toBeLessThan(waterHeight(z));
      for(const x of [center-w,center+w]){
        expect(riverDistance(x,z)).toBeCloseTo(0,8);
        expect(heightAt(x,z)).toBeCloseTo(waterHeight(z),6);
      }
    }
  });
  it('reserves the meadow and places a cascade above the lower pool',()=>{
    expect(Math.abs(heightAt(25,11)-heightAt(30,18))).toBeLessThan(.5);
    expect(forestDensity(26,12)).toBe(0);
    expect(waterHeight(-35)-waterHeight(-28)).toBeGreaterThan(2.6);
  });
  it('reproduces terrain and forest queries across the strategy bounds',()=>{
    const sample=()=>Array.from({length:300},(_,i)=>{
      const x=Math.sin(i*17.31)*75,z=Math.cos(i*13.9)*75;
      const density=forestDensity(x,z);
      expect(density).toBeGreaterThanOrEqual(0);
      expect(density).toBeLessThanOrEqual(1);
      expect(pathDistance(x,z)).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(heightAt(x,z))).toBe(true);
      return [heightAt(x,z),density,pathDistance(x,z)];
    });
    expect(sample()).toEqual(sample());
    expect(new Set(views.map(v=>v.id)).size).toBe(6);
  });
  it('supplies safe defaults if local storage is unavailable',()=>expect(readSettings()).toEqual(initialSettings));
});
