import * as T from 'three';
import { scanned } from './building-material';
import { workshop, type Point } from './mesh-workshop';
import { heightAt } from './land';
import { bridgeFloor, cave, market, observatory, overlook, regionFarms, stonebridge } from './valley-layout';
import { cottageSize, scopeFloor, supplies } from './region-sites';
import { districtOpen, scopeOpen } from './campaign';
import type { FarmProgress } from './farm-economy';
import { boulderSpecimen } from './river/scenery';

function materials() {
  const surfaces = {
    stone: scanned('rubble', 0xe0d5c3, 0.76),
    mortar: scanned('lime', 0xd6c6ab, 0.56),
    oak: scanned('oak', 0xc6a37b, 0.68),
    hard: scanned('oak', 0x907253, 0.7),
    tile: scanned('slate', 0xa3a5a2, 0.71),
    moss: scanned('rubble', 0x9ca189, 0.65),
    brass: new T.MeshStandardMaterial({ color: 0xb1986f, metalness: 0.63, roughness: 0.51 }),
    iron: new T.MeshStandardMaterial({ color: 0x433f37, metalness: 0.48, roughness: 0.61 }),
    linen: new T.MeshStandardMaterial({ color: 0xa68b63, roughness: 0.98 }),
    paper: new T.MeshStandardMaterial({ color: 0xe5cc92, roughness: 0.9 }),
    ember: new T.MeshStandardMaterial({ color: 0xffc48d, emissive: 0xff9f4c, emissiveIntensity: 1.55 }),
    glass: new T.MeshStandardMaterial({ color: 0x4d817f, metalness: 0.61, roughness: 0.24 }),
    pane: new T.MeshStandardMaterial({
      color: 0x525e59,
      metalness: 0.3,
      roughness: 0.42,
      emissive: 0xffae5f,
      emissiveIntensity: 0,
    }),
  };
  for (const surface of Object.values(surfaces)) {
    surface.vertexColors = true;
    surface.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        outgoingLight += diffuseColor.rgb * vec3(.12,.111,.095);
        #include <opaque_fragment>`,
      );
    };
  }
  return surfaces;
}
type Surfaces = ReturnType<typeof materials>;
type Workshop = ReturnType<typeof workshop>;
const tone = (n: number) => 0.77 + 0.22 * (0.5 + 0.5 * Math.sin(n * 2.347));
const range = (n: number, min: number, max: number) => min + (max - min) * (0.5 + 0.5 * Math.sin(n * 25.913));
const tileTilt = new T.Vector3(0, 0, 1);

function stone(w: Workshop, surface: T.Material, at: Point, size: Point, seed: number) {
  w.add(
    boulderSpecimen(seed)
      .scale(...size)
      .rotateZ(range(seed, -0.27, 0.25))
      .rotateY(seed * 2.39)
      .translate(...at),
    surface,
    tone(seed),
  );
}

function position(x: number, y: number, z: number) {
  const group = new T.Group();
  group.position.set(x, y, z);
  return group;
}

function stack(w: Workshop, s: Surfaces, x: number, y: number, z: number, length: number, n: number) {
  for (let i = 0; i < n; i++) {
    const level = Math.floor(i / 4),
      across = i % 4;
    const tx = x + (across - 1.5) * 0.24 + level * 0.045,
      ty = y + 0.123 + level * 0.21;
    const size = 0.11 + (i % 3) * 0.008;
    w.add(
      new T.CylinderGeometry(size, size * 0.92, length + range(i, -0.12, 0.12), 8)
        .rotateX(Math.PI / 2)
        .translate(tx, ty, z),
      s.hard,
      tone(i),
    );
    for (const end of [-1, 1])
      w.add(
        new T.CircleGeometry(size * 0.83, 12)
          .rotateY(end === 1 ? 0 : Math.PI)
          .translate(tx, ty, z + end * (length + range(i, -0.12, 0.12)) * 0.502),
        s.oak,
        tone(i),
      );
  }
}

function stoneCrossing(s: Surfaces) {
  const crossing = new T.Group();
  crossing.name = stonebridge.name;
  const deck = workshop(crossing),
    z = stonebridge.z;
  const arches = [
    [-4.7, 1.1],
    [1.84, 7.53],
    [8.32, 13.63],
  ] as const;
  for (const [a, b] of arches) {
    const center = (a + b) / 2,
      radius = (b - a) / 2;
    const face = new T.Shape();
    face.moveTo(a, -2.36);
    face.lineTo(a, bridgeFloor(a) - 0.11);
    for (let i = 1; i <= 12; i++) {
      const x = a + ((b - a) * i) / 12;
      face.lineTo(x, bridgeFloor(x) - 0.11);
    }
    face.lineTo(b, -2.36);
    for (let i = 0; i <= 26; i++) {
      const angle = (Math.PI * i) / 26;
      face.lineTo(center + radius * Math.cos(angle), -2.34 + 1.24 * Math.sin(angle));
    }
    face.closePath();
    const fill = new T.ExtrudeGeometry(face, { depth: 3.18, bevelEnabled: false, curveSegments: 2 });
    const uv = fill.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.56, uv.getY(i) * 0.52);
    deck.add(fill.translate(0, 0, z - 1.59), s.stone, 0.82);
    for (const side of [-1, 1])
      for (let i = 0; i < 17; i++) {
        const angle = ((i + 0.5) * Math.PI) / 17;
        const x = center + radius * Math.cos(angle),
          y = -2.24 + 1.28 * Math.sin(angle);
        const tilt = new T.Quaternion().setFromAxisAngle(tileTilt, (Math.PI / 2 - angle) * 0.73);
        deck.box(s.stone, [x, y, z + side * 1.6], [0.39, 0.24, 0.14], tone(i + center), tilt);
      }
  }
  for (const [a, b] of [
    [stonebridge.west, -4.7],
    [1.1, 1.84],
    [7.53, 8.32],
    [13.63, stonebridge.east],
  ]) {
    const center = (a + b) / 2,
      top = bridgeFloor(center),
      low = -2.75;
    deck.box(s.stone, [center, (top + low) / 2, z], [b - a + 0.13, top - low, 3.35], tone(a));
    for (const end of [-1, 1])
      deck.add(
        new T.DodecahedronGeometry(1, 0)
          .scale((b - a) * 0.49, 0.62, 0.48)
          .translate(center, -1.95, z + end * 1.68),
        s.stone,
        0.81,
      );
  }
  const count = 38,
    length = (stonebridge.east - stonebridge.west) / count;
  for (let i = 0; i < count; i++) {
    const x = stonebridge.west + (i + 0.5) * length,
      y = bridgeFloor(x);
    const angle = Math.atan2(bridgeFloor(x + 0.16) - bridgeFloor(x - 0.16), 0.32);
    const rise = new T.Quaternion().setFromAxisAngle(tileTilt, angle);
    deck.box(s.stone, [x, y - 0.105, z], [length + 0.016, 0.203, 3.33], tone(i * 3), rise);
    for (let j = 0; j < 5; j++)
      deck.box(
        s.stone,
        [x + range(i + j, -0.025, 0.025), y + 0.008, z + (j - 2) * 0.581],
        [length * 0.977, 0.045, 0.57],
        tone(i * 13 + j),
        rise,
      );
    for (const side of [-1, 1]) {
      deck.box(
        s.stone,
        [x, y + 0.269, z + side * 1.55],
        [length + 0.021, 0.539, 0.31],
        tone(i * 7 + side),
        rise,
      );
      deck.box(
        s.stone,
        [x, y + 0.558, z + side * 1.55],
        [length + 0.022, 0.134, 0.37],
        tone(i * 11 + side),
        rise,
      );
    }
  }
  deck.build();
  return crossing;
}

