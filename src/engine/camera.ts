import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { heightAt, riverCenter } from '../world/land';
import { farmRoofAt } from '../world/farm-site';
import { millRoofAt } from '../world/mill-site';
import { barnRoofAt } from '../world/barn-site';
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
} from '../world/valley-layout';

export interface View {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  pitch: number;
  yaw: number;
  lift: number;
}

export const views: View[] = [
  { id: 'overview', name: 'Valley overlook', x: 4, z: -23, radius: 76, pitch: 0.16, yaw: -0.38, lift: 0.15 },
  {
    id: 'river',
    name: 'The millrace',
    x: riverCenter(-31),
    z: -31,
    radius: 21,
    pitch: 0.3,
    yaw: -0.39,
    lift: 0.02,
  },
  { id: 'forest', name: 'Larchwood edge', x: -29, z: -21, radius: 15, pitch: 0.34, yaw: -1.18, lift: 0.01 },
  { id: 'farm', name: 'The hay meadow', x: 27, z: 7.5, radius: 35, pitch: 0.32, yaw: -0.25, lift: 0.052 },
  { id: 'mountain', name: 'The high pass', x: -6, z: -39, radius: 84, pitch: 0.19, yaw: 0.1, lift: 0.23 },
  {
    id: 'golden',
    name: 'Evening on the Tarn',
    x: -4,
    z: -23,
    radius: 43,
    pitch: 0.22,
    yaw: -0.22,
    lift: 0.1,
  },
  { id: 'tarn', name: tarn.name, x: 12, z: -126, radius: 29, pitch: 0.46, yaw: 1.98, lift: 0.03 },
  { id: 'north-rest', name: overlook.name, x: 44, z: -147, radius: 34, pitch: 0.34, yaw: 2.4, lift: 0.15 },
  { id: 'mill', name: 'The watermill', x: -7.5, z: -25, radius: 36, pitch: 0.55, yaw: 0.54, lift: 0.065 },
  { id: 'barn', name: 'The meadow barn', x: 34, z: 22.8, radius: 27, pitch: 0.46, yaw: -2.05, lift: 0.025 },
  {
    id: 'fields',
    name: 'The wheat fields',
    x: 17.4,
    z: 13.5,
    radius: 34,
    pitch: 0.62,
    yaw: 0.26,
    lift: 0.04,
  },
  { ...larchFarm, radius: 32, pitch: 0.48, yaw: 0.49, lift: 0.04 },
  { ...market, radius: 36, pitch: 0.55, yaw: 0.26, lift: 0.04 },
  { ...ridgeFarm, radius: 36, pitch: 0.49, yaw: 0.34, lift: 0.05 },
  { ...cave, radius: 20, pitch: 0.39, yaw: -0.15, lift: 0.08 },
  { ...observatory, radius: 26, pitch: 0.34, yaw: 0.27, lift: 0.1 },
  { ...stonebridge, radius: 29, pitch: 0.43, yaw: 0.24, lift: 0.065 },
];
export const fieldsView = views.findIndex(({ id }) => id === 'fields');
export const trailhead: View = {
  id: 'trailhead',
  name: 'Millrace meadow',
  x: 0,
  z: -30,
  radius: 37,
  pitch: 0.2,
  yaw: 0.45,
  lift: 0.13,
};

const clamp = MathUtils.clamp;
const moveKeys = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyQ',
  'KeyE',
]);

export class ValleyCamera {
  readonly lens = new PerspectiveCamera(49, 1, 0.25, 1600);
  readonly aim = new Vector3();
  readonly current = { ...views[0] };
  readonly goal = { ...views[0] };
  private readonly keys = new Set<string>();
  private pointer: { id: number; x: number; y: number; orbit: boolean } | null = null;
  private listeners = new AbortController();
  active = false;

