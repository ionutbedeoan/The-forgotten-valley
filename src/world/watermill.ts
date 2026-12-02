import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scanned } from './building-material';
import { heightAt, riverCenter, riverWidth, waterHeight } from './land';
import { millFlume, millSite as site, millWheel, millObstacles } from './mill-site';

type Point = readonly [number, number, number];
type Surface = T.MeshStandardMaterial;
const up = new T.Vector3(0, 1, 0);

// Positions are in metres. Bake the trim and carpentry by material into a few draws.
function workshop(parent: T.Group) {
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  function add(shape: T.BufferGeometry, surface: T.Material, tone = 1) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    if (geometry !== shape) shape.dispose();
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    colors.fill(tone);
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    const batch = batches.get(surface) ?? [];
    batch.push(geometry);
    batches.set(surface, batch);
  }
  function box(surface: T.Material, at: Point, size: Point, tone = 1, rotation?: T.Quaternion) {
    const geometry = new T.BoxGeometry(...size);
    const uv = geometry.attributes.uv;
    const [x, y, z] = size;
    const horizontal = [z, z, x, x, x, x],
      vertical = [y, y, z, z, y, y];
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4);
      uv.setXY(
        i,
        uv.getX(i) * horizontal[face] * 0.63 + at[0] * 0.133 + at[2] * 0.247,
        uv.getY(i) * vertical[face] * 0.61 + at[1] * 0.34 + at[2] * 0.161,
      );
    }
    if (rotation) geometry.applyQuaternion(rotation);
    geometry.translate(...at);
    add(geometry, surface, tone);
  }
  function beam(surface: T.Material, a: Point, b: Point, width: number, depth = width, tone = 1) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b);
    const direction = to.clone().sub(from);
    const length = direction.length();
    const tilt = new T.Quaternion().setFromUnitVectors(up, direction.divideScalar(length));
    const center = from.add(to).multiplyScalar(0.5);
    box(surface, [center.x, center.y, center.z], [width, length, depth], tone, tilt);
  }
  function build(castShadow = true) {
    for (const [surface, batch] of batches) {
      const geometry = mergeGeometries(batch)!;
      const mesh = new T.Mesh(geometry, surface);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      parent.add(mesh);
      batch.forEach((g) => g.dispose());
    }
  }
  return { add, beam, box, build };
}

const lantern = [-2.64, 2.26, -0.98] as const;