function crate(w: Workshop, s: Surfaces, x: number, y: number, z: number, k = 1) {
  w.box(s.hard, [x, y + 0.24 * k, z], [0.62 * k, 0.48 * k, 0.56 * k], 0.77);
  for (let i = 0; i < 4; i++)
    for (const side of [-1, 1]) {
      w.box(
        s.oak,
        [x, y + (i + 0.5) * 0.119 * k, z + side * 0.29 * k],
        [0.65 * k, 0.115 * k, 0.035 * k],
        tone(i + 1),
      );
      w.box(
        s.hard,
        [x + side * 0.28 * k, y + (i + 0.5) * 0.119 * k, z],
        [0.045 * k, 0.115 * k, 0.57 * k],
        tone(i + 2),
      );
    }
  w.beam(
    s.oak,
    [x - 0.3 * k, y + 0.07 * k, z + 0.32 * k],
    [x + 0.3 * k, y + 0.43 * k, z + 0.32 * k],
    0.052 * k,
    0.04 * k,
  );
}

function lantern(parent: T.Group, s: Surfaces, x: number, y: number, z: number, intensity: number) {
  const w = workshop(parent);
  w.box(s.hard, [x, y - 0.2, z], [0.31, 0.06, 0.24]);
  w.add(new T.CylinderGeometry(0.123, 0.092, 0.26, 6).translate(x, y, z), s.iron, 0.87);
  for (let i = 0; i < 6; i++) {
    const a = (2 * Math.PI * i) / 6;
    w.box(
      s.ember,
      [x + Math.sin(a) * 0.105, y, z + Math.cos(a) * 0.105],
      [0.055, 0.141, 0.04],
      1,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a),
    );
  }
  w.add(new T.ConeGeometry(0.15, 0.16, 6).translate(x, y + 0.185, z), s.iron);
  w.build(false);
  return { parent, position: new T.Vector3(x, y, z + 0.04), intensity, distance: 8 };
}

function loom(parent: T.Group, s: Surfaces) {
  const stand = position(2.4, 0, -0.64);
  stand.rotation.y = -Math.PI / 2;
  const w = workshop(stand);
  for (const x of [-0.56, 0.56]) {
    for (const z of [-0.35, 0.32]) {
      w.beam(s.hard, [x, 0, z], [x, 1.66 + 0.23 * Number(z < 0), z], 0.09, 0.085);
      w.beam(s.oak, [x, 0.97, -0.36], [x, 0.83, 0.33], 0.092);
    }
    w.beam(s.oak, [x, 0.11, 0.41], [x - 0.12, 0.13, -0.4], 0.09, 0.05);
    w.beam(s.hard, [x, 0.27, 0.25], [x, 0.95, -0.3], 0.077);
  }
  for (const [y, z] of [
    [0.23, -0.33],
    [1.68, -0.31],
    [1.4, 0.29],
    [0.8, 0.34],
    [1.11, -0.19],
  ])
    w.beam(s.oak, [-0.62, y, z], [0.62, y, z], 0.086, 0.075);
  for (let i = 0; i < 27; i++) {
    const x = (i - 13) * 0.033;
    w.beam(s.linen, [x, 1.59, -0.28], [x, 0.87, 0.341], 0.005, 0.004, 0.75 + (i % 6) * 0.04);
  }
  const clothMat = new T.MeshStandardMaterial({ color: 0x9a6f53, roughness: 0.99, vertexColors: true });
  const textile = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -0.59);
  w.box(clothMat, [0, 0.974, 0.265], [0.79, 0.215, 0.014], 0.98, textile);
  for (let i = 0; i < 25; i++)
    w.beam(
      s.linen,
      [-0.395 + (i % 4) * 0.003, 0.898 + i * 0.006, 0.34 - i * 0.0024],
      [0.395 - (i % 3) * 0.008, 0.898 + i * 0.006, 0.34 - i * 0.0024],
      0.0035,
      0.004,
      0.8 + (i % 5) * 0.043,
    );
  w.build();
  parent.add(stand);
}