  constructor(
    canvas: HTMLCanvasElement,
    private granaryRoof: (x: number, z: number) => number = () => -Infinity,
  ) {
    const options = { signal: this.listeners.signal };
    window.addEventListener(
      'keydown',
      (event) => {
        if (
          !this.active ||
          event.repeat ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          !moveKeys.has(event.code)
        )
          return;
        event.preventDefault();
        this.keys.add(event.code);
      },
      options,
    );
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), options);
    window.addEventListener('blur', () => this.clear(), options);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), options);
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.active) return;
        this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, orbit: e.button === 2 || e.shiftKey };
        canvas.setPointerCapture(e.pointerId);
      },
      options,
    );
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (!this.active || !this.pointer || e.pointerId !== this.pointer.id) return;
        const dx = e.clientX - this.pointer.x,
          dy = e.clientY - this.pointer.y;
        if (this.pointer.orbit) {
          this.goal.yaw -= dx * 0.006;
          this.goal.pitch = clamp(this.goal.pitch + dy * 0.004, 0.12, 1.12);
        } else {
          // Convert screen deltas to metres at the current orbit distance.
          const metres = (this.current.radius / Math.max(240, canvas.clientHeight)) * 1.35;
          this.pan(-dx * metres, -dy * metres);
        }
        this.pointer.x = e.clientX;
        this.pointer.y = e.clientY;
      },
      options,
    );
    canvas.addEventListener(
      'lostpointercapture',
      () => {
        this.pointer = null;
      },
      options,
    );
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        e.preventDefault();
        const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        this.goal.radius = clamp(this.goal.radius * Math.exp(clamp(delta * 0.0014, -1, 1)), 7, 98);
      },
      { ...options, passive: false },
    );
    this.goto(0, true);
  }
  private pan(right: number, forward: number) {
    const c = Math.cos(this.current.yaw),
      s = Math.sin(this.current.yaw);
    this.goal.x = clamp(this.goal.x + c * right - s * forward, valleyBounds.west, valleyBounds.east);
    this.goal.z = clamp(this.goal.z - s * right - c * forward, valleyBounds.north, valleyBounds.south);
  }
  clear() {
    this.keys.clear();
    this.pointer = null;
  }
  goto(index: number, immediate = false) {
    this.frame(views[index] ?? views[0], immediate);
  }
  frame(next: View, immediate = false) {
    Object.assign(this.goal, next);
    this.current.id = next.id;
    this.current.name = next.name;
    if (immediate) Object.assign(this.current, next);
    this.update(0);
  }
  update(dt: number) {
    const key = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b));
    if (this.active) {
      const dx = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft');
      const dz = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown');
      const speed = ((3 + this.current.radius * 0.48) * dt) / Math.max(1, Math.hypot(dx, dz));
      this.pan(dx * speed, dz * speed);
      this.goal.yaw += (Number(this.keys.has('KeyE')) - Number(this.keys.has('KeyQ'))) * dt * 1.35;
    }
    const blend = 1 - Math.exp(-dt * 9);
    for (const k of ['x', 'z', 'pitch', 'radius', 'lift'] as const)
      this.current[k] += (this.goal[k] - this.current[k]) * blend;
    const angle = this.goal.yaw - this.current.yaw;
    this.current.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * blend;
    const { x, z, radius, pitch, yaw } = this.current;
    this.aim.set(x, heightAt(x, z) + 1.4, z);
    const horizontal = radius * Math.cos(pitch);
    const px = x + Math.sin(yaw) * horizontal,
      pz = z + Math.cos(yaw) * horizontal;
    const py = Math.max(
      this.aim.y + radius * Math.sin(pitch),
      heightAt(px, pz) + 2.4,
      farmRoofAt(px, pz) + 0.9,
      millRoofAt(px, pz) + 0.9,
      barnRoofAt(px, pz) + 0.9,
      this.granaryRoof(px, pz) + 0.9,
    );
    this.lens.position.set(px, py, pz);
    this.lens.lookAt(x, this.aim.y + radius * this.current.lift, z);
    this.lens.updateMatrixWorld();
  }
  dispose() {
    this.listeners.abort();
  }
}