function windowLight(surface: Surface) {
  surface.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vMillPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMillPoint=position;');
    shader.fragmentShader =
      'varying vec3 vMillPoint;\n' +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
      float room=step(abs(vMillPoint.x),3.49)*step(abs(vMillPoint.z),3.09)*step(vMillPoint.y,4.0);
      vec3 door = vMillPoint-vec3(0.,1.35,3.0);
      vec3 sash = vMillPoint-vec3(-3.45,1.5,-.35);
      vec3 rear = vMillPoint-vec3(-1.35,1.7,-3.0);
      vec3 fromLantern = vMillPoint-vec3(${lantern.join(',')});
      vec3 light = vec3(.37,.33,.28) + vec3(.85,.90,.94)/(1.+.71*dot(door,door))
        + vec3(.53,.50,.40)/(1.+.86*dot(sash,sash)) + vec3(.54,.55,.55)/(1.+.9*dot(rear,rear))
        + vec3(1.,.53,.22)/(1.+1.2*dot(fromLantern,fromLantern));
      vec3 riverBounce = vec3(.155,.176,.173);
      reflectedLight.indirectDiffuse += diffuseColor.rgb*mix(riverBounce,light,room);`,
      );
  };
  surface.customProgramCacheKey = () => 'watermill-window-fill';
}

export function createWatermill(ripples: T.Texture) {
  const group = new T.Group();
  group.name = 'Millrace watermill and west-bank crossing';
  const room = new T.Group();
  room.name = 'Watermill shell and milling room';
  room.position.set(site.x, site.floor, site.z);
  room.rotation.y = Math.PI / 2;
  group.add(room);

  const split = (material: Surface, color: number) => {
    const variant = material.clone();
    variant.color.setHex(color);
    return variant;
  };
  const wood = scanned('oak', 0xbc9372, 0.82);
  const timber = split(wood, 0x8e6e5a);
  const plank = split(wood, 0xcbb093);
  const wetWood = split(wood, 0x80614a);
  const stone = scanned('rubble', 0xd4d3bd, 0.91);
  const dressed = split(stone, 0xe7e1cd);
  const wetStone = split(stone, 0x747b6a);
  const slate = scanned('slate', 0x989d9a, 0.86);
  const metal = new T.MeshStandardMaterial({ color: 0x4a4b41, roughness: 0.66, metalness: 0.56 });
  const fabric = new T.MeshStandardMaterial({ color: 0xaa9673, roughness: 0.99 });
  const grain = new T.MeshStandardMaterial({ color: 0xcbb475, roughness: 1 });
  const shellMaterials = [wood, timber, plank, stone, dressed, metal, fabric, grain];
  for (const material of [...shellMaterials, slate, wetStone, wetWood]) material.vertexColors = true;
  shellMaterials.forEach(windowLight);
  const carpentry = workshop(room);
  const outdoors = workshop(group);
  const { add, beam, box } = carpentry;
  const { halfWidth: w, halfDepth: d, wall, doorWidth, doorHeight } = site;
  const eave = 3.08,
    ridge = 6.05;
  let seed = 39681;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tone = () => 0.77 + rng() * 0.28;

  box(stone, [0, -0.34, 0], [w * 2 + 0.25, 0.65, d * 2 + 0.26]);
  box(dressed, [0, -0.126, 0], [w * 2 + 0.29, 0.14, d * 2 + 0.3], 0.93);
  // The door and the two deep window reveals are cut through the wall.
  const wing = w - doorWidth / 2;
  for (const s of [-1, 1]) box(stone, [s * (w - wing / 2), eave / 2, d], [wing, eave, wall]);
  box(stone, [0, (eave + doorHeight) / 2, d], [doorWidth, eave - doorHeight, wall]);
  box(stone, [w, eave / 2, 0], [wall, eave, d * 2]);
  function windowWall(
    cross: number,
    face: (a: number, y: number, b: number, width: number, height: number, depth: number) => void,
    span: number,
  ) {
    const opening = 0.96,
      low = 1.14,
      high = 2.12;
    face(0, low / 2, 0, span * 2, low, wall);
    face(0, (eave + high) / 2, 0, span * 2, eave - high, wall);
    const a = cross - opening / 2,
      b = cross + opening / 2;
    face((a - span) / 2, (low + high) / 2, 0, span + a, high - low, wall);
    face((b + span) / 2, (low + high) / 2, 0, span - b, high - low, wall);
    for (const s of [-1, 1]) {
      face(cross + s * (opening / 2 + 0.08), 1.63, 0, 0.16, 1.22, wall + 0.13);
    }
    face(cross, 1.08, 0, 1.34, 0.15, wall + 0.37);
    face(cross, 2.17, 0, 1.31, 0.19, wall + 0.19);
  }
  windowWall(
    -1.35,
    (a, y, b, width, height, depth) =>
      box(depth > wall ? dressed : stone, [a, y, -d + b], [width, height, depth]),
    w,
  );
  windowWall(
    -0.34,
    (a, y, b, width, height, depth) =>
      box(depth > wall ? dressed : stone, [-w + b, y, a], [depth, height, width]),
    d,
  );
  for (const s of [-1, 1]) {
    box(dressed, [s * (doorWidth / 2 + 0.12), 1.07, d + 0.09], [0.24, 2.14, 0.3], tone());
    box(wood, [s * (doorWidth / 2 - 0.048), 1.12, d - 0.015], [0.105, 2.24, 0.26]);
    for (let i = 0; i < 7; i++) {
      const y = 0.2 + 0.42 * i;
      box(dressed, [s * (w - 0.09), y, d + 0.18], [0.54 - 0.15 * (i % 2), 0.34, 0.105], tone());
      box(dressed, [s * (w + 0.18), y, d - 0.23], [0.103, 0.34, 0.53 - 0.15 * ((i + 1) % 2)], tone());
    }
  }
  box(dressed, [0, doorHeight + 0.12, d + 0.115], [1.97, 0.254, 0.39]);
  box(dressed, [0, -0.063, d + 0.15], [1.65, 0.15, 0.65]);
  // An outward-open plank door keeps the milling corridor clear.
  for (let i = 0; i < 6; i++) {
    box(wood, [-0.78, 1.08, d + 0.19 + i * 0.215], [0.101, 2.14, 0.21], tone());
  }
  for (const y of [0.42, 1.75]) box(metal, [-0.714, y, d + 0.61], [0.038, 0.09, 1.01]);
  box(metal, [-0.69, 1.05, d + 1.11], [0.156, 0.11, 0.073]);

  function roofY(x: number) {
    return ridge - Math.abs(x) * ((ridge - eave) / w);
  }
  // Gables in sawn larch with a small ventilation opening above the door.
  for (const s of [-1, 1]) {
    for (let x = -w + 0.09; x < w; x += 0.18) {
      const top = roofY(x);
      const lo = s === 1 && Math.abs(x) < 0.3 ? 4.26 : eave - 0.06;
      if (top > lo) box(wood, [x, (top + lo) / 2, s * d], [0.178, top - lo, 0.17], tone());
      if (lo > eave) box(timber, [x, (eave + 3.72) / 2, s * d], [0.178, 3.72 - eave, 0.172], tone());
    }
    box(timber, [0, eave - 0.01, s * (d + 0.09)], [w * 2 + 0.18, 0.24, 0.22]);
    beam(timber, [-w, eave - 0.06, s * (d + 0.09)], [0, ridge, s * (d + 0.09)], 0.17);
    beam(timber, [0, ridge, s * (d + 0.09)], [w, eave - 0.06, s * (d + 0.09)], 0.17);
    beam(timber, [0, 4.37, s * (d + 0.09)], [0, ridge - 0.16, s * (d + 0.09)], 0.16);
    for (const x of [-0.32, 0.32]) box(timber, [x, 3.99, s * (d + 0.12)], [0.105, 0.68, 0.15]);
    for (const y of [3.71, 4.26]) box(timber, [0, y, s * (d + 0.12)], [0.76, 0.11, 0.22]);
  }
  for (const x of [-w, w]) box(timber, [x, eave - 0.05, 0], [0.23, 0.3, d * 2 + 0.34]);
  for (const z of [-2.66, -0.92, 0.92, 2.66]) {
    box(timber, [0, 2.88, z], [w * 2 - 0.08, 0.27, 0.23], tone());
    beam(timber, [-w + 0.12, eave, z], [0, ridge - 0.22, z], 0.185);
    beam(timber, [0, ridge - 0.22, z], [w - 0.12, eave, z], 0.185);
  }
  for (const s of [-1, 1]) {
    const angle = Math.atan((ridge - eave) / w);
    const rotation = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -s * angle);
    box(timber, [s * 2.05, roofY(2.05) - 0.026, 0], [4.1 / Math.cos(angle), 0.15, 7.79], 1, rotation);
    for (let row = 0; row < 15; row++) {
      const x = 0.13 + row * 0.276;
      for (let z = -3.88 + (row % 2) * 0.203; z < 3.85; z += 0.407) {
        box(
          slate,
          [s * x, roofY(x) + 0.086 + rng() * 0.027, z],
          [0.38, 0.043, 0.426 + rng() * 0.026],
          tone(),
          rotation,
        );
      }
    }
    for (const z of [-3.99, 3.99]) beam(dressed, [0, ridge + 0.077, z], [s * 4.18, roofY(4.18), z], 0.147);
  }
  for (let z = -3.92; z < 4; z += 0.35) box(slate, [0, ridge + 0.161, z], [0.26, 0.119, 0.385], tone());

  // The machinery sits on its own frame, leaving the central aisle clear.
  for (let x = -3.52; x <= 3.55; x += 0.29) box(plank, [x, -0.047, 0], [0.282, 0.112, 6.28], tone());
  box(dressed, [0, -0.029, 3.05], [1.62, 0.082, 0.61]);
  const [lx, ly, lz] = lantern;
  const glow = new T.MeshStandardMaterial({
    color: 0xe4a457,
    emissive: 0xffae56,
    emissiveIntensity: 1.05,
    roughness: 0.48,
  });
  for (const y of [ly - 0.17, ly + 0.17]) box(metal, [lx, y, lz], [0.25, 0.048, 0.25]);
  for (const dx of [-0.106, 0.106])
    for (const dz of [-0.106, 0.106]) box(metal, [lx + dx, ly, lz + dz], [0.021, 0.329, 0.021]);
  box(glow, [lx, ly, lz], [0.17, 0.27, 0.17]);
  beam(metal, [lx, ly + 0.22, lz], [lx, 2.84, lz], 0.031);
  beam(timber, [-3.47, 2.87, lz], [lx + 0.12, 2.87, lz], 0.105);
  beam(timber, [-3.49, 2.41, lz], [lx - 0.2, 2.86, lz], 0.087);
  const millstone = millObstacles[0];
  const machineX = millstone.x,
    machineZ = millstone.z;
  for (const dx of [-0.82, 0.82]) {
    for (const dz of [-1.17, 1.17]) box(timber, [machineX + dx, 0.46, machineZ + dz], [0.19, 0.94, 0.19]);
    box(timber, [machineX + dx, 0.69, machineZ], [0.16, 0.25, 2.55]);
  }
  box(wood, [machineX, 0.91, machineZ], [1.94, 0.22, 2.58]);
  function gear(x: number, y: number, z: number, radius: number, teeth: number) {
    const axle = new T.Group();
    axle.position.set(x, y, z);
    room.add(axle);
    const pieces = workshop(axle);
    pieces.add(new T.TorusGeometry(radius * 0.77, radius * 0.18, 8, 25), plank);
    pieces.add(new T.CylinderGeometry(radius * 0.39, radius * 0.39, 0.219, 10).rotateX(Math.PI / 2), timber);
    for (let i = 0; i < teeth; i++) {
      const a = (i * 2 * Math.PI) / teeth;
      const r: Point = [Math.sin(a), Math.cos(a), 0];
      pieces.beam(
        wood,
        [r[0] * radius * 0.78, r[1] * radius * 0.78, 0],
        [r[0] * radius, r[1] * radius, 0],
        0.093,
        0.14,
        tone(),
      );
      if (i % 3 === 0)
        pieces.beam(timber, [0, 0, -0.017], [r[0] * radius * 0.78, r[1] * radius * 0.78, -0.017], 0.09, 0.11);
    }
    pieces.build(false);
    return axle;
  }
  const gearWheel = gear(machineX + 0.19, 0.45, machineZ + 1.07, 0.379, 15);
  const gearPinion = gear(machineX - 0.38, 0.48, machineZ + 1.07, 0.228, 9);
  box(timber, [machineX - 0.38, 0.45, machineZ + 1.27], [0.16, 0.83, 0.123]);
  function lathe(
    surface: T.Material,
    at: Point,
    profile: readonly (readonly [number, number])[],
    segments: number,
    shade = 1,
  ) {
    const g = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      segments,
    );
    g.translate(...at);
    add(g, surface, shade);
  }
  lathe(
    dressed,
    [machineX, 1.025, machineZ],
    [
      [0, 0],
      [0.69, 0],
      [0.83, 0.035],
      [0.86, 0.14],
      [0.83, 0.22],
      [0, 0.22],
    ],
    34,
  );
  const runner = new T.Group();
  runner.position.set(machineX, 1.245, machineZ);
  room.add(runner);
  const runnerParts = workshop(runner);
  const runningStone = split(stone, 0xd4c19e);
  runningStone.emissive.setHex(0x413b32);
  runningStone.emissiveIntensity = 0.48;
  const grinding = new T.CylinderGeometry(0.8, 0.83, 0.185, 34).translate(0, 0.116, 0);
  runnerParts.add(grinding, runningStone);
  for (let i = 0; i < 12; i++) {
    const a = (2 * Math.PI * i) / 12;
    runnerParts.beam(
      metal,
      [Math.cos(a) * 0.38, 0.211, Math.sin(a) * 0.38],
      [Math.cos(a + 0.23) * 0.793, 0.211, Math.sin(a + 0.23) * 0.793],
      0.015,
    );
  }
  runnerParts.build(false);
  const flourHoop = new T.TorusGeometry(0.838, 0.031, 6, 40)
    .rotateX(-Math.PI / 2)
    .translate(machineX, 1.36, machineZ);
  add(flourHoop, metal);
  // Hopper narrows into a little feed shoe over the runner stone.
  add(
    new T.CylinderGeometry(0.71, 0.186, 0.54, 4, 1, true)
      .rotateY(Math.PI / 4)
      .translate(machineX, 2.05, machineZ),
    plank,
  );
  box(grain, [machineX, 2.244, machineZ], [0.899, 0.05, 0.902]);
  for (const x of [machineX - 0.65, machineX + 0.65]) {
    box(timber, [x, 2.13, machineZ + 0.42], [0.084, 1.32, 0.083]);
    beam(timber, [x, 1.76, machineZ - 0.46], [x, 1.76, machineZ + 0.52], 0.085);
  }
  beam(wood, [machineX, 1.62, machineZ + 0.23], [machineX, 1.51, machineZ - 0.12], 0.15, 0.16);
  box(plank, [machineX, 1.18, machineZ - 1.3], [0.36, 0.12, 0.48]);
  // A low work bench, flour sacks, flour barrel and stored grain.
  const bench = millObstacles[1];
  box(plank, [bench.x, 0.89, bench.z], [1.35, 0.129, 0.89]);
  for (const x of [bench.x - 0.54, bench.x + 0.54])
    for (const z of [bench.z - 0.35, bench.z + 0.35]) box(timber, [x, 0.43, z], [0.11, 0.89, 0.11]);
  lathe(
    wood,
    [bench.x - 0.28, 0.96, bench.z],
    [
      [0, 0],
      [0.25, 0],
      [0.28, 0.085],
      [0.27, 0.13],
      [0.226, 0.13],
      [0.217, 0.045],
      [0, 0.046],
    ],
    21,
  );
  lathe(
    grain,
    [bench.x - 0.28, 1.055, bench.z],
    [
      [0, 0.066],
      [0.12, 0.048],
      [0.215, 0],
    ],
    21,
  );
  box(stone, [bench.x + 0.36, 1.003, bench.z + 0.045], [0.33, 0.104, 0.27], 0.9);
  // The miller's measures and tools hang over the worktable.
  box(wood, [-2.57, 1.74, -d + 0.17], [1.32, 0.084, 0.31]);
  for (const x of [-3.11, -2.05]) beam(timber, [x, 1.46, -d + 0.12], [x, 1.71, -d + 0.3], 0.073);
  for (const [x, size] of [
    [-2.97, 0.18],
    [-2.61, 0.12],
    [-2.38, 0.086],
  ]) {
    lathe(
      plank,
      [x, 1.778, -d + 0.225],
      [
        [0, 0],
        [size * 0.72, 0],
        [size, 0.07],
        [size * 0.95, 0.15],
        [size * 0.71, 0.15],
        [size * 0.71, 0.058],
        [0, 0.058],
      ],
      16,
    );
  }
  beam(wood, [-2.04, 1.5, -d + 0.21], [-2.13, 1.76, -d + 0.26], 0.054);
  add(new T.SphereGeometry(0.089, 12, 9).scale(0.96, 1.35, 0.29).translate(-2.01, 1.438, -d + 0.21), plank);
  const flour = new T.MeshStandardMaterial({ color: 0xcbb995, roughness: 1 });
  flour.vertexColors = true;
  windowLight(flour);
  for (let i = 0; i < 50; i++) {
    const a = i * 2.4,
      r = rng() ** 2 * 0.64;
    const speck = 0.011 + rng() * 0.047;
    box(
      flour,
      [1.03 + Math.cos(a) * r, 0.011, -0.82 + Math.sin(a) * r * 0.68],
      [speck, 0.002, speck * 0.62],
      tone(),
    );
  }
  for (const [x, z, s] of [
    [-2.85, 0.84, 1],
    [-2.78, 1.65, 0.86],
    [-2.96, -2.65, 1.1],
    [-2.2, -2.65, 0.91],
    [2.83, -2.35, 0.77],
  ]) {
    lathe(
      fabric,
      [x, 0.02, z],
      [
        [0.22, 0],
        [0.34, 0.075],
        [0.36, 0.2],
        [0.31, 0.44],
        [0.25, 0.6],
        [0.136, 0.67],
        [0.082, 0.73],
        [0.136, 0.79],
        [0, 0.815],
      ].map(([r, y]) => [r * s, y * s] as const),
      16,
      tone(),
    );
    add(new T.TorusGeometry(0.098 * s, 0.022, 5, 16).rotateX(-Math.PI / 2).translate(x, 0.742 * s, z), wood);
  }
  lathe(
    plank,
    [-2.9, 0.022, 2.13],
    [
      [0, 0],
      [0.265, 0],
      [0.306, 0.16],
      [0.32, 0.33],
      [0.295, 0.54],
      [0.264, 0.68],
      [0, 0.68],
    ],
    17,
  );
  for (const y of [0.14, 0.57])
    add(new T.TorusGeometry(0.306, 0.025, 5, 20).rotateX(-Math.PI / 2).translate(-2.9, y, 2.13), metal);
  // Simple sash bars give the two openings deep, irregular daylight edges.
  for (const x of [-1.75, -1.35, -0.95]) box(timber, [x, 1.62, -d], [0.062, 0.99, 0.079]);
  box(timber, [-1.35, 1.65, -d], [0.95, 0.08, 0.08]);
  for (const z of [-0.75, -0.34, 0.07]) box(timber, [-w, 1.62, z], [0.079, 0.99, 0.063]);
  box(timber, [-w, 1.65, -0.34], [0.08, 0.08, 0.96]);
  carpentry.build();

  const rz = site.z,
    bridgeStart = site.x + d + 0.21,
    bridgeEnd = site.bridgeEnd;
  const deckHalf = site.bridgeHalfWidth;
  const deckLength = bridgeEnd - bridgeStart,
    center = (bridgeStart + bridgeEnd) / 2;
  for (let x = bridgeStart + 0.14; x < bridgeEnd; x += 0.294) {
    const width = Math.min(0.278, 2 * (bridgeEnd - x));
    outdoors.box(
      plank,
      [x, site.floor - 0.065, rz + (rng() - 0.5) * 0.055],
      [width, 0.13, deckHalf * 2 + rng() * 0.09],
      tone(),
    );
  }
  for (const s of [-1, 0, 1]) {
    outdoors.box(timber, [center, site.floor - 0.32, rz + s * 1.065], [deckLength, 0.38, 0.245]);
  }
  for (const s of [-1, 1]) {
    const z = rz + s * (deckHalf - 0.067);
    for (let x = bridgeStart + 0.2; x < bridgeEnd - 0.14; x += 1.66) {
      outdoors.box(timber, [x, site.floor + 0.437, z], [0.153, 1.08, 0.154], tone());
      outdoors.box(metal, [x, site.floor + 0.236, z + s * 0.086], [0.075, 0.075, 0.045], tone());
    }
    outdoors.box(wood, [center, site.floor + 0.94, z], [deckLength, 0.14, 0.13], 0.94);
    outdoors.box(wood, [center, site.floor + 0.46, z], [deckLength, 0.12, 0.102], 0.88);
    for (const x of [-12.2, -6.45, -0.25, 5.9])
      outdoors.beam(timber, [x - 1.19, site.floor - 0.34, z], [x, site.floor - 0.96, z], 0.149);
  }
  const supports = [-14.14, -7.65, -0.6, 7.92];
  for (const x of supports) {
    const foot = Math.min(heightAt(x, rz) - 0.33, site.floor - 1.15);
    const top = site.floor - 0.38;
    const outer = x < -13 || x > 7;
    const span = outer ? 1.43 : 0.67;
    const solid = new T.Shape();
    solid.moveTo(-span, -1.2);
    solid.lineTo(0, -1.83);
    solid.lineTo(span, -1.2);
    solid.lineTo(span, 1.2);
    solid.lineTo(0, 1.79);
    solid.lineTo(-span, 1.2);
    solid.closePath();
    const shaft = new T.ExtrudeGeometry(solid, { depth: top - foot, bevelEnabled: false });
    shaft.rotateX(-Math.PI / 2).translate(x, foot, rz);
    outdoors.add(shaft, outer ? stone : wetStone, tone());
    outdoors.box(dressed, [x, top + 0.024, rz], [span * 2 + 0.19, 0.18, 2.61], tone());
    for (const s of [-1, 1])
      for (let y = foot + 0.2; y < top - 0.095; y += 0.32) {
        outdoors.box(
          y < 0.7 ? wetStone : stone,
          [x + s * (span + 0.031), y, rz + (rng() - 0.5) * 1.7],
          [0.15, 0.223 + rng() * 0.038, 0.62 + rng() * 0.41],
          tone(),
        );
      }
  }
  // Stone landings and an uphill runnel tie the timber crossing into the banks.
  for (let x = site.bridgeEnd + 0.06; x < 12.45; x += 0.4) {
    const y = heightAt(x, rz);
    outdoors.box(dressed, [x, y - 0.018, rz], [0.39, 0.13, Math.max(0.74, 2.44 - (x - 8.2) * 0.38)], tone());
  }

  const flume = millFlume.map((p) => new T.Vector3(...p));
  const trickleTime = { value: 0 };
  const flowing = new T.ShaderMaterial({
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      uTime: trickleTime,
      uRipples: { value: ripples },
    },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      attribute float aeration;
      varying vec2 vUV;
      varying vec3 vWorld;
      varying float vAir;
      void main(){
        vUV=uv; vAir=aeration;
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform sampler2D uRipples;
      varying vec2 vUV;
      varying vec3 vWorld;
      varying float vAir;
      void main(){
        vec4 a=texture2D(uRipples,vec2(vUV.x*1.72,vUV.y*.62-uTime*.32));
        vec4 b=texture2D(uRipples,vec2(vUV.x*3.23+a.r*.32,vUV.y*1.16-uTime*.51));
        vec3 n=normalize(vec3(a.r*.19+b.r*.13-.16,1.,a.g*.19+b.g*.16-.175));
        vec3 eye=normalize(cameraPosition-vWorld);
        float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.8);
        float flecks=smoothstep(.66,.93,a.b*.65+b.a*.35)*(.12+vAir*.54);
        float thread=smoothstep(.77,1.,a.a*b.b+.29)*vAir*.26;
        vec3 stream=mix(vec3(.035,.075,.061),vec3(.135,.23,.22),fresnel*.68 + b.b*.18);
        stream=mix(stream,vec3(.58,.65,.60),flecks+thread);
        gl_FragColor=vec4(stream,.73+.22*fresnel+.04*vAir);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  function waterStrip(points: T.Vector3[], half: number, air: readonly number[]) {
    const vertices: number[] = [],
      uv: number[] = [],
      aeration: number[] = [],
      indices: number[] = [];
    let distance = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (i) distance += p.distanceTo(points[i - 1]);
      const tangent = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(0, i - 1)]);
      const side = new T.Vector3(tangent.z, 0, -tangent.x).normalize().multiplyScalar(half);
      vertices.push(...p.clone().sub(side).toArray(), ...p.clone().add(side).toArray());
      uv.push(0, distance, 1, distance);
      aeration.push(air[i], air[i]);
      if (i) indices.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i, 2 * i + 1, 2 * i - 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('aeration', new T.Float32BufferAttribute(aeration, 1));
    g.setIndex(indices);
    const mesh = new T.Mesh(g, flowing);
    mesh.renderOrder = 1;
    group.add(mesh);
  }
  waterStrip(flume, 0.296, [0.1, 0, 0, 0, 0.1, 0.47]);
  for (let i = 1; i < flume.length; i++) {
    const a = flume[i - 1],
      b = flume[i];
    const side = new T.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
    function at(p: T.Vector3, sideMetres: number, y: number): Point {
      return [p.x + side.x * sideMetres, p.y + y, p.z + side.z * sideMetres];
    }
    const from = a.clone().lerp(b, -0.022),
      to = b.clone().lerp(a, -0.022);
    outdoors.beam(wetWood, at(from, 0, -0.109), at(to, 0, -0.109), 0.163, 0.71);
    for (const s of [-1, 1]) {
      outdoors.beam(wood, at(from, s * 0.327, 0.039), at(to, s * 0.327, 0.039), 0.119, 0.175, tone());
      const p = at(a, s * 0.47, -0.16);
      const y = Math.min(p[1] - 0.14, heightAt(p[0], p[2]) - 0.12);
      outdoors.beam(timber, [p[0], y, p[2]], p, 0.14);
    }
    outdoors.beam(timber, at(a, -0.57, -0.17), at(a, 0.57, -0.17), 0.155);
  }
  const outX = riverCenter(millWheel.z) - riverWidth(millWheel.z) + 0.29;
  waterStrip(
    [
      new T.Vector3(millWheel.x - 0.58, 0.48, millWheel.z),
      new T.Vector3(millWheel.x + 1.2, 0.465, millWheel.z),
      new T.Vector3(outX, waterHeight(millWheel.z) + 0.026, millWheel.z),
    ],
    0.74,
    [1, 0.37, 0.1],
  );
  for (const s of [-1, 1])
    for (let x = -15.1; x < outX - 0.48; x += 0.52) {
      const z = millWheel.z + s * (0.91 + rng() * 0.22);
      const h = 0.28 + rng() * 0.17;
      outdoors.add(
        new T.DodecahedronGeometry(1, 0)
          .scale(0.36 + rng() * 0.11, h, 0.24 + rng() * 0.09)
          .rotateY(rng() * 1.8)
          .rotateZ(rng() * 0.23 - 0.12)
          .translate(x, h + 0.09, z),
        wetStone,
        tone(),
      );
    }
  const shaft = new T.CylinderGeometry(0.13, 0.13, 2.74, 16)
    .rotateZ(Math.PI / 2)
    .translate(millWheel.x - 0.76, millWheel.y, millWheel.z);
  outdoors.add(shaft, wetWood);
  outdoors.box(stone, [millWheel.x + 0.48, 0.66, millWheel.z], [0.319, 1.23, 0.51]);
  outdoors.box(wetWood, [millWheel.x + 0.48, 1.36, millWheel.z], [0.2, 0.53, 0.24]);
  outdoors.build();

  const wheel = new T.Group();
  wheel.name = 'Oak bucket wheel';
  wheel.position.set(millWheel.x, millWheel.y, millWheel.z);
  group.add(wheel);
  const hub = workshop(wheel);
  const radius = millWheel.radius;
  const rimMat = split(wetWood, 0x9a6e4d);
  const innerRim = split(wetWood, 0xc1a080);
  for (const material of [rimMat, innerRim]) {
    material.emissiveMap = material.map;
    material.emissive.setHex(0x75614c);
    material.emissiveIntensity = 0.33;
  }
  const N = 18;
  for (const s of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const a = (i * Math.PI * 2) / N,
        b = ((i + 1) * Math.PI * 2) / N;
      hub.beam(
        rimMat,
        [s * 0.306, Math.cos(a) * (radius - 0.084), Math.sin(a) * (radius - 0.084)],
        [s * 0.306, Math.cos(b) * (radius - 0.084), Math.sin(b) * (radius - 0.084)],
        0.143,
        0.16,
        tone(),
      );
      if (i % 3 === 0) {
        hub.beam(
          innerRim,
          [s * 0.265, -0.06 * Math.sin(a), 0.06 * Math.cos(a)],
          [s * 0.285, (radius - 0.11) * Math.cos(a), (radius - 0.11) * Math.sin(a)],
          0.152,
          0.115,
          tone(),
        );
      }
    }
  }
  for (let i = 0; i < N; i++) {
    const a = (i * Math.PI * 2) / N;
    const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), a + 0.17);
    hub.box(
      innerRim,
      [0, Math.cos(a) * (radius - 0.21), Math.sin(a) * (radius - 0.21)],
      [0.63, 0.34, 0.092],
      tone(),
      turn,
    );
    const b = a - 0.16;
    hub.box(
      rimMat,
      [0, Math.cos(b) * (radius - 0.33), Math.sin(b) * (radius - 0.33)],
      [0.51, 0.38, 0.07],
      tone(),
      turn,
    );
  }
  hub.add(new T.CylinderGeometry(0.29, 0.29, 0.86, 15).rotateZ(Math.PI / 2), innerRim);
  for (const x of [-0.398, 0.398])
    hub.add(new T.CylinderGeometry(0.301, 0.301, 0.069, 15).rotateZ(Math.PI / 2).translate(x, 0, 0), metal);
  hub.build(false);

  return {
    group,
    wheel,
    update(time: number) {
      trickleTime.value = time;
      wheel.rotation.x = time * 0.69;
      runner.rotation.y = -time * 1.56;
      gearWheel.rotation.z = time * 0.69;
      gearPinion.rotation.z = -time * 1.15;
    },
  };
}