function cottage(site: (typeof regionFarms)[number], s: Surfaces, index: number) {
  const group = position(site.x, site.floor, site.z);
  group.name = site.name;
  const ruin = new T.Group(),
    frame = new T.Group(),
    home = new T.Group();
  group.add(ruin, frame, home);
  const w = cottageSize.width / 2,
    d = cottageSize.depth / 2,
    door = cottageSize.door / 2;
  const base = workshop(group);
  base.box(s.stone, [0, -0.17, 0], [w * 2 + 0.18, 0.42, d * 2 + 0.2], 0.91);
  base.box(s.stone, [0, -0.13, d + 0.25], [1.68, 0.22, 0.59], 0.95);
  for (const z of [-d, d])
    for (let i = 0; i < 15; i++) {
      const x = (i - 7) * 0.449;
      base.box(s.stone, [x, 0.07, z], [0.447, 0.2, 0.36], tone(i + 1));
      if (z < 0 || Math.abs(x) > door) base.box(s.stone, [x, 0.27, z], [0.447, 0.23, 0.33], tone(i + 2));
    }
  for (const x of [-w, w])
    for (let i = 0; i < 12; i++)
      base.box(s.stone, [x, 0.17, (i - 5.5) * 0.44], [0.36, 0.4, 0.439], tone(i + 3));
  base.build();

  const broken = workshop(ruin);
  for (let i = 0; i < 19; i++) {
    const z = -2.24 + (i % 6) * 0.34,
      x = -3.27 + (i % 3) * 0.035;
    stone(
      broken,
      i % 5 === 0 ? s.moss : s.stone,
      [x, 0.42 + Math.floor(i / 6) * 0.27, z],
      [0.34, 0.26, 0.38],
      i + 39,
    );
  }
  for (let i = 0; i < 10; i++)
    stone(
      broken,
      i % 3 === 0 ? s.moss : s.stone,
      [-3.13 + (i % 6) * 0.39, 0.41 + Math.floor(i / 6) * 0.22, -2.61],
      [0.39, 0.26, 0.31],
      i + 141,
    );
  broken.beam(s.hard, [-3.04, 0.33, -2.32], [-3.15, 1.66, -2.4], 0.22, 0.19, 0.75);
  for (let i = 0; i < 35; i++) {
    const z = range(i + 24, -d + 0.19, d - 0.37),
      side = i % 2 === 0 ? -1 : 1;
    stone(
      broken,
      i % 4 === 0 ? s.moss : s.stone,
      [side * range(i + 7, 2.1, 3.55), range(i + 8, 0.15, 0.46), z],
      [range(i, 0.2, 0.59), range(i + 51, 0.16, 0.34), range(i + 88, 0.26, 0.56)],
      i + 12,
    );
  }
  broken.beam(s.hard, [-3, 0.38, -1.7], [0.7, 1.1, -0.38], 0.23);
  broken.beam(s.oak, [2.8, 0.56, -1.7], [-2.2, 0.23, 1.9], 0.17);
  broken.build();

  const timber = workshop(frame);
  const wallTop = 2.58;
  for (const x of [-w, w]) for (const z of [-d, d]) timber.beam(s.hard, [x, 0.34, z], [x, wallTop, z], 0.26);
  for (const z of [-d, d]) {
    timber.beam(s.hard, [-w, wallTop, z], [w, wallTop, z], 0.21);
    for (const side of [-1, 1]) {
      timber.beam(s.hard, [side * (w + 0.45), wallTop - 0.12, z], [0, 4.96, z], 0.2);
      timber.beam(s.hard, [side * (w - 0.12), wallTop - 0.14, z], [side * (w - 0.96), 1.52, z], 0.16);
    }
  }
  for (const side of [-1, 1]) timber.beam(s.hard, [side * w, wallTop, -d], [side * w, wallTop, d], 0.2);
  for (const x of [-door - 0.05, door + 0.05]) timber.beam(s.hard, [x, 0.0, d], [x, 2.32, d], 0.18);
  timber.box(s.hard, [0, 2.31, d], [1.85, 0.19, 0.24]);
  timber.build();

  const house = workshop(home);
  const limestone = index === 0 ? s.mortar : s.oak;
  house.box(limestone, [0, 1.45, -d], [w * 2 - 0.11, 2.03, 0.22], 0.91);
  for (const side of [-1, 1]) {
    house.box(limestone, [side * w, 1.47, 0], [0.22, 2.09, d * 2 - 0.1], 0.91);
    const center = side * 2.03;
    house.box(limestone, [center, 0.75, d], [2.49, 0.72, 0.24], 0.93);
    house.box(limestone, [center, 2.2, d], [2.49, 0.71, 0.24], 0.97);
    for (const x of [side * 1.04, side * 3.0]) house.box(limestone, [x, 1.45, d], [0.51, 0.8, 0.24], 0.95);
    house.box(s.hard, [center, 1.43, d - 0.06], [1.38, 0.68, 0.14], 0.72);
    house.box(s.pane, [center, 1.43, d + 0.023], [0.98, 0.49, 0.032], 0.68);
    for (const x of [center - 0.6, center, center + 0.6])
      house.box(s.oak, [x, 1.43, d + 0.1], [0.075, 0.65, 0.085]);
    for (const y of [1.12, 1.43, 1.77]) house.box(s.hard, [center, y, d + 0.11], [1.36, 0.062, 0.105]);
    for (const x of [center - 0.8, center + 0.8]) {
      for (let i = 0; i < 4; i++)
        house.box(s.oak, [x + (i - 1.5) * 0.071, 1.44, d + 0.16], [0.069, 0.73, 0.079], tone(i + side));
      for (const y of [1.27, 1.59]) house.box(s.iron, [x, y, d + 0.203], [0.29, 0.032, 0.024], 0.88);
    }
    house.box(s.hard, [center, 1.06, d + 0.18], [1.44, 0.095, 0.43]);
  }
  house.box(limestone, [0, 2.48, d], [1.58, 0.22, 0.23]);
  for (let i = 0; i < 38; i++) {
    const x = (i - 18.5) * 0.176,
      top = 4.91 - Math.abs(x) * 0.63;
    for (const z of [-d, d]) {
      if (Math.abs(x) < 0.67 && i % 3 !== 0) {
        house.box(s.oak, [x, 2.83, z], [0.175, 0.48, 0.146], tone(i));
        house.box(s.oak, [x, (3.66 + top) / 2, z], [0.175, top - 3.66, 0.146], tone(i));
      } else house.box(s.oak, [x, (2.57 + top) / 2, z], [0.175, top - 2.57, 0.146], tone(i));
    }
    house.box(s.oak, [x, 0.008, 0], [0.173, 0.037, 5.27], tone(i));
  }
  for (const side of [-1, 1]) {
    const tilt = new T.Quaternion().setFromAxisAngle(tileTilt, -side * Math.atan(0.63));
    house.box(s.hard, [side * 1.91, 3.72, 0], [4.54, 0.12, 6.52], 0.93, tilt);
    for (let i = 0; i < 15; i++)
      for (let j = 0; j < 20; j++) {
        const x = side * (0.1 + i * 0.259),
          z = (j - 9.5) * 0.327 + ((i % 2) - 0.5) * 0.088;
        house.box(s.tile, [x, 5.03 - Math.abs(x) * 0.63, z], [0.371, 0.053, 0.328], tone(i * 31 + j), tilt);
      }
  }
  for (let i = 0; i < 20; i++) house.box(s.tile, [0, 5.08, (i - 9.5) * 0.327], [0.24, 0.105, 0.348], tone(i));
  for (let i = 0; i < 9; i++)
    house.box(s.stone, [2.12, 3.99 + i * 0.138, -1.88], [0.67, 0.132, 0.66], tone(i));
  house.box(s.stone, [2.12, 5.29, -1.88], [0.82, 0.14, 0.81]);
  for (let i = 0; i < 9; i++)
    house.box(s.oak, [0.88 + i * 0.152, 1.08, d + 0.17], [0.15, 2.11, 0.083], tone(i));
  for (const y of [0.48, 1.65]) house.box(s.iron, [1.38, y, d + 0.227], [0.96, 0.06, 0.03]);
  house.box(s.iron, [0.94, 1.05, d + 0.232], [0.032, 0.094, 0.035], 0.78);
  house.box(s.oak, [-2.76, 0.46, d - 0.35], [0.75, 0.074, 0.54], 0.94);
  house.box(s.hard, [-2.38, 0.52, -1.26], [1.35, 0.1, 1.33]);
  for (const x of [-2.88, -1.92])
    for (const z of [-1.77, -0.72]) house.box(s.hard, [x, 0.26, z], [0.09, 0.54, 0.092]);
  crate(house, s, 2.48, 0, -1.96, 1.11);
  crate(house, s, 2.4, 0.53, -1.93, 0.74);
  house.box(s.oak, [2.46, 0.72, 1.39], [0.91, 0.094, 1.54]);
  house.box(s.linen, [2.46, 0.87, 1.38], [0.77, 0.25, 1.37], 0.88);
  house.box(s.paper, [2.48, 1.03, 1.82], [0.64, 0.08, 0.36], 0.95);
  stack(house, s, -2.61, 0, 0.65, 0.61, 6);
  house.build();
  if (index === 0) loom(home, s);
  return { group, ruin, frame, home };
}

