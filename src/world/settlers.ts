import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import {
  compileSettlement,
  openingHour,
  secondsPerHour,
  settleAt,
  type SettlementPlan,
} from './settlement-plan';
import type { ValleyNavigation } from './navigation';
import { heightAt } from './land';
import { workshop } from './mesh-workshop';
import type { GroundPoint } from './barn-site';
import { deliveryPose, type Delivery, type Worker } from './delivery';

type State = ReturnType<typeof settleAt> & { carrying?: boolean };
const cloth = [0x6a483d, 0x354c56, 0x777146, 0x966347, 0x5c4d71, 0x456456];
const age = [0xd6c4a4, 0xe4cdb0, 0xc9be9b, 0xd7b28d, 0xcac0a6, 0xe6c9a0];
const modelPath = '/assets/settlers/';
const temp = new T.Vector3(),
  armDirection = new T.Vector3(),
  restDirection = new T.Vector3();
const parentTurn = new T.Quaternion(),
  turn = new T.Quaternion();

function shadowTexture() {
  const size = 48;
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(((x + 0.5) / size) * 2 - 1, ((y + 0.5) / size) * 2 - 1);
      rgba[(y * size + x) * 4 + 3] = Math.round(140 * Math.max(0, 1 - r * r) ** 2);
    }
  const texture = new T.DataTexture(rgba, size, size);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function humanDetails(model: T.Object3D, index: number, straw: T.MeshStandardMaterial) {
  const fabric = new T.Color(cloth[index]);
  model.traverse((o) => {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
    const material = o.material.clone();
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uFelt = { value: fabric };
      shader.fragmentShader =
        'uniform vec3 uFelt;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
        vec3 c=diffuseColor.rgb;
        float olive=smoothstep(.005,.043,c.g-c.b)*(1.-smoothstep(.0,.13,c.r-c.g));
        float textile=min(.85,olive*.81);
        float value=dot(c,vec3(.3,.55,.15));
        diffuseColor.rgb=mix(c,uFelt*value*2.35,textile);`,
          )
          .replace(
            '#include <lights_fragment_end>',
            '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.15,.128,.103);',
          );
    };
    material.customProgramCacheKey = () => 'meadow-villager-fabric';
    material.color.setHex(0xf4ead8);
    o.material = material;
  });
  const wool = new T.MeshStandardMaterial({ color: cloth[index], roughness: 1 });
  const trim = new T.MeshStandardMaterial({ color: age[index], roughness: 0.93 });
  const cap = new T.Group();
  const rim = [0.223, 0.166, 0.192, 0.181, 0.201, 0.229][index],
    high = [0.114, 0.067, 0.092, 0.117, 0.084, 0.141][index];
  const crown = new T.LatheGeometry(
    [
      [0, -0.013],
      [rim, -0.013],
      [rim, 0.008],
      [0.133, 0.032],
      [0.122, high * 0.88],
      [0.102, high],
      [0, high + 0.003],
    ].map(([r, y]) => new T.Vector2(r, y)),
    24,
  );
  const brim = new T.Mesh(crown, wool);
  brim.scale.z = 1.05;
  cap.add(brim);
  const binding = new T.Mesh(new T.TorusGeometry(0.129, 0.012, 6, 25), trim);
  binding.rotation.x = -Math.PI / 2;
  binding.position.y = 0.045;
  cap.add(binding);
  const held = new T.Group();
  if (index === 0) {
    const hay = new T.Mesh(new T.CylinderGeometry(0.099, 0.049, 0.32, 13, 3), straw);
    hay.rotation.z = Math.PI / 2;
    held.add(hay);
    const cord = new T.Mesh(new T.TorusGeometry(0.088, 0.012, 5, 16), wool);
    cord.rotation.y = Math.PI / 2;
    held.add(cord);
    const sprigs = workshop(held);
    for (let i = 0; i < 32; i++) {
      const a = i * 2.399;
      sprigs.beam(
        straw,
        [-0.144 + (i % 3) * 0.035, 0.051 * Math.cos(a), 0.047 * Math.sin(a)],
        [0.151 + (i % 7) * 0.016, 0.098 * Math.cos(a), 0.098 * Math.sin(a)],
        0.005,
        0.004,
        0.71 + (i % 6) * 0.06,
      );
    }
    sprigs.build(false);
  } else {
    const grip = new T.Mesh(new T.CylinderGeometry(0.019, 0.024, 0.33, 9), trim);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = 0.09;
    const head = new T.Mesh(
      index === 1
        ? new T.SphereGeometry(0.072, 12, 8).scale(0.84, 0.24, 1.34)
        : new T.BoxGeometry(0.145, 0.065, 0.09),
      wool,
    );
    head.position.z = 0.269;
    held.add(grip, head);
  }
  const skull = model.getObjectByName('Head');
  const hand = model.getObjectByName('RightHand');
  const arms = ['Left', 'Right'].map((side) => {
    const upper = model.getObjectByName(side + 'Arm')!;
    const fore = model.getObjectByName(side + 'ForeArm')!;
    const tip = model.getObjectByName(side + 'Hand')!;
    return { upper, fore, tip, upperRest: upper.quaternion.clone(), foreRest: fore.quaternion.clone() };
  });
  function aim(bone: T.Object3D, child: T.Object3D, rest: T.Quaternion, target: T.Vector3, root: T.Group) {
    root.localToWorld(target);
    bone.getWorldPosition(temp);
    bone.parent!.getWorldQuaternion(parentTurn).invert();
    armDirection.copy(target).sub(temp).applyQuaternion(parentTurn).normalize();
    restDirection.copy(child.position).normalize().applyQuaternion(rest);
    bone.quaternion.copy(turn.setFromUnitVectors(restDirection, armDirection)).multiply(rest);
    bone.updateWorldMatrix(false, true);
  }
  const target = new T.Vector3();
  const cargo = new T.Group();
  const sackMat = new T.MeshStandardMaterial({ color: 0xb59a71, roughness: 0.98 });
  const sack = new T.Mesh(
    new T.LatheGeometry(
      [
        [0, 0],
        [0.14, 0],
        [0.2, 0.045],
        [0.212, 0.16],
        [0.182, 0.267],
        [0.144, 0.324],
        [0.047, 0.36],
        [0.076, 0.388],
        [0, 0.403],
      ].map(([r, y]) => new T.Vector2(r, y)),
      20,
    ),
    sackMat,
  );
  const tie = new T.Mesh(new T.TorusGeometry(0.051, 0.009, 5, 16).rotateX(-Math.PI / 2), trim);
  tie.position.y = 0.36;
  cargo.add(sack, tie);
  cargo.position.set(0.007, 0.775, 0.283);
  cargo.rotation.z = -0.09;
  cargo.visible = false;
  function detail(
    root: T.Group,
    activity: State['activity'],
    time: number,
    walking: boolean,
    carrying: boolean,
  ) {
    root.updateMatrixWorld(true);
    const work = activity === 'feed' || activity === 'mill' || activity === 'carve';
    if (!walking || carrying)
      for (const [i, { upper, fore, tip, upperRest, foreRest }] of arms.entries()) {
        const side = i === 0 ? 1 : -1;
        const stroke = 0.5 + 0.5 * Math.sin(time * (activity === 'carve' ? 5.15 : 2.55));
        aim(
          upper,
          fore,
          upperRest,
          target.set(
            side * (work || carrying ? 0.24 : 0.265),
            work || carrying ? 1.13 : 1.04,
            work || carrying ? 0.155 : 0.018,
          ),
          root,
        );
        aim(
          fore,
          tip,
          foreRest,
          target.set(
            side * (work ? 0.15 : 0.235),
            carrying
              ? 0.953
              : work
                ? activity === 'carve' && i === 1
                  ? 1.01 + stroke * 0.28
                  : 0.976 + stroke * 0.055
                : 0.795,
            carrying ? 0.355 : work ? 0.31 + stroke * 0.14 : 0.036,
          ),
          root,
        );
      }
    if (skull) {
      root.worldToLocal(skull.getWorldPosition(cap.position));
      cap.position.y += 0.214;
      cap.position.z += 0.023;
      cap.rotation.x = work ? 0.1 : 0.014 * Math.sin(time * 1.45);
    }
    held.visible = work;
    cargo.visible = carrying;
    cargo.rotation.x = 0.06 + Math.sin(time * 8.15) * 0.024;
    if (work && hand) {
      root.worldToLocal(hand.getWorldPosition(held.position));
      held.position.z += index === 0 ? 0.077 : 0.016;
      held.rotation.x = activity === 'carve' ? 0.52 * Math.cos(time * 5.15) : 0.11 * Math.sin(time * 2.55);
    }
  }
  return { cap, held, cargo, detail };
}

function loadRig(
  gltf: GLTF,
  root: T.Group,
  plan: SettlementPlan,
  index: number,
  straw: T.MeshStandardMaterial,
) {
  const model = clone(gltf.scene);
  model.scale.setScalar(plan.scale);
  model.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.receiveShadow = true;
      // The ground contact is rendered separately so the shadow map stays cached while people walk.
      o.castShadow = false;
      o.frustumCulled = false;
    }
  });
  root.add(model);
  const human =
    plan.model === 'villager' ? humanDetails(model, index >= 6 ? index - 3 : index, straw) : undefined;
  if (human) root.add(human.cap, human.held, human.cargo);
  const mixer = new T.AnimationMixer(model);
  let action: T.AnimationAction | undefined;
  let last = '';
  const joint = model.getObjectByName(human ? 'RightForeArm' : 'head');
  return function pose(state: State, dt: number, time: number, reducedMotion: boolean) {
    const clipName =
      state.activity === 'walk'
        ? 'walk'
        : human
          ? ''
          : state.activity === 'graze'
            ? 'graze'
            : state.activity === 'root'
              ? 'root'
              : 'idle';
    if (clipName !== last) {
      const clip = T.AnimationClip.findByName(gltf.animations, clipName);
      const next = clip ? mixer.clipAction(clip).reset().play() : undefined;
      if (action && next && dt > 0 && !reducedMotion) action.crossFadeTo(next, 0.19, false);
      else action?.stop();
      action = next;
      last = clipName;
    }
    mixer.update(reducedMotion ? 0 : dt * (state.carrying ? 1.31 : 1));
    human?.detail(
      root,
      state.activity,
      reducedMotion ? 0 : time + index * 0.47,
      clipName === 'walk',
      !!state.carrying,
    );
    return joint?.quaternion.x ?? 0;
  };
}

export function createSettlement(
  renderer: T.WebGLRenderer,
  nav: ValleyNavigation,
  warn: (message: string) => void,
) {
  const group = new T.Group();
  group.name = 'The first settlers';
  const plan = compileSettlement(nav);
  const routePoints = plan.flatMap((actor) =>
    actor.legs.flatMap(
      (leg) =>
        leg?.path.flatMap<GroundPoint>((point, i, path) => {
          if (i === 0) return [point];
          const [x, z] = path[i - 1];
          const steps = Math.ceil(Math.hypot(point[0] - x, point[1] - z) / 0.25);
          return Array.from(
            { length: steps },
            (_, j): GroundPoint => [
              x + ((point[0] - x) * (j + 1)) / steps,
              z + ((point[1] - z) * (j + 1)) / steps,
            ],
          );
        }) ?? [],
    ),
  );
  const errors = plan.flatMap((a) =>
    a.legs.flatMap((leg, i) => (leg ? [] : [`${a.name}: ${a.stops[i].label}`])),
  );
  if (errors.length) warn('Some settlement paths are blocked. ' + errors.join('; '));
  const contacts = new T.MeshBasicMaterial({
    map: shadowTexture(),
    color: 0x11150e,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const contactPlane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const hayMap = new T.TextureLoader().load('/assets/farm/hay-diff.webp');
  hayMap.colorSpace = T.SRGBColorSpace;
  hayMap.wrapS = hayMap.wrapT = T.RepeatWrapping;
  const straw = new T.MeshStandardMaterial({
    color: 0xbba56d,
    map: hayMap,
    roughness: 0.99,
    vertexColors: true,
  });
  const transcode = new KTX2Loader().setTranscoderPath(modelPath).setWorkerLimit(2).detectSupport(renderer);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(transcode);
  const models = new Map<string, Promise<GLTF>>();
  const actors = plan.map((person, index) => {
    const root = new T.Group();
    root.name = person.name + ' · ' + person.role;
    const contact = new T.Mesh(contactPlane, contacts);
    contact.scale.set(
      person.model === 'villager' ? 0.69 : 0.96,
      1,
      person.model === 'villager' ? 0.54 : 1.45,
    );
    contact.visible = false;
    group.add(root, contact);
    const actor = {
      person,
      root,
      contact,
      state: settleAt(person, openingHour) as State,
      active: person.district === undefined,
      joint: 0,
      pose: undefined as ReturnType<typeof loadRig> | undefined,
    };
    let pending = models.get(person.model);
    if (!pending) {
      pending = loader.loadAsync(modelPath + person.model + '.glb');
      models.set(person.model, pending);
    }
    void pending
      .then((gltf) => {
        if (disposed) return;
        actor.pose = loadRig(gltf, root, person, index, straw);
      })
      .catch(() => {
        if (!disposed) warn('A settler model could not be opened. ' + person.role);
      });
    return actor;
  });
  let disposed = false;
  let fixedHour: number | undefined;
  let clock = openingHour;
  let elapsed = 0;
  const direction = new T.Vector3();
  const frustum = new T.Frustum(),
    clipFromWorld = new T.Matrix4(),
    bounds = new T.Sphere(new T.Vector3(), 1.42);
  function advance(
    time: number,
    dt: number,
    lens: T.Camera,
    reducedMotion: boolean,
    work: Delivery | null,
    enabled: (index: number) => boolean,
    workTime: number,
  ) {
    elapsed = time;
    clock = fixedHour ?? (openingHour + time / secondsPerHour) % 24;
    frustum.setFromProjectionMatrix(
      clipFromWorld.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse),
    );
    for (const a of actors) {
      a.active = a.person.district === undefined || enabled(a.person.district);
      if (!a.active) {
        a.contact.visible = a.root.visible = false;
        continue;
      }
      const state = work?.worker === a.person.id ? deliveryPose(work, workTime) : settleAt(a.person, clock);
      a.state = state;
      const ground = nav.surface(state.x, state.z) ?? heightAt(state.x, state.z);
      a.root.position.set(state.x, ground, state.z);
      const delta = state.face - a.root.rotation.y;
      a.root.rotation.y +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) *
        (fixedHour === undefined && dt > 0 ? 1 - Math.exp(-dt * 12) : 1);
      bounds.center.set(state.x, ground + 0.82, state.z);
      const visible =
        a.root.position.distanceToSquared(lens.position) < 125 * 125 && frustum.intersectsSphere(bounds);
      a.root.visible = visible;
      a.contact.visible = visible && !!a.pose;
      if (visible && a.pose) {
        a.contact.position.set(state.x, ground + 0.018, state.z);
        a.contact.rotation.y = a.root.rotation.y;
        a.joint = a.pose(state, dt, time, reducedMotion);
      }
    }
  }
  function stats() {
    return {
      hour: clock,
      day: 1 + Math.floor((openingHour + elapsed / secondsPerHour) / 24),
      errors,
      people: actors
        .filter((a) => a.active)
        .map(({ person, state, pose, joint }) => ({
          id: person.id,
          name: person.name,
          role: person.role,
          model: person.model,
          line: person.line,
          ...state,
          loaded: !!pose,
          joint,
        })),
    };
  }
  return {
    group,
    advance,
    stats,
    worker(district: number | undefined) {
      const id: Worker = district === 0 ? 'mara' : district === 1 ? 'petru' : 'reto';
      const actor = actors.find((a) => a.person.id === id && a.active && a.pose);
      return actor ? { id, from: [actor.state.x, actor.state.z] as GroundPoint } : undefined;
    },
    blocksFootprint(x: number, z: number, w: number, d: number) {
      return routePoints.some(([px, pz]) => Math.abs(x - px) < w + 0.25 && Math.abs(z - pz) < d + 0.25);
    },
    setHour(hour: number | undefined) {
      fixedHour = hour === undefined ? undefined : ((hour % 24) + 24) % 24;
    },
    blocks(x: number, z: number, toX: number, toZ: number) {
      return actors.some(({ person, state, pose, active }) => {
        if (!pose || !active) return false;
        const radius = person.model === 'pig' ? 0.56 : 0.44;
        const to = (toX - state.x) ** 2 + (toZ - state.z) ** 2;
        return to < radius * radius && to < (x - state.x) ** 2 + (z - state.z) ** 2;
      });
    },
    nearby(camera: T.Camera) {
      camera.getWorldDirection(direction);
      let distance = 3.45;
      let actor: (typeof actors)[number] | undefined;
      for (const a of actors) {
        const dx = a.state.x - camera.position.x,
          dz = a.state.z - camera.position.z;
        const length = Math.hypot(dx, dz);
        if (a.active && a.pose && length < distance && dx * direction.x + dz * direction.z > length * 0.42) {
          actor = a;
          distance = length;
        }
      }
      return actor
        ? { id: actor.person.id, name: actor.person.name, role: actor.person.role, line: actor.person.line }
        : undefined;
    },
    dispose() {
      disposed = true;
      transcode.dispose();
      contacts.map?.dispose();
      hayMap.dispose();
    },
  };
}
