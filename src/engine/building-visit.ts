import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import {
  doorPassage,
  exitThreshold,
  farmRoofAt,
  farmSite,
  interiorArrivalZ,
  roomAllows,
} from '../world/farm-site';
import { millAllows, millArrivalZ, millExitZ, millRoofAt, millSite } from '../world/mill-site';
import { heightAt } from '../world/land';
import { barnRoofAt } from '../world/barn-site';
import type { ValleyNavigation } from '../world/navigation';
import type { ValleyCamera, View } from './camera';

export type VisitMode = 'strategy' | 'entering' | 'inside' | 'leaving';
export type VisitPlace = 'farmhouse' | 'watermill' | 'valley';
export type VisitMemory = { place: VisitPlace; x: number; z: number; yaw: number; pitch: number };
const travelSeconds = 2.04;
const eye = 1.59;
const plans = {
  farmhouse: {
    site: farmSite,
    outward: -1,
    approachZ: 7.6,
    arrivalZ: interiorArrivalZ,
    yaw: 0.12,
    allows: roomAllows,
    exit: exitThreshold,
    exitWidth: doorPassage,
    speed: 2.35,
  },
  watermill: {
    site: millSite,
    outward: 1,
    approachZ: millArrivalZ,
    arrivalZ: millArrivalZ,
    yaw: 0,
    allows: millAllows,
    exit: millExitZ,
    exitWidth: millSite.bridgeHalfWidth - 0.35,
    speed: 3,
  },
};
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
export class BuildingVisit {
  readonly lens = new PerspectiveCamera(65, 1, 0.055, 1600);
  mode: VisitMode = 'strategy';
  place: VisitPlace = 'farmhouse';
  private get plan() {
    return this.place === 'watermill' ? plans.watermill : plans.farmhouse;
  }
  active = false;
  private readonly listeners = new AbortController();
  private readonly keys = new Set<string>();
  private readonly approachPoint = new Vector3();
  private readonly arrival = new Vector3();
  private readonly approachRotation = new Quaternion();
  private readonly returnRotation = new Quaternion();
  private readonly arrivalRotation = new Quaternion();
  private readonly strategyEye = new Vector3();
  private readonly strategyRotation = new Quaternion();
  private readonly scratch = new Vector3();
  private saved?: View;
  private phaseTime = 0;
  private pointer: { id: number; x: number; y: number } | null = null;
  private x = 0;
  private z = interiorArrivalZ;
  private yaw = plans.farmhouse.yaw;
  private pitch = -0.075;
  private ground = 0;
  private exitX = 0;
  private exitZ = interiorArrivalZ;
  private exitRotation = new Quaternion();