function marketStall(s: Surfaces) {
  const group = position(market.x, market.floor, market.z),
    w = workshop(group);
  group.name = market.name;
  for (const x of [-3.16, 3.16])
    for (const z of [-1.93, 1.28]) {
      w.box(s.stone, [x, -0.02, z], [0.34, 0.2, 0.34]);
      w.beam(s.hard, [x, 0.08, z], [x, 2.83 + 0.18 * (z < 0 ? 1 : 0), z], 0.18);
      w.beam(s.oak, [x, 2.46, z], [x + (x < 0 ? 0.65 : -0.65), 2.95, z], 0.11);
    }
  for (const z of [-2, 1.4]) w.beam(s.hard, [-3.47, 2.98, z], [3.47, 2.98, z], 0.14);
  for (const x of [-3.34, -1.72, 0, 1.72, 3.34]) w.beam(s.oak, [x, 3.02, -2], [x, 2.89, 1.55], 0.1);
  w.box(s.oak, [0, 1.04, -0.98], [5.5, 0.12, 0.87], 0.99);
  for (const x of [-2.62, -0.91, 0.91, 2.62]) w.box(s.hard, [x, 0.54, -0.98], [0.15, 1.04, 0.61], 0.8);
  for (const z of [-1.82, -2.15])
    for (let i = 0; i < 5; i++) w.box(s.oak, [(i - 2) * 0.94, 0.26, z], [0.89, 0.51, 0.37], tone(i));
  for (const x of [-2.25, 0.25, 1.38]) crate(w, s, x, 1.1, -1.06, 0.65 + Math.abs(x) * 0.06);
  w.box(s.hard, [0, 2.56, 1.31], [1.86, 0.34, 0.11]);
  for (let i = 0; i < 3; i++) w.box(s.brass, [(i - 1) * 0.33, 2.56, 1.38], [0.17, 0.071, 0.016], 1);
  for (let i = 0; i < 14; i++)
    for (let layer = 0; layer < 2; layer++) {
      const x = (i - 6.5) * 0.51,
        z = -2.51 + Math.sin(i * 0.22) * 0.28;
      stone(
        w,
        i % 5 === 0 ? s.moss : s.stone,
        [x, 0.13 + layer * 0.23, z],
        [0.41, 0.2, 0.26],
        i + 72 * layer,
      );
    }
  w.box(s.oak, [-2.15, 0.42, 2.82], [1.81, 0.086, 0.4], 0.87);
  for (const x of [-2.94, -1.34]) w.box(s.stone, [x, 0.2, 2.82], [0.36, 0.41, 0.38], 0.83);
  for (const [x, z, k] of [
    [2.61, -0.94, 0.88],
    [3.43, -1.77, 0.98],
    [-3.11, -2.61, 1.1],
  ])
    crate(w, s, x, 0, z, k);
  w.build();
  const awning = new T.PlaneGeometry(7.13, 4.09, 49, 22).rotateX(-Math.PI / 2);
  const positions = awning.attributes.position,
    colors = [];
  const rust = new T.Color(0x814939),
    flax = new T.Color(0xc8ad85);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getZ(i);
    positions.setY(i, 3.05 - 0.075 * z + Math.sin(z * 1.18) * 0.14 - Math.cos(x * 5.34) * 0.032);
    const stripe = Math.floor((x + 3.565) * 1.27) % 3;
    colors.push(
      ...(stripe === 0 ? rust : flax)
        .clone()
        .multiplyScalar(tone(i % 50) * 0.98)
        .toArray(),
    );
  }
  awning.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  awning.computeVertexNormals();
  const canopy = new T.Mesh(
    awning,
    new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.98, vertexColors: true }),
  );
  canopy.position.z = -0.52;
  canopy.castShadow = canopy.receiveShadow = true;
  group.add(canopy);
  const light = lantern(group, s, -2.97, 1.84, 0.85, 12);
  return { group, light };
}

