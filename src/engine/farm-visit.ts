import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import {
  doorPassage,
  exitThreshold,
  farmRoofAt,
  farmSite,
  interiorArrivalZ,
  roomAllows,
} from '../world/farm-site';
import { heightAt } from '../world/land';
import type { ValleyCamera, View } from './camera';

export type FarmMode = 'strategy' | 'entering' | 'inside' | 'leaving';
const travelSeconds = 2.04;
const eye = 1.59;
const roomYaw = 0.12;
const movement = new Set([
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
const ease = (value: number) => MathUtils.smoothstep(value, 0, 1);
const worldPosition = (localX: number, height: number, localZ: number) =>
  new Vector3(farmSite.x - localZ, farmSite.floor + height, farmSite.z + localX);

export class FarmVisit {
  readonly lens = new PerspectiveCamera(65, 1, 0.055, 1600);
  mode: FarmMode = 'strategy';
  active = false;
  private readonly listeners = new AbortController();
  private readonly keys = new Set<string>();
  private readonly westPoint = worldPosition(0, eye, 7.6);
  private readonly arrival = worldPosition(0, eye, interiorArrivalZ);
  private readonly westRotation = new Quaternion();
  private readonly eastRotation = new Quaternion();
  private readonly arrivalRotation = new Quaternion();
  private readonly strategyEye = new Vector3();
  private readonly strategyRotation = new Quaternion();
  private readonly scratch = new Vector3();
  private saved?: View;
  private phaseTime = 0;
  private pointer: { id: number; x: number; y: number } | null = null;
  private x = 0;
  private z = interiorArrivalZ;
  private yaw = roomYaw;
  private pitch = -0.075;
  private exitX = 0;
  private exitZ = interiorArrivalZ;
  private exitRotation = new Quaternion();

  constructor(
    canvas: HTMLCanvasElement,
    private strategy: ValleyCamera,
    private changed: (mode: FarmMode) => void,
  ) {
    this.westPoint.y = heightAt(this.westPoint.x, this.westPoint.z) + eye + 0.02;
    this.lens.position.copy(this.westPoint);
    this.lens.lookAt(this.arrival);
    this.westRotation.copy(this.lens.quaternion);
    this.lens.lookAt(this.scratch.copy(this.westPoint).setX(this.westPoint.x - 1));
    this.eastRotation.copy(this.lens.quaternion);
    this.placeEye();
    this.arrivalRotation.copy(this.lens.quaternion);
    const options = { signal: this.listeners.signal };
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          !this.active ||
          this.mode !== 'inside' ||
          e.repeat ||
          e.ctrlKey ||
          e.altKey ||
          e.metaKey ||
          !movement.has(e.code)
        )
          return;
        e.preventDefault();
        this.keys.add(e.code);
      },
      options,
    );
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), options);
    window.addEventListener('blur', () => this.clear(), options);
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.active || this.mode !== 'inside' || (e.button !== 0 && e.button !== 2)) return;
        this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
        canvas.setPointerCapture(e.pointerId);
      },
      options,
    );
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (!this.pointer || !this.active || this.mode !== 'inside' || e.pointerId !== this.pointer.id)
          return;
        this.yaw -= (e.clientX - this.pointer.x) * 0.0046;
        this.pitch = MathUtils.clamp(this.pitch + (e.clientY - this.pointer.y) * 0.0038, -1.03, 1.03);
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
  }

  clear() {
    this.keys.clear();
    this.pointer = null;
  }
  private switchMode(mode: FarmMode) {
    this.mode = mode;
    this.phaseTime = 0;
    this.clear();
    this.changed(mode);
  }
  enter(immediate: boolean) {
    if (this.mode !== 'strategy') return;
    this.saved = { ...this.strategy.current };
    this.strategyEye.copy(this.strategy.lens.position);
    this.strategyRotation.copy(this.strategy.lens.quaternion);
    this.strategy.clear();
    this.strategy.active = false;
    this.x = 0;
    this.z = interiorArrivalZ;
    this.yaw = roomYaw;
    this.pitch = -0.075;
    if (immediate) {
      this.lens.fov = 65;
      this.lens.updateProjectionMatrix();
      this.placeEye();
      this.switchMode('inside');
    } else {
      this.lens.position.copy(this.strategyEye);
      this.lens.quaternion.copy(this.strategyRotation);
      this.switchMode('entering');
    }
  }
  leave(immediate: boolean) {
    if (this.mode !== 'inside') return;
    if (immediate) {
      this.restore();
      return;
    }
    this.exitX = this.x;
    this.exitZ = this.z;
    this.exitRotation.copy(this.lens.quaternion);
    this.switchMode('leaving');
  }
  restore() {
    if (this.saved) this.strategy.frame(this.saved, true);
    this.saved = undefined;
    if (this.mode !== 'strategy') this.switchMode('strategy');
  }
  private placeEye() {
    const y = farmSite.floor + eye - 0.15 * MathUtils.smoothstep(this.z, 3.43, 4.14);
    this.lens.position.set(farmSite.x - this.z, y, farmSite.z + this.x);
    this.lens.rotation.set(this.pitch, this.yaw - Math.PI / 2, 0, 'YXZ');
    this.lens.updateMatrixWorld();
  }
  private goThroughDoor(progress: number) {
    this.lens.position.lerpVectors(this.westPoint, this.arrival, progress);
    this.lens.quaternion.slerpQuaternions(this.westRotation, this.arrivalRotation, progress);
  }
  private approach(progress: number, returning = false) {
    this.lens.position.lerpVectors(this.strategyEye, this.westPoint, progress);
    this.lens.position.y += Math.sin(Math.PI * progress) * 2.7;
    const { x, z } = this.lens.position;
    this.lens.position.y = Math.max(this.lens.position.y, heightAt(x, z) + eye, farmRoofAt(x, z) + 0.9);
    const fov = MathUtils.lerp(this.strategy.lens.fov, 65, progress);
    if (this.lens.fov !== fov) {
      this.lens.fov = fov;
      this.lens.updateProjectionMatrix();
    }
    this.lens.quaternion.slerpQuaternions(
      this.strategyRotation,
      returning ? this.eastRotation : this.westRotation,
      progress,
    );
  }
  update(dt: number, reducedMotion: boolean) {
    if (this.mode === 'inside') {
      if (!this.active) return;
      const key = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b));
      const walk = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown');
      const side = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft');
      const speed = (2.35 * dt) / Math.max(1, Math.hypot(walk, side));
      this.yaw += (Number(this.keys.has('KeyQ')) - Number(this.keys.has('KeyE'))) * dt * 1.35;
      const sin = Math.sin(this.yaw),
        cos = Math.cos(this.yaw);
      const dx = (-sin * walk + cos * side) * speed,
        dz = (-cos * walk - sin * side) * speed;
      if (roomAllows(this.x + dx, this.z)) this.x += dx;
      if (roomAllows(this.x, this.z + dz)) this.z += dz;
      this.placeEye();
      if (this.z >= exitThreshold && Math.abs(this.x) < doorPassage) this.leave(reducedMotion);
      return;
    }
    if (this.mode === 'strategy') return;
    this.phaseTime += dt;
    if (this.mode === 'entering') {
      const t = this.phaseTime / travelSeconds;
      if (t < 0.42) this.approach(ease(t / 0.42));
      else this.goThroughDoor(ease((t - 0.42) / 0.58));
      if (t >= 1) {
        this.placeEye();
        this.switchMode('inside');
      }
    } else {
      const t = this.phaseTime / travelSeconds;
      if (t < 0.55) {
        const x = MathUtils.lerp(this.exitX, 0, ease(t / 0.21));
        const z = MathUtils.lerp(this.exitZ, 7.6, ease((t - 0.16) / 0.39));
        const y = MathUtils.lerp(farmSite.floor + eye, this.westPoint.y, MathUtils.smoothstep(z, 3.43, 7.6));
        this.lens.position.set(farmSite.x - z, y, farmSite.z + x);
        this.lens.quaternion.slerpQuaternions(this.exitRotation, this.eastRotation, ease(t / 0.25));
      } else this.approach(1 - ease((t - 0.55) / 0.45), true);
      if (t >= 1) this.restore();
    }
    this.lens.updateMatrixWorld();
  }
  stats() {
    return {
      mode: this.mode,
      x: this.x,
      z: this.z,
      yaw: this.yaw,
      pitch: this.pitch,
      eye: this.lens.position.toArray(),
    };
  }
  dispose() {
    this.listeners.abort();
  }
}