  constructor(
    canvas: HTMLCanvasElement,
    private strategy: ValleyCamera,
    private changed: (place: VisitPlace, mode: VisitMode) => void,
    private navigation: () => ValleyNavigation,
    private occupied: (x: number, z: number, toX: number, toZ: number) => boolean,
  ) {
    this.placeEye();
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
  private switchMode(mode: VisitMode) {
    this.mode = mode;
    this.phaseTime = 0;
    this.clear();
    this.changed(this.place, mode);
  }
  enter(place: VisitPlace, immediate: boolean, forceYard = false) {
    if (this.mode !== 'strategy') return;
    this.saved = { ...this.strategy.current };
    this.strategyEye.copy(this.strategy.lens.position);
    this.strategyRotation.copy(this.strategy.lens.quaternion);
    this.strategy.clear();
    this.strategy.active = false;
    this.place = place;
    if (place === 'valley') {
      const nav = this.navigation();
      const point = nav.landing(this.strategy.current, forceYard);
      this.x = point.x;
      this.z = point.z;
      this.yaw = point.yaw;
      this.pitch = -0.085;
      this.ground = nav.surface(this.x, this.z) ?? heightAt(this.x, this.z);
      this.lens.fov = 65;
      this.lens.updateProjectionMatrix();
      this.placeEye();
      this.switchMode('inside');
      return;
    }
    const { site, outward, approachZ, arrivalZ, yaw } = this.plan;
    this.x = 0;
    this.z = arrivalZ;
    this.yaw = yaw;
    this.pitch = -0.075;
    this.placeEye();
    this.arrival.copy(this.lens.position);
    this.arrivalRotation.copy(this.lens.quaternion);
    const approachX = site.x + outward * approachZ;
    const approachY = place === 'farmhouse' ? heightAt(approachX, site.z) + 0.02 : site.floor;
    this.approachPoint.set(approachX, approachY + eye, site.z);
    this.lens.position.copy(this.approachPoint);
    this.lens.lookAt(
      place === 'farmhouse' ? this.arrival : this.scratch.copy(this.arrival).setX(approachX - 0.9),
    );
    this.approachRotation.copy(this.lens.quaternion);
    this.lens.lookAt(this.scratch.copy(this.approachPoint).setX(approachX + outward));
    this.returnRotation.copy(this.lens.quaternion);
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
    if (
      immediate ||
      this.place === 'valley' ||
      (this.place === 'watermill' && this.z < this.plan.site.halfDepth + 1.2)
    ) {
      this.restore();
      return;
    }
    this.exitX = this.x;
    this.exitZ = this.z;
    this.exitRotation.copy(this.lens.quaternion);
    if (this.place === 'watermill') {
      this.approachPoint.copy(this.lens.position);
      this.returnRotation.copy(this.lens.quaternion);
    }
    this.switchMode('leaving');
  }
  restore() {
    if (this.saved) this.strategy.frame(this.saved, true);
    this.saved = undefined;
    if (this.mode !== 'strategy') this.switchMode('strategy');
  }
  memory(): VisitMemory | undefined {
    if (this.mode !== 'inside') return;
    return { place: this.place, x: this.x, z: this.z, yaw: this.yaw, pitch: this.pitch };
  }
  resume(memory: VisitMemory) {
    if (this.mode !== 'strategy') return;
    const { x, z, place, yaw, pitch } = memory;
    const ground =
      place === 'valley'
        ? this.navigation().surface(x, z)
        : plans[place].allows(x, z)
          ? plans[place].site.floor
          : undefined;
    if (ground === undefined) return;
    this.enter(place, true);
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.pitch = pitch;
    this.ground = ground;
    this.placeEye();
  }
  private placeEye() {
    if (this.place === 'valley') {
      this.lens.position.set(this.x, this.ground + eye, this.z);
      this.lens.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      this.lens.updateMatrixWorld();
      return;
    }
    const { site, outward } = this.plan;
    const step = this.place === 'farmhouse' ? 0.15 * MathUtils.smoothstep(this.z, 3.43, 4.14) : 0;
    this.lens.position.set(site.x + outward * this.z, site.floor + eye - step, site.z - outward * this.x);
    this.lens.rotation.set(this.pitch, this.yaw + (outward * Math.PI) / 2, 0, 'YXZ');
    this.lens.updateMatrixWorld();
  }
  private goThroughDoor(progress: number) {
    this.lens.position.lerpVectors(this.approachPoint, this.arrival, progress);
    this.lens.quaternion.slerpQuaternions(this.approachRotation, this.arrivalRotation, progress);
  }
  private approach(progress: number, returning = false) {
    this.lens.position.lerpVectors(this.strategyEye, this.approachPoint, progress);
    this.lens.position.y += Math.sin(Math.PI * progress) * 2.7;
    const { x, z } = this.lens.position;
    const safeY = Math.max(
      heightAt(x, z) + eye,
      farmRoofAt(x, z) + 0.9,
      millRoofAt(x, z) + 0.9,
      barnRoofAt(x, z) + 0.9,
    );
    this.lens.position.y = Math.max(this.lens.position.y, safeY);
    const fov = MathUtils.lerp(this.strategy.lens.fov, 65, progress);
    if (this.lens.fov !== fov) {
      this.lens.fov = fov;
      this.lens.updateProjectionMatrix();
    }
    this.lens.quaternion.slerpQuaternions(
      this.strategyRotation,
      returning ? this.returnRotation : this.approachRotation,
      progress,
    );
  }
  update(dt: number, reducedMotion: boolean) {
    if (this.mode === 'inside') {
      if (!this.active) return;
      const key = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b));
      const walk = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown');
      const side = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft');
      const { speed: metres, allows, exit, exitWidth } = this.plan;
      const speed = ((this.place === 'valley' ? 3.45 : metres) * dt) / Math.max(1, Math.hypot(walk, side));
      this.yaw += (Number(this.keys.has('KeyQ')) - Number(this.keys.has('KeyE'))) * dt * 1.35;
      const sin = Math.sin(this.yaw),
        cos = Math.cos(this.yaw);
      const dx = (-sin * walk + cos * side) * speed,
        dz = (-cos * walk - sin * side) * speed;
      if (this.place === 'valley') {
        const nav = this.navigation();
        if (dx && !this.occupied(this.x, this.z, this.x + dx, this.z)) {
          const ground = nav.step(this.x, this.z, this.x + dx, this.z);
          if (ground !== undefined) {
            this.x += dx;
            this.ground = ground;
          }
        }
        if (dz && !this.occupied(this.x, this.z, this.x, this.z + dz)) {
          const ground = nav.step(this.x, this.z, this.x, this.z + dz);
          if (ground !== undefined) {
            this.z += dz;
            this.ground = ground;
          }
        }
        this.placeEye();
        return;
      }
      if (allows(this.x + dx, this.z)) this.x += dx;
      if (allows(this.x, this.z + dz)) this.z += dz;
      this.placeEye();
      if (this.z >= exit && Math.abs(this.x) < exitWidth) this.leave(reducedMotion);
      return;
    }
    if (this.mode === 'strategy') return;
    this.phaseTime += dt;
    if (this.place === 'watermill') {
      const t = ease(this.phaseTime / travelSeconds);
      if (this.mode === 'entering') {
        this.approach(t);
        if (t >= 1) {
          this.placeEye();
          this.switchMode('inside');
        }
      } else {
        this.approach(1 - t, true);
        if (t >= 1) this.restore();
      }
    } else if (this.mode === 'entering') {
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
        const y = MathUtils.lerp(
          farmSite.floor + eye,
          this.approachPoint.y,
          MathUtils.smoothstep(z, 3.43, 7.6),
        );
        this.lens.position.set(farmSite.x - z, y, farmSite.z + x);
        this.lens.quaternion.slerpQuaternions(this.exitRotation, this.returnRotation, ease(t / 0.25));
      } else this.approach(1 - ease((t - 0.55) / 0.45), true);
      if (t >= 1) this.restore();
    }
    this.lens.updateMatrixWorld();
  }
  stats() {
    return {
      mode: this.mode,
      place: this.place,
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