function grotto(s: Surfaces) {
  const group = position(cave.x, cave.floor, cave.z);
  group.name = cave.name;
  const w = workshop(group);
  for (const side of [-1, 1])
    for (let i = 0; i < 31; i++) {
      const xx = side * range(i + side * 7, 3.67, 7.85),
        zz = range(i + 58, -7.3, 4.23);
      const ground = heightAt(cave.x + xx, cave.z + zz) - cave.floor;
      const height = range(i + 42, 0.51, 1.66);
      stone(
        w,
        i % 4 === 0 ? s.moss : s.stone,
        [xx, ground + height * range(i, 0.21, 0.69), zz],
        [range(i + 12, 0.73, 1.98), height, range(i + 77, 0.75, 1.92)],
        i + 20 * side,
      );
    }
  for (let i = 0; i < 16; i++) {
    const x = range(i, -4.43, 4.62),
      z = range(i + 20, -5.3, 1.19);
    stone(
      w,
      i % 5 === 0 ? s.moss : s.stone,
      [x, range(i + 3, 2.65, 3.58) - Math.abs(x) * 0.25, z],
      [range(i + 74, 0.61, 1.35), range(i + 16, 0.46, 1.34), range(i + 11, 0.9, 1.73)],
      i + 92,
    );
  }
  stone(w, s.stone, [-2.13, 1.19, 3.52], [0.82, 1.61, 0.91], 4);
  stone(w, s.moss, [2.06, 1.18, 3.96], [0.86, 1.53, 1.08], 11);
  stone(w, s.stone, [0.11, 3.05, 3.43], [2.91, 0.54, 1.97], 22);
  stone(w, s.moss, [-0.62, 3.69, 2.29], [2.67, 0.43, 2.2], 64);
  for (let i = 0; i < 28; i++) {
    const x = (i % 2 ? 1 : -1) * range(i, 1.57, 5.17),
      z = range(i + 3, 4.1, 7.8);
    stone(
      w,
      i % 4 === 0 ? s.moss : s.stone,
      [x, heightAt(cave.x + x, cave.z + z) - cave.floor + 0.072, z],
      [range(i + 12, 0.11, 0.44), range(i + 53, 0.08, 0.23), range(i + 9, 0.09, 0.38)],
      i + 237,
    );
  }
  w.box(s.stone, [0, -0.13, -0.65], [5.53, 0.2, 9.95], 0.46);
  for (let n = 0; n < 27; n++) {
    const x = range(n + 11, -2.61, 2.6),
      z = range(n + 37, -4.18, 4.14);
    w.box(
      n % 5 === 0 ? s.moss : s.stone,
      [x, -0.035, z],
      [range(n, 0.27, 0.68), 0.086, range(n + 12, 0.28, 0.74)],
      0.59,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), range(n + 63, -0.74, 0.64)),
    );
  }
  for (let i = 0; i < 15; i++)
    stone(
      w,
      s.stone,
      [range(i + 40, -2.45, 2.36), -0.11, range(i + 61, -3.62, 3.25)],
      [range(i + 19, 0.17, 0.48), range(i + 18, 0.067, 0.12), range(i + 14, 0.16, 0.35)],
      i + 69,
    );
  w.box(s.stone, [0, 1.39, -4.36], [5.6, 3, 0.43], 0.73);
  w.box(s.stone, [0.64, 0.44, -2.97], [1.93, 0.89, 0.77], 0.84);
  w.box(s.hard, [0.64, 1.08, -2.94], [1.9, 0.43, 0.475], 0.88);
  w.box(s.stone, [-1.59, 0.48, -2.51], [0.94, 0.97, 0.74], 0.86);
  const pageTilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), 0.14);
  w.box(s.paper, [-1.57, 0.978, -2.53], [0.48, 0.018, 0.32], 0.87, pageTilt);
  for (let i = 0; i < 5; i++)
    w.box(s.hard, [-1.59, 0.991, -2.65 + i * 0.036], [0.34 - i * 0.019, 0.009, 0.012], 0.72, pageTilt);
  w.build();
  const sides = 26,
    rings = 23,
    p: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI,
        end = j / rings,
        z = end * 9.15 - 4.68;
      const span = (j > rings - 5 ? 2.45 : 2.99) + range(j * 3 - i * 0.49, -0.13, 0.205);
      const high = 2.73 + Math.sin(z * 0.93) * 0.27 + range(i + j * 3, -0.17, 0.2);
      p.push(Math.cos(a) * span, Math.sin(a) * high - 0.12, z);
      uv.push(i * 0.092, j * 0.096);
      if (i > 0 && j > 0) {
        const k = j * (sides + 1) + i,
          l = k - sides - 1;
        ix.push(l - 1, k - 1, l, l, k - 1, k);
      }
    }
  const shell = new T.BufferGeometry();
  shell.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  shell.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  shell.setAttribute(
    'color',
    new T.Float32BufferAttribute(
      p.map(() => 0.8),
      3,
    ),
  );
  shell.setIndex(ix);
  shell.computeVertexNormals();
  const wall = s.stone.clone();
  wall.side = T.DoubleSide;
  const ceiling = new T.Mesh(shell, wall);
  ceiling.castShadow = ceiling.receiveShadow = true;
  group.add(ceiling);
  const fronts = [];
  const marks: readonly (readonly (readonly [number, number])[])[] = [
    [
      [0, 0.026],
      [-0.028, -0.016],
      [0.028, -0.016],
      [0, 0.026],
      [0, -0.035],
    ],
    [
      [-0.03, 0.01],
      [-0.014, 0.022],
      [0.01, 0.009],
      [0.025, 0.018],
    ],
    [
      [-0.034, -0.02],
      [-0.009, 0.028],
      [0.008, 0.003],
      [0.021, 0.021],
      [0.035, -0.02],
    ],
    [
      [0, 0.029],
      [0, -0.03],
      [-0.028, 0.002],
      [0.028, 0.002],
    ],
  ];
  for (let i = 0; i < 3; i++) {
    const housing = position(0.06 + i * 0.56, 1.13, -2.665);
    const parts = workshop(housing);
    parts.add(new T.CylinderGeometry(0.235, 0.228, 0.088, 36).rotateX(Math.PI / 2), s.brass, 0.74);
    parts.add(new T.TorusGeometry(0.221, 0.013, 8, 36).translate(0, 0, 0.05), s.iron, 0.83);
    parts.add(new T.TorusGeometry(0.136, 0.008, 7, 33).translate(0, 0, 0.052), s.iron, 0.92);
    for (let n = 0; n < 4; n++) {
      const angle = (Math.PI * n) / 2;
      const x = Math.sin(angle) * 0.178,
        y = Math.cos(angle) * 0.178;
      const rune = marks[n];
      for (let j = 1; j < rune.length; j++) {
        const [ax, ay] = rune[j - 1],
          [bx, by] = rune[j];
        parts.beam(s.iron, [x + ax, y + ay, 0.053], [x + bx, y + by, 0.053], 0.009, 0.006, 0.94);
      }
    }
    parts.build();
    const rotor = position(0, 0, 0.063),
      moving = workshop(rotor);
    moving.add(new T.CylinderGeometry(0.126, 0.127, 0.035, 26).rotateX(Math.PI / 2), s.hard, 0.94);
    moving.beam(s.brass, [0, -0.021, 0.024], [0, 0.113, 0.029], 0.025, 0.018, 0.98);
    moving.add(new T.SphereGeometry(0.027, 10, 7).scale(1, 1, 0.43).translate(0, 0, 0.036), s.brass);
    moving.build();
    housing.add(rotor);
    group.add(housing);
    fronts.push(rotor);
  }
  const drawer = position(0.64, 0.888, -2.79);
  const trim = workshop(drawer);
  trim.box(s.oak, [0, 0, 0], [0.97, 0.145, 0.45], 0.91);
  trim.box(s.brass, [0, 0, 0.242], [0.16, 0.045, 0.045]);
  trim.box(s.paper, [0.1, 0.084, 0], [0.37, 0.027, 0.27], 0.96);
  trim.build();
  group.add(drawer);
  const cue = lantern(group, s, -1.63, 1.3, 1.49, 12);
  const back = lantern(group, s, 1.69, 1.48, -2.17, 14);
  cue.distance = 4.2;
  back.distance = 4.9;
  return { group, fronts, drawer, lights: [cue, back] };
}

