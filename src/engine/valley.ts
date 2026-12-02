import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { createLand, heightAt, riverCenter, waterHeight } from '../world/land';
import { createFlora } from '../world/flora';
import { createHurdles } from '../world/hurdles';
import { createRiver } from '../world/river';
import { ValleyCamera, views, trailhead } from './camera';
import { BuildingVisit, type VisitMode, type VisitPlace } from './building-visit';
import { farmSite } from '../world/farm-site';
import { createFarmhouse } from '../world/farmhouse';
import { createNorthTrail } from '../world/north-trail';
import { createWatermill } from '../world/watermill';
import { millSite } from '../world/mill-site';
import { barn } from '../world/barn-site';
import { createBarn } from '../world/barn';
import { createNavigation, type ValleyNavigation } from '../world/navigation';
import { createSettlement } from '../world/settlers';
import { overlook, tarn } from '../world/valley-layout';
import type { Light, Quality, Settings } from './settings';
import { FarmManagement } from './farm-management';
import type { FarmProgress } from '../world/farm-economy';
import type { Survey } from '../world/granary-placement';
import { createRegion } from '../world/region';
import { encounters, regionRoof, type Encounter } from '../world/region-sites';
import { districtOpen, scopeOpen } from '../world/campaign';
import { calendarAt } from '../world/calendar';
import { createWeather, type lightAt } from '../world/weather';
import { beds } from '../world/field-sites';
import { snowOnRoofs } from '../world/building-material';
import { journeyStorage, storeJourney } from './journey-save';

export const landmarks = [
  {
    name: 'Millrace Falls',
    x: riverCenter(-32),
    z: -32,
    y: waterHeight(-32) + 1.3,
    kind: 'Watercourse',
    radius: 6,
    text: 'The old mill path follows this shelf of pale stone. Beneath the falls, the current turns in a deep green pool.',
  },
  {
    name: 'The hay meadow',
    x: 24,
    z: 12,
    y: heightAt(24, 12) + 1,
    kind: 'Meadow',
    radius: 9,
    text: 'A level stretch above the flood line. Someone once cleared these stones by hand. The grass still grows sweeter here.',
  },
  {
    name: 'The pilgrim’s stone',
    x: -29,
    z: -20,
    y: heightAt(-29, -20) + 2,
    kind: 'Waymark',
    radius: 3,
    text: 'Lichen fills the grooves of an old waymark. Its weathered face points uphill, toward a pass missing from your grandfather’s map.',
  },
  {
    name: 'The forgotten farmhouse',
    x: farmSite.x - farmSite.halfDepth - 0.15,
    z: farmSite.z,
    y: farmSite.floor + 2.45,
    kind: 'Homestead',
    radius: 0,
    text: 'The old stone path ends at your grandfather’s door. His table still holds a survey of the valley.',
  },
  {
    ...tarn,
    y: heightAt(tarn.x, tarn.z) + 1.3,
    kind: 'Landing',
    radius: 6,
    text: 'The current gentles here. The old landing once took bundles of timber from the upper woods down to the millrace.',
  },
  {
    ...overlook,
    y: heightAt(overlook.x, overlook.z) + 1.55,
    kind: 'Lookout',
    radius: 5,
    text: 'A cairn and a bench mark the end of the survey trail. The notch above the tarn is sketched in your grandfather’s journal.',
  },
  {
    ...millSite,
    y: millSite.floor + 3.9,
    kind: 'Watermill',
    radius: 5.5,
    text: 'The old timber bridge leads to the mill. A wooden race diverts water above the falls to turn the wheel on the west bank.',
  },
  {
    ...barn,
    y: barn.floor + 2.5,
    kind: 'Farmyard',
    radius: 5.1,
    text: 'The yard path runs from the farmhouse door to two open stalls. Beyond the hay rack, the rear passage leads to the livestock pen.',
  },
];
export const farmhouseLandmark = 3;
export const millLandmark = 6;
export const barnLandmark = 7;
const farmBounds = new T.Box3(
  new T.Vector3(farmSite.x - 4, farmSite.floor - 0.25, farmSite.z - 4.8),
  new T.Vector3(farmSite.x + 4, farmSite.floor + 6.9, farmSite.z + 4.8),
);
const millBounds = new T.Box3(
  new T.Vector3(millSite.x - 3.95, millSite.floor - 0.3, millSite.z - 4.3),
  new T.Vector3(millSite.x + 3.95, millSite.floor + 6.2, millSite.z + 4.3),
);
const lighting = {
  morning: {
    sun: 0xffe0b7,
    sky: 0xd9e4ed,
    ground: 0x958978,
    fog: 0xd2d8cd,
    pos: [77, 42, -39],
    intensity: 2.05,
    fill: 1.04,
    haze: 0.003,
    env: 0.33,
    exposure: 1.02,
  },
  day: {
    sun: 0xffefcf,
    sky: 0xd5e4f3,
    ground: 0x857754,
    fog: 0xc8d7dc,
    pos: [-79, 68, -31],
    intensity: 2.72,
    fill: 0.89,
    haze: 0.00245,
    env: 0.3,
    exposure: 1.01,
  },
  golden: {
    sun: 0xffb36e,
    sky: 0xf0d4bd,
    ground: 0x807060,
    fog: 0xe6bf9e,
    pos: [-74, 31, -48],
    intensity: 2.45,
    fill: 1.04,
    haze: 0.0032,
    env: 0.25,
    exposure: 1.03,
  },
};
const budgets = {
  low: { dpr: 0.82, shadow: 1024, radius: 53 },
  medium: { dpr: 1, shadow: 2048, radius: 65 },
  ultra: { dpr: 1.65, shadow: 4096, radius: 81 },
};
export interface ValleyEvents {
  ready: () => void;
  status: (message: string) => void;
  warning: (message: string) => void;
  inspect: (index: number) => void;
  visitMode: (place: VisitPlace, mode: VisitMode) => void;
  marker: (i: number, x: number, y: number, visible: boolean) => void;
  farmChanged: (farm: FarmProgress) => void;
  surveyChanged: (survey: Survey) => void;
}