function surveyScope(s: Surfaces) {
  const floor = scopeFloor(),
    group = position(observatory.x, floor, observatory.z);
  group.name = observatory.name;
  const restoration = new T.Group(),
    roof = new T.Group(),
    wreck = new T.Group();
  group.add(restoration, roof, wreck);
  const w = workshop(group),
    fragment = workshop(wreck),
    walls = workshop(restoration);
  const piers = [
    [-2.7, -2.49],
    [2.7, -2.49],
    [-2.7, 2.49],
    [2.7, 2.49],
  ] as const;
  w.box(s.stone, [0, -0.18, 0], [6.02, 0.36, 5.57], 0.88);
  const lowest = Math.min(...piers.map(([x, z]) => heightAt(observatory.x + x, observatory.z + z)));
  if (lowest < floor - 0.23)
    w.box(
      s.stone,
      [0, (lowest - floor - 0.28) / 2, 0],
      [5.7, Math.max(0.15, floor - lowest - 0.2), 5.24],
      0.8,
    );
  w.box(s.stone, [0, -0.15, 2.83], [1.65, 0.18, 0.48], 0.93);
  for (const [x, z] of piers)
    for (let j = 0; j < 8; j++)
      w.box(s.stone, [x, 0.235 + j * 0.28, z], [0.56 + (j % 2) * 0.15, 0.275, 0.56], tone(x * 3 + j));
  for (let i = 0; i < 13; i++) {
    const offset = (i - 6) * 0.439;
    for (let row = 0; row < 8; row++) {
      const y = 0.16 + row * 0.296;
      for (const side of [-1, 1]) {
        const sill = side > 0 && Math.abs(offset) < 0.76;
        if (!sill)
          (row < 2 + ((i * 3) % 4) ? w : walls).box(
            s.stone,
            [offset, y, side * 2.61],
            [0.435, 0.29, 0.45],
            tone(row + i * 7),
          );
        if (row < 2 || Math.abs(offset) > 0.55 || row > 5)
          (row < 2 + ((i * 7) % 5) ? w : walls).box(
            s.stone,
            [side * 2.86, y, offset * 0.89],
            [0.49, 0.288, 0.398],
            tone(i * 11 + row + 9),
          );
      }
    }
    if (Math.abs(offset) > 0.74) w.box(s.stone, [offset, 0.1, 2.76], [0.431, 0.21, 0.23], tone(i));
  }
  walls.box(s.stone, [0, 2.29, 2.64], [1.85, 0.229, 0.59], 0.99);
  for (const x of [-0.79, 0.79]) walls.beam(s.stone, [x, 0, 2.62], [x, 2.26, 2.62], 0.22, 0.52, 0.9);
  for (const side of [-1, 1])
    for (const y of [0.72, 1.88]) walls.box(s.stone, [side * 2.86, y, 0], [0.61, 0.14, 1.13], 0.97);
  for (let n = 0; n < 3; n++)
    for (const side of [-1, 1])
      walls.box(s.iron, [side * 2.82, 1.27, (n - 1) * 0.263], [0.072, 1.1, 0.052], 0.93);
  w.build();
  for (let i = 0; i < 19; i++)
    stone(
      fragment,
      s.stone,
      [range(i, -2.46, 2.55), range(i + 0.8, 0.04, 0.32), range(i + 44, -2, 1.98)],
      [range(i + 52, 0.12, 0.54), range(i + 38, 0.05, 0.22), range(i + 23, 0.16, 0.55)],
      i + 74,
    );
  fragment.beam(s.hard, [-2.45, 0.31, -1.64], [1.72, 0.42, 1.26], 0.24);
  fragment.beam(s.oak, [2.25, 0.39, -1.85], [-1.75, 0.41, 0.42], 0.22);
  fragment.build();
  const dome = workshop(roof);
  for (const side of [-1, 1]) {
    dome.box(s.hard, [side * 2.33, 2.51, 0], [1.94, 0.18, 5.92], 0.93);
    dome.box(s.hard, [0, 2.51, side * 2.13], [2.78, 0.18, 1.65], 0.95);
  }
  const slot = 0.28,
    start = Math.PI + slot,
    sweep = 2 * Math.PI - 2 * slot,
    rings = 13,
    segments = 34;
  const coordinates = (a: number, lift: number, t: number): Point => {
    const r = (2.76 + lift) * Math.cos(t);
    return [r * Math.sin(a), 2.79 + (2.19 + lift) * Math.sin(t), r * Math.cos(a)];
  };
  const timberProfile = Array.from({ length: 24 }, (_, i) => {
    const step = ((i / 23) * Math.PI) / 2;
    return new T.Vector2(2.74 * Math.cos(step), 2.77 + 2.15 * Math.sin(step));
  });
  const lining = s.hard.clone();
  lining.onBeforeCompile = s.hard.onBeforeCompile;
  lining.side = T.DoubleSide;
  dome.add(new T.LatheGeometry(timberProfile, 68, start, sweep), lining, 0.79);
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < segments; j++) {
      const tile = new T.PlaneGeometry(1, 1, 3, 2);
      const points = tile.attributes.position;
      const low = (i / rings) * Math.PI * 0.497,
        high = ((i + 1.12) / rings) * Math.PI * 0.497;
      const lap = range(i * 73 + j, -0.04, 0.04);
      const aa = start + ((j + 0.03) * sweep) / segments,
        bb = start + ((j + 0.997) * sweep) / segments;
      for (let k = 0; k < points.count; k++) {
        const a = T.MathUtils.lerp(aa, bb, points.getX(k) + 0.5),
          phase = T.MathUtils.lerp(low, Math.min(Math.PI * 0.5, high), points.getY(k) + 0.5);
        points.setXYZ(k, ...coordinates(a, 0.035 + lap * 0.34, phase));
      }
      tile.computeVertexNormals();
      dome.add(tile, s.tile, 0.7 + range(i * 13 + j, 0.018, 0.29));
    }
  for (const a of [start, start + sweep]) {
    for (let i = 0; i < rings; i++) {
      dome.beam(
        s.oak,
        coordinates(a, 0.062, (i / rings) * Math.PI * 0.48),
        coordinates(a, 0.062, ((i + 1) / rings) * Math.PI * 0.48),
        0.116,
        0.104,
        0.96,
      );
      if (i % 2 === 0) {
        const [x, y, z] = coordinates(a, 0.135, (i / rings) * Math.PI * 0.48);
        dome.add(new T.SphereGeometry(0.027, 7, 5).translate(x, y, z), s.brass, 0.86);
      }
    }
  }
  dome.add(
    new T.TorusGeometry(2.77, 0.066, 7, 64, sweep)
      .rotateX(-Math.PI / 2)
      .rotateY(start)
      .translate(0, 2.785, 0),
    s.brass,
    0.81,
  );
  // The brass instrument rotates on its restored timber saddle.
  const axis = new T.Vector3(0.08, 0.57, -0.81).normalize();
  const orientation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis);
  const mid = new T.Vector3(0, 3.9, -1.0);
  dome.beam(s.hard, [0, 2.58, -1.17], [0, 3.76, -1.05], 0.29, 0.28, 0.91);
  dome.box(s.iron, [0, 3.73, -1.05], [0.42, 0.16, 0.34], 0.88);
  for (let i = 0; i < 4; i++) {
    const tube = new T.CylinderGeometry(0.16 + i * 0.056, 0.158 + i * 0.058, 0.9, 28).applyQuaternion(
      orientation,
    );
    const center = mid.clone().addScaledVector(axis, i * 0.83 - 0.7);
    dome.add(tube.translate(...center.toArray()), s.brass, tone(i + 3));
  }
  const tip = mid.clone().addScaledVector(axis, 2.26);
  dome.add(
    new T.CylinderGeometry(0.324, 0.322, 0.07, 26).applyQuaternion(orientation).translate(...tip.toArray()),
    s.glass,
  );
  dome.build();
  const interior = workshop(restoration);
  for (let i = 0; i < 30; i++)
    interior.box(s.oak, [(i - 14.5) * 0.192, 0.017, 0], [0.187, 0.033, 5.12], tone(i));
  interior.box(s.hard, [-2.05, 0.78, -1.29], [1.23, 0.09, 1.32]);
  for (const x of [-2.58, -1.65]) interior.box(s.oak, [x, 0.39, -1.29], [0.12, 0.75, 1.13], 0.9);
  interior.box(s.paper, [-2.07, 0.845, -1.31], [0.73, 0.017, 0.5]);
  for (let i = 0; i < 8; i++)
    interior.box(s.hard, [-2.07, 0.859, -1.5 + i * 0.051], [0.58 - 0.02 * (i % 3), 0.006, 0.01], 0.8);
  interior.add(new T.CylinderGeometry(0.28, 0.39, 0.62, 8).translate(0, 0.33, -1.54), s.stone);
  interior.add(
    new T.TorusGeometry(0.47, 0.043, 8, 36).rotateX(-Math.PI / 2).translate(0, 0.71, -1.54),
    s.brass,
  );
  interior.beam(s.hard, [0, 0.56, -1.54], [0, 2.69, -1.15], 0.37, 0.34, 0.92);
  interior.add(new T.CylinderGeometry(0.3, 0.48, 0.21, 16).translate(0, 1.13, -1.46), s.brass, 0.89);
  for (let i = 0; i < 14; i++) {
    const a = (2 * Math.PI * i) / 14;
    interior.box(s.iron, [Math.cos(a) * 0.37, 1.18, -1.46 + Math.sin(a) * 0.37], [0.105, 0.077, 0.105], 0.88);
  }
  interior.add(new T.TorusGeometry(0.27, 0.025, 8, 33).translate(0.3, 1.09, -1.08), s.brass, 0.94);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    interior.beam(
      s.iron,
      [0.3, 1.09, -1.08],
      [0.3 + 0.24 * Math.cos(a), 1.09 + 0.24 * Math.sin(a), -1.08],
      0.04,
      0.033,
      0.85,
    );
  }
  interior.build();
  walls.build();
  const lamp = lantern(restoration, s, -1.24, 1.52, 2.87, 11);
  lamp.distance = 6;
  return { group, restoration, roof, wreck, lamp };
}

export function createRegion() {
  const s = materials(),
    group = new T.Group();
  group.name = 'The lower valley and the old survey';
  const cottages = regionFarms.map((site, index) => cottage(site, s, index));
  const stall = marketStall(s),
    chamber = grotto(s),
    scope = surveyScope(s);
  group.add(...cottages.map((item) => item.group), stall.group, chamber.group, scope.group, stoneCrossing(s));
  // Keep the light count fixed across visits and dusk so materials reuse the same shader programs.
  const warmLight = new T.PointLight(0xffb06b, 0, 8, 2);
  const grottoFill = warmLight.clone();
  group.add(warmLight, grottoFill);
  function aimLantern(light: T.PointLight, source: ReturnType<typeof lantern> | undefined) {
    light.intensity = source?.intensity ?? 0;
    if (!source) return;
    source.parent.localToWorld(light.position.copy(source.position));
    group.worldToLocal(light.position);
    light.distance = source.distance;
  }
  const props = workshop(group);
  stack(props, s, supplies.wood.x, heightAt(supplies.wood.x, supplies.wood.z), supplies.wood.z, 1.48, 12);
  for (let i = 0; i < 12; i++) {
    const x = supplies.stone.x + range(i + 44, -0.62, 0.65),
      z = supplies.stone.z + range(i + 12, -0.67, 0.69);
    stone(props, s.stone, [x, heightAt(x, z) + range(i, 0.07, 0.29), z], [0.29, 0.22, 0.29], i);
  }
  const x = overlook.x - 0.84,
    z = overlook.z + 1.4,
    floor = heightAt(x, z);
  props.box(s.stone, [x, floor + 0.37, z], [0.83, 0.77, 0.65], 0.86);
  props.box(s.oak, [x, floor + 0.78, z], [0.91, 0.097, 0.72]);
  props.box(s.paper, [x, floor + 0.84, z], [0.67, 0.023, 0.47], 0.96);
  for (let i = 0; i < 5; i++)
    props.box(s.hard, [x, floor + 0.856, z - 0.16 + i * 0.067], [0.54 - 0.019 * i, 0.008, 0.012], 0.79);
  props.build();
  let visible = -1;
  const eye = (object: T.Object3D, target: T.Camera, range: number) =>
    object.position.distanceToSquared(target.position) < range * range;
  return {
    group,
    update(farm: FarmProgress, camera: T.Camera, night: number) {
      let bits = 0;
      cottages.forEach(({ ruin, frame, home }, i) => {
        const ready = districtOpen(farm, i);
        ruin.visible = farm.campaign.farms[i] === null;
        frame.visible = !ruin.visible;
        home.visible = ready;
        bits |= (ready ? 2 : ruin.visible ? 0 : 1) << (i * 2);
      });
      scope.restoration.visible = farm.campaign.scopeReadyAt !== null;
      scope.roof.visible = scopeOpen(farm);
      scope.wreck.visible = !scope.restoration.visible;
      bits |= (scope.roof.visible ? 2 : scope.restoration.visible ? 1 : 0) << 4;
      chamber.drawer.position.z = farm.campaign.solved ? -2.39 : -2.79;
      chamber.fronts.forEach((disk, i) => {
        disk.rotation.z = (-farm.campaign.dials[i] * Math.PI) / 2;
      });
      const eyes = camera.position;
      s.pane.emissiveIntensity = night * 0.68;
      const seeingInside =
        Math.abs(eyes.x - cave.x) < 3.1 &&
        eyes.z < cave.z + 5.25 &&
        eyes.z > cave.z - 5 &&
        eyes.y > cave.floor + 0.2 &&
        eyes.y < cave.floor + 2.62;
      let activeLantern: ReturnType<typeof lantern> | undefined;
      if (seeingInside) activeLantern = chamber.lights[0];
      else if (night > 0.28) {
        if (scope.roof.visible && eye(scope.group, camera, 23)) activeLantern = scope.lamp;
        else if (eye(stall.group, camera, 26)) activeLantern = stall.light;
      }
      aimLantern(warmLight, activeLantern);
      aimLantern(grottoFill, seeingInside ? chamber.lights[1] : undefined);
      if (bits === visible) return false;
      visible = bits;
      return true;
    },
  };
}