export class Valley {
  readonly renderer: T.WebGLRenderer;
  readonly scene = new T.Scene();
  readonly camera: ValleyCamera;
  readonly visit: BuildingVisit;
  readonly navigation: ValleyNavigation;
  readonly settlement: ReturnType<typeof createSettlement>;
  readonly farm: FarmManagement;
  readonly region: ReturnType<typeof createRegion>;
  private readonly weather = createWeather();
  private readonly land: ReturnType<typeof createLand>;
  private readonly roofSnow: ReturnType<typeof snowOnRoofs>;
  readonly house: T.Group;
  readonly mill: ReturnType<typeof createWatermill>;
  readonly flora: ReturnType<typeof createFlora>;
  readonly river: ReturnType<typeof createRiver>;
  readonly sun = new T.DirectionalLight();
  readonly hemi = new T.HemisphereLight();
  private readonly probe = new T.Vector3();
  private readonly observer: ResizeObserver;
  private readonly listeners = new AbortController();
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private sky?: T.Texture;
  private readonly skies = new Map<Light, T.Texture | null>();
  private last = 0;
  private elapsed = 0;
  private followX = Infinity;
  private followZ = Infinity;
  private disposed = false;
  private contextLost = false;
  private loaded = false;
  private presented = false;
  private loadMs = 0;
  private quality: Quality = 'low';
  private light: Light = 'day';
  private times = new Float32Array(240);
  private frames = 0;
  private submitMs = 0;
  private input = false;
  paused = false;
  markers = false;
  fixedTime: number | undefined;
  calendarTime: number | undefined;
  seasonal: boolean;
  private climateKey = -1;
  private climateWasActive = false;
  private readonly climateBlend = new T.Vector4();
  private readonly sunOrbit = new T.Vector3();
  private readonly nightColor = new T.Color(0x899fca);
  private readonly duskColor = new T.Color(0xffb07a);
  private readonly rainColor = new T.Color(0xbfcbd0);
  private readonly resumable = !new URLSearchParams(location.search).has('review');
  private journeySavedAt = 0;
  constructor(
    readonly canvas: HTMLCanvasElement,
    private events: ValleyEvents,
    settings: Settings,
    seed: number,
  ) {
    this.seasonal = settings.seasonal;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.camera = new ValleyCamera(canvas, (x, z) =>
      Math.max(this.farm?.roof(x, z) ?? -Infinity, regionRoof(x, z)),
    );
    this.camera.frame(trailhead, true);
    this.visit = new BuildingVisit(
      canvas,
      this.camera,
      (place, mode) => {
        this.camera.active = this.input && mode === 'strategy';
        this.visit.active = this.input && mode === 'inside';
        this.fitShadow();
        this.resetViewCaches();
        events.visitMode(place, mode);
      },
      () => this.navigation,
      (x, z, toX, toZ) => this.settlement.blocks(x, z, toX, toZ),
    );
    this.scene.fog = new T.FogExp2(0xc2d5db, 0.00225);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { near: 1, far: 300 });
    this.sun.shadow.normalBias = 0.045;
    this.sun.shadow.bias = -0.0002;
    const manager = T.DefaultLoadingManager;
    manager.onError = (url) =>
      events.warning('A landscape asset could not be loaded. ' + url.split('/').pop());
    manager.onLoad = () => {
      this.loaded = true;
      if (!this.loadMs) this.loadMs = performance.now();
      this.renderer.shadowMap.needsUpdate = true;
    };
    this.flora = createFlora(seed, [...views, trailhead]);
    this.river = createRiver(seed);
    const hurdles = createHurdles();
    this.navigation = createNavigation(
      this.flora.footprints,
      this.river.footprints,
      hurdles.rails,
      () => this.farm?.state.granary ?? null,
      (i) => !!this.farm && districtOpen(this.farm.state, i),
      () => !!this.farm && scopeOpen(this.farm.state),
    );
    this.settlement = createSettlement(this.renderer, this.navigation, events.warning);
    this.farm = new FarmManagement(
      this.navigation,
      this.settlement.blocksFootprint,
      events.farmChanged,
      this.flora.setGranary,
      () => {
        this.renderer.shadowMap.needsUpdate = true;
      },
    );
    this.region = createRegion();
    this.land = createLand(this.flora.footprints, this.river.footprints);
    this.flora.setGroundOcclusion(this.land.groundOcclusion);
    this.house = createFarmhouse();
    this.mill = createWatermill(this.river.ripples);
    this.scene.add(
      this.land,
      this.flora.group,
      this.river.group,
      hurdles.group,
      this.house,
      createBarn(),
      this.settlement.group,
      this.farm.group,
      this.region.group,
      this.weather.group,
      createNorthTrail(),
      this.mill.group,
      this.sun,
      this.sun.target,
      this.hemi,
    );
    this.roofSnow = snowOnRoofs(this.scene);
    this.applyQuality(settings.quality);
    this.applyLight(settings.light);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    const down = new T.Vector2();
    canvas.addEventListener('pointerdown', (e) => down.set(e.clientX, e.clientY), {
      signal: this.listeners.signal,
    });
    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (
          !this.camera.active ||
          e.button !== 0 ||
          e.shiftKey ||
          Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4
        )
          return;
        const bounds = canvas.getBoundingClientRect();
        const ndc = new T.Vector2(
          ((e.clientX - bounds.left) / bounds.width) * 2 - 1,
          1 - ((e.clientY - bounds.top) / bounds.height) * 2,
        );
        const ray = new T.Raycaster();
        ray.setFromCamera(ndc, this.camera.lens);
        if (this.farm.candidate) {
          for (let distance = 0; distance < 220; distance += 0.2) {
            const p = ray.ray.at(distance, this.probe);
            if (p.y > heightAt(p.x, p.z) + 0.04) continue;
            this.events.surveyChanged(this.farm.survey(Math.round(p.x * 4) / 4, Math.round(p.z * 4) / 4));
            break;
          }
          return;
        }
        const hit = ray.ray.intersectsBox(farmBounds)
          ? ray.intersectObject(this.house).find((v) => farmBounds.containsPoint(v.point))
          : undefined;
        const farmDistance = hit?.distance ?? Infinity;
        const millHit = ray.ray.intersectsBox(millBounds)
          ? ray.intersectObject(this.mill.group).find((v) => millBounds.containsPoint(v.point))
          : undefined;
        const millDistance = millHit?.distance ?? Infinity;
        // Intersect the actual ground once per click; the ray stops at an intervening hillside.
        for (let distance = 0; distance < 220; distance += 0.5) {
          if (distance >= Math.min(farmDistance, millDistance)) {
            this.events.inspect(farmDistance < millDistance ? farmhouseLandmark : millLandmark);
            break;
          }
          const p = ray.ray.at(distance, this.probe);
          if (p.y > heightAt(p.x, p.z) + 0.25) continue;
          const index = landmarks.findIndex((v) => Math.hypot(p.x - v.x, p.z - v.z) < v.radius);
          if (index !== -1) this.events.inspect(index);
          break;
        }
      },
      { signal: this.listeners.signal },
    );
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.camera.clear();
        this.visit.clear();
        this.events.status('Graphics paused. Waiting for the browser to restore WebGL.');
      },
      { signal: this.listeners.signal },
    );
    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        this.contextLost = false;
        this.last = 0;
        this.renderer.shadowMap.needsUpdate = true;
        this.events.status('');
      },
      { signal: this.listeners.signal },
    );
    window.addEventListener(
      'pagehide',
      () => {
        this.farm.save();
        this.saveJourney();
      },
      { signal: this.listeners.signal },
    );
    this.renderer.setAnimationLoop(this.frame);
  }
  private resize() {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr =
      this.quality === 'ultra'
        ? Math.min(1.65, Math.max(1.25, devicePixelRatio))
        : Math.min(devicePixelRatio, 1) * budgets[this.quality].dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.lens.aspect = w / h;
    this.camera.lens.updateProjectionMatrix();
    this.visit.lens.aspect = w / h;
    this.visit.lens.updateProjectionMatrix();
  }
  setInput(active: boolean) {
    this.input = active;
    this.camera.active = active && this.visit.mode === 'strategy';
    this.visit.active = active && this.visit.mode === 'inside';
    this.camera.clear();
    this.visit.clear();
  }
  applyQuality(q: Quality) {
    this.quality = q;
    const { shadow } = budgets[q];
    if (this.sun.shadow.mapSize.x !== shadow) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.sun.shadow.mapSize.set(shadow, shadow);
    }
    this.fitShadow();
    this.flora.setQuality(q);
    this.river.setQuality(q);
    this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }
  private fitShadow() {
    const radius =
      this.visit.mode === 'inside' && this.visit.place === 'farmhouse' ? 10 : budgets[this.quality].radius;
    Object.assign(this.sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
  }
  applyLight(light: Light) {
    this.light = light;
    const p = lighting[light];
    if (!this.skies.has(light)) {
      this.skies.set(light, null);
      new HDRLoader().load(
        '/assets/sky/' + light + '.hdr',
        (texture) => {
          if (this.disposed) {
            texture.dispose();
            return;
          }
          texture.mapping = T.EquirectangularReflectionMapping;
          this.skies.set(light, texture);
          if (this.light === light) this.applyLight(light);
        },
        undefined,
        () => this.events.warning('Sky texture unavailable. The valley is using fallback lighting.'),
      );
    }
    this.sky = this.skies.get(light) ?? this.sky;
    this.scene.environment = this.sky ?? null;
    this.hemi.color.set(p.sky);
    this.hemi.groundColor.set(p.ground);
    this.hemi.intensity = p.fill;
    this.sun.color.set(p.sun);
    this.sun.intensity = p.intensity;
    const fog = this.scene.fog as T.FogExp2;
    fog.color.set(p.fog);
    fog.density = p.haze;
    this.scene.background = this.sky ?? new T.Color(p.fog);
    this.scene.backgroundIntensity = light === 'golden' ? 0.84 : light === 'morning' ? 0.82 : 0.76;
    this.scene.environmentIntensity = p.env;
    const sourceAzimuth = { day: 0.595, morning: 0.626, golden: 0.681 }[light];
    this.scene.backgroundRotation.y = sourceAzimuth - Math.atan2(p.pos[2], p.pos[0]);
    this.scene.environmentRotation.copy(this.scene.backgroundRotation);
    this.renderer.toneMappingExposure = p.exposure;
    this.river.setSun?.(this.probe.fromArray(p.pos).normalize(), this.sun.color);
    this.followX = Infinity;
    this.moveShadow();
  }
  private moveShadow() {
    const follow = this.visit.mode === 'strategy' ? this.camera.aim : this.visit.lens.position;
    const { x, z } = follow;
    if (Math.hypot(x - this.followX, z - this.followZ) < 9) return;
    this.followX = Math.round(x / 4) * 4;
    this.followZ = Math.round(z / 4) * 4;
    this.sun.target.position.set(this.followX, heightAt(x, z), this.followZ);
    this.sun.position
      .copy(this.climateWasActive ? this.sunOrbit : this.probe.fromArray(lighting[this.light].pos))
      .add(this.sun.target.position);
    this.renderer.shadowMap.needsUpdate = true;
  }
  resetViewCaches() {
    this.flora.resetLod();
    this.followX = Infinity;
    this.moveShadow();
  }
  encounter(): Encounter | undefined {
    if (this.visit.mode !== 'inside') return;
    const { x, z } = this.visit.lens.position;
    let best: Encounter | undefined,
      nearest = Infinity;
    for (const [id, site] of Object.entries(encounters) as [Encounter, (typeof encounters)[Encounter]][]) {
      const d = Math.hypot(x - site.x, z - site.z);
      if (d < site.radius && d < nearest) {
        nearest = d;
        best = id;
      }
    }
    return best;
  }
  dispatch(bed: number) {
    return this.farm.dispatch(bed, this.settlement.worker(beds[bed]?.district));
  }
  saveJourney() {
    if (!this.resumable || !this.farm.active) return;
    storeJourney({ view: this.camera.current, walk: this.visit.memory() });
    this.journeySavedAt = this.elapsed;
  }
  resumeJourney() {
    if (!this.resumable) return -1;
    const travel = journeyStorage();
    if (!travel) return -1;
    this.camera.frame(travel.view, true);
    if (travel.walk) this.visit.resume(travel.walk);
    this.resetViewCaches();
    return views.findIndex((v) => v.id === travel.view.id);
  }
  private applyClimate(climate: ReturnType<typeof lightAt>, active: boolean, dt: number) {
    if (!active) {
      if (this.climateWasActive) {
        this.climateWasActive = false;
        this.climateKey = -1;
        this.climateBlend.set(0, 0, 0, 0);
        this.land.setClimate(0, 0, 0, 0);
        this.flora.setClimate(0, 0);
        this.roofSnow.value = 0;
        this.farm.setClimate(0, 0);
        this.applyLight(this.light);
      }
      return;
    }
    const p = lighting[this.light],
      blend = this.climateBlend;
    const rate = 1 - Math.exp(-dt * 2.35);
    const winter = climate.season === 'Winter' ? 1 : 0;
    blend.x = T.MathUtils.lerp(blend.x, climate.night, rate);
    blend.y = T.MathUtils.lerp(blend.y, climate.wet, rate);
    blend.z = T.MathUtils.lerp(blend.z, winter * 0.96, rate);
    blend.w = T.MathUtils.lerp(
      blend.w,
      climate.season === 'Autumn' ? 1 : climate.season === 'Summer' ? 0.29 : 0,
      rate,
    );
    const { x: night, y: wet, z: snow, w: autumn } = blend;
    this.land.setClimate(autumn, snow, wet, night);
    this.flora.setClimate(autumn, snow);
    this.roofSnow.value = snow;
    this.farm.setClimate(night, snow);
    this.sun.color
      .set(p.sun)
      .lerp(this.duskColor, climate.twilight * 0.65)
      .lerp(this.rainColor, wet * 0.52)
      .lerp(this.nightColor, night * 0.78);
    this.sun.intensity = p.intensity * (1 - night * 0.91) * (1 - wet * 0.7);
    this.hemi.color
      .set(p.sky)
      .lerp(this.nightColor, night * 0.61)
      .lerp(this.rainColor, wet * 0.3);
    this.hemi.intensity = p.fill * (1 - night * 0.78) * (1 + wet * 0.08);
    this.scene.environmentIntensity = p.env * (1 - night * 0.82);
    this.scene.backgroundIntensity =
      (this.light === 'golden' ? 0.84 : 0.77) * (1 - night * 0.95) * (1 - wet * 0.34);
    const fog = this.scene.fog as T.FogExp2;
    fog.color
      .set(p.fog)
      .lerp(this.rainColor, wet * 0.43)
      .lerp(this.nightColor, night * 0.79)
      .multiplyScalar(1 - night * 0.72);
    fog.density = p.haze + wet * (climate.weather === 'Mist' ? 0.0063 : 0.0029) + night * 0.0006;
    // Keep the shadow map stable between visible advances of the sun.
    const key = Math.floor(climate.hour * 5);
    if (key !== this.climateKey || !this.climateWasActive) {
      this.climateKey = key;
      const azimuth = ((climate.hour - 15) * Math.PI) / 13;
      this.sunOrbit.set(
        -81 * Math.cos(azimuth),
        21 + 51 * Math.max(0, climate.elevation),
        72 * Math.sin(azimuth),
      );
      this.climateWasActive = true;
      this.river.setSun?.(this.probe.copy(this.sunOrbit).normalize(), this.sun.color);
      this.followX = Infinity;
      this.moveShadow();
    }
  }
  private frame = (now: number) => {
    if (this.disposed || this.contextLost || document.hidden) {
      this.last = 0;
      return;
    }
    const ms = this.last ? now - this.last : 16.67;
    const start = performance.now();
    this.last = now;
    this.times[this.frames++ % this.times.length] = ms;
    const dt = Math.min(0.1, ms / 1000);
    if (!this.paused) this.elapsed += dt;
    if (this.visit.mode === 'strategy') this.camera.update(dt);
    else if (!this.paused) this.visit.update(dt, this.reducedMotion.matches);
    this.moveShadow();
    const t = this.fixedTime ?? this.elapsed;
    if (this.farm.active && !this.paused && this.fixedTime === undefined) this.farm.advance(dt);
    if (this.farm.active && this.elapsed - this.journeySavedAt >= 8) this.saveJourney();
    this.farm.render(this.reducedMotion.matches ? 0 : t);
    this.mill.update(this.reducedMotion.matches ? 0 : t);
    const lens = this.visit.mode === 'strategy' ? this.camera.lens : this.visit.lens;
    const climateActive =
      this.seasonal &&
      (this.calendarTime !== undefined || (this.farm.active && this.fixedTime === undefined));
    const indoors =
      this.visit.mode === 'inside' &&
      (this.visit.place !== 'valley' ||
        Math.max(
          regionRoof(lens.position.x, lens.position.z),
          this.farm.roof(lens.position.x, lens.position.z),
        ) > lens.position.y);
    const climate = this.weather.update(
      lens,
      this.calendarTime ?? this.farm.state.time,
      t,
      climateActive,
      indoors,
      this.reducedMotion.matches,
    );
    this.applyClimate(climate, climateActive, this.paused ? 0 : dt);
    if (this.region.update(this.farm.state, lens, climateActive ? climate.night : 0)) {
      this.flora.setPlots(districtOpen(this.farm.state, 0), districtOpen(this.farm.state, 1));
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.settlement.advance(
      this.fixedTime ?? this.farm.state.time,
      this.paused || this.fixedTime !== undefined ? 0 : dt,
      lens,
      this.reducedMotion.matches,
      this.farm.state.delivery,
      (district) =>
        district === 2 ? this.farm.state.campaign.inheritance : districtOpen(this.farm.state, district),
      this.farm.state.time,
    );
    this.flora.update(t, lens, this.sun.target.position, budgets[this.quality].radius);
    this.river.update(t, lens);
    if (this.markers && this.visit.mode === 'strategy')
      landmarks.forEach((v, i) => {
        this.probe.set(v.x, v.y, v.z).project(this.camera.lens);
        const { x, y, z } = this.probe;
        this.events.marker(
          i,
          (x * 0.5 + 0.5) * this.canvas.clientWidth,
          (-y * 0.5 + 0.5) * this.canvas.clientHeight,
          z > -1 && z < 1 && Math.abs(x) < 0.96 && Math.abs(y) < 0.86,
        );
      });
    this.renderer.render(this.scene, lens);
    this.submitMs += (performance.now() - start - this.submitMs) * 0.045;
    if (this.loaded && !this.presented) {
      this.presented = true;
      this.loadMs = performance.now();
      this.events.ready();
    }
  };
  stats() {
    const gl = this.renderer.getContext(),
      ext = gl.getExtension('WEBGL_debug_renderer_info');
    const times = Array.from(this.times.subarray(0, Math.min(this.frames, this.times.length))).sort(
      (a, b) => a - b,
    );
    const mean = times.reduce((a, b) => a + b, 0) / Math.max(1, times.length);
    const p = (n: number) => times[Math.min(times.length - 1, Math.floor(times.length * n))] ?? 0;
    const info = this.renderer.info;
    const visit = this.visit.stats();
    return {
      fps: 1000 / mean,
      p50: p(0.5),
      p95: p(0.95),
      p99: p(0.99),
      frames: this.frames,
      loaded: this.loaded,
      loadMs: this.loadMs,
      cpuSubmitMs: this.submitMs,
      calls: info.render.calls,
      triangles: info.render.triangles,
      textures: info.memory.textures,
      geometries: info.memory.geometries,
      backend: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      resolution: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      quality: this.quality,
      light: this.light,
      camera: { ...this.camera.current },
      farmhouse: visit,
      visit,
      settlement: this.settlement.stats(),
      farm: this.farm.state,
      calendar: calendarAt(this.calendarTime ?? this.farm.state.time),
      wheelAngle: this.mill.wheel.rotation.x,
    };
  }
  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.listeners.abort();
    this.observer.disconnect();
    this.camera.dispose();
    this.visit.dispose();
    this.settlement.dispose();
    const done = new Set<T.Texture | T.Material | T.BufferGeometry>();
    this.scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      done.add(obj.geometry);
      if (obj instanceof T.InstancedMesh) obj.dispose();
      if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        done.add(m);
        for (const v of Object.values(m)) if (v instanceof T.Texture) done.add(v);
        if (m instanceof T.ShaderMaterial)
          for (const u of Object.values(m.uniforms)) if (u.value instanceof T.Texture) done.add(u.value);
      }
    });
    this.river.dispose();
    this.weather.dispose();
    done.forEach((v) => v.dispose());
    this.skies.forEach((t) => t?.dispose());
    this.sun.shadow.dispose();
    this.renderer.dispose();
  }
}
