import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { farmSite as site, furnishings } from './farm-site';
import { heightAt } from './land';

const loader = new T.TextureLoader();
type Point = [number, number, number];
type Surface = T.MeshStandardMaterial;

function addRoomFill(surface: Surface) {
  // Keep the fill on the house surfaces so the outdoor shaders gain no extra light loops.
  surface.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vRoomPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoomPoint=position;');
    shader.fragmentShader =
      'varying vec3 vRoomPoint;\n' +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
      vec3 room=vRoomPoint;
      float indoor=step(abs(room.x),4.161)*step(abs(room.z),3.261)*step(room.y,2.77);
      vec3 fromDoor=room-vec3(0.,1.24,2.88);
      float entrance=.42/(1.+.56*dot(fromDoor,fromDoor));
      vec3 fromWindow=room-vec3(-2.2,.53,1.9);
      float windowSpill=.72/(1.+2.6*dot(fromWindow,fromWindow));
      float bounce=.22+.055*smoothstep(0.,2.4,room.y);
      reflectedLight.indirectDiffuse+=indoor*diffuseColor.rgb*
        (bounce*vec3(1.,.80,.61)+entrance*vec3(.75,.85,1.)+windowSpill*vec3(1.,.86,.64));`,
      );
  };
}

function scanned(name: string, color: number, relief: number) {
  const surface = new T.MeshStandardMaterial({ color, roughness: 0.88 });
  const maps = { map: 'diff', normalMap: 'nor_gl', roughnessMap: 'rough' } as const;
  for (const [slot, file] of Object.entries(maps) as [keyof typeof maps, string][]) {
    const texture = loader.load('/assets/farm/' + name + '-' + file + '.webp', undefined, undefined, () => {
      const fallback = document.createElement('canvas');
      fallback.width = fallback.height = 1;
      const context = fallback.getContext('2d')!;
      context.fillStyle = slot === 'normalMap' ? '#8080ff' : slot === 'roughnessMap' ? '#ddd' : '#b0a99b';
      context.fillRect(0, 0, 1, 1);
      texture.image = fallback;
      texture.needsUpdate = true;
    });
    if (slot === 'map') texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.anisotropy = 4;
    surface[slot] = texture;
  }
  surface.normalScale.set(relief, relief);
  return surface;
}

export function createFarmhouse() {
  const root = new T.Group();
  root.name = 'The forgotten farmhouse';
  root.position.set(site.x, site.floor, site.z);
  root.rotation.y = -Math.PI / 2;
  const meshBatches = new Map<Surface, T.BufferGeometry[]>();
  const lime = scanned('lime', 0xebddc3, 0.58);
  const stone = scanned('rubble', 0xc7c0af, 0.94);
  const slate = scanned('slate', 0x9fa7a7, 1);
  const oak = scanned('oak', 0xd0a47b, 0.68);
  const darkOak = oak.clone();
  darkOak.color.set(0xb78c65);
  darkOak.emissiveMap = darkOak.map;
  darkOak.emissive.set(0x675441);
  darkOak.emissiveIntensity = 0.2;
  const shutters = oak.clone();
  shutters.color.set(0x89a69c);
  const iron = new T.MeshStandardMaterial({ color: 0x37362c, roughness: 0.65, metalness: 0.45 });
  const entranceOak = oak.clone();
  entranceOak.color.set(0xc9a078);
  const clay = new T.MeshStandardMaterial({ color: 0x856041, roughness: 0.93 });
  const paper = new T.MeshStandardMaterial({ color: 0xddc994, roughness: 1, side: T.DoubleSide });
  const ink = new T.MeshStandardMaterial({ color: 0x514737, roughness: 1 });
  const soot = new T.MeshStandardMaterial({ color: 0x38332b, roughness: 1 });
  const cloth = new T.MeshStandardMaterial({ color: 0xb8ab87, roughness: 1, side: T.DoubleSide });
  const trim = stone.clone();
  trim.color.set(0xe0d4bc);
  const flagstone = new T.MeshStandardMaterial({ color: 0xbeb9a8, roughness: 0.98 });
  flagstone.map = loader.load('/assets/land/limestone-color.webp');
  flagstone.map.colorSpace = T.SRGBColorSpace;
  const { halfWidth: w, halfDepth: d, wall, doorWidth, doorHeight } = site;
  const eave = 2.79,
    ridge = 6.27,
    over = d + 0.59;
  const key = new T.Vector3(0, 1, 0);
  let seed = 8736;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  function add(geo: T.BufferGeometry, surface: Surface) {
    if (geo.index) {
      const unfolded = geo.toNonIndexed();
      geo.dispose();
      geo = unfolded;
    }
    const bucket = meshBatches.get(surface) ?? [];
    bucket.push(geo);
    meshBatches.set(surface, bucket);
  }
  function box(
    surface: Surface,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    ry = 0,
  ) {
    const g = new T.BoxGeometry(sx, sy, sz);
    const uv = g.attributes.uv;
    const pairs = [
      [sz, sy],
      [sz, sy],
      [sx, sz],
      [sx, sz],
      [sx, sy],
      [sx, sy],
    ];
    for (let i = 0; i < uv.count; i++) {
      const [u, v] = pairs[Math.floor(i / 4)];
      uv.setXY(i, uv.getX(i) * u * 0.5 + x * 0.29, uv.getY(i) * v * 0.5 + z * 0.31 + y * 0.2);
    }
    g.rotateY(ry);
    g.translate(x, y, z);
    add(g, surface);
  }
  function beam(surface: Surface, from: Point, to: Point, width: number, depth = width) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to),
      span = b.clone().sub(a);
    const g = new T.BoxGeometry(width, span.length(), depth);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        uv.getX(i) * width * 0.65 + from[0] * 0.37,
        uv.getY(i) * span.length() * 0.54 + to[2] * 0.23,
      );
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(key, span.normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    add(g, surface);
  }
  function face(surface: Surface, points: Point[], uvs: number[], indices: number[]) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g, surface);
  }
  function pottery(x: number, y: number, z: number, r: number, h: number) {
    const profile = [
      [0, 0],
      [0.57, 0],
      [0.88, 0.18],
      [1, 0.55],
      [0.79, 0.79],
      [0.58, 0.82],
      [0.64, 1],
      [0.5, 1],
      [0.44, 0.82],
    ].map(([u, v]) => new T.Vector2(u * r, v * h));
    const g = new T.LatheGeometry(profile, 14);
    g.translate(x, y, z);
    add(g, clay);
  }

  // Front and rear share the same construction but have different openings.
  const windowW = 0.91,
    windowLow = 1.09,
    windowHigh = 1.96;
  type Opening = { at: number; width: number; from: number; to: number; window?: boolean };
  const windowAt = (at: number): Opening => ({
    at,
    width: windowW,
    from: windowLow,
    to: windowHigh,
    window: true,
  });
  function buildWall(side: number, gable: boolean, openings: Opening[]) {
    const span = gable ? d : w;
    const normal = side * (gable ? w : d);
    const q = (u: number, y: number, v: number): Point => (gable ? [v, y, u] : [u, y, v]);
    function tile(surface: Surface, u: number, y: number, v: number, su: number, sy: number, sv: number) {
      if (su <= 0 || sy <= 0) return;
      box(surface, ...q(u, y, v), ...((gable ? [sv, sy, su] : [su, sy, sv]) as Point));
    }
    const run = (a: number, b: number, lo: number, hi: number, surface: Surface, thickness: number = wall) =>
      tile(surface, (a + b) / 2, (lo + hi) / 2, normal, b - a, hi - lo, thickness);
    let start = -span;
    for (const hole of openings) {
      const left = hole.at - hole.width / 2,
        right = hole.at + hole.width / 2;
      run(start, left, -0.07, 2.77, lime);
      run(left, right, -0.07, hole.from, lime);
      run(left, right, hole.to, 2.77, lime);
      if (hole.window) {
        const face = normal + side * wall * 0.55;
        tile(darkOak, hole.at, windowHigh + 0.075, normal, 1.04, 0.15, 0.35);
        tile(trim, hole.at, windowLow - 0.045, face, 1.15, 0.095, 0.47);
        for (const s of [-1, 1]) {
          tile(darkOak, hole.at + s * 0.43, 1.53, normal, 0.09, 0.82, 0.29);
          const shutter = hole.at + s * 0.71;
          tile(shutters, shutter, 1.54, face, 0.4, 0.89, 0.059);
          for (const y of [1.32, 1.78]) tile(darkOak, shutter, y, face + side * 0.04, 0.4, 0.045, 0.036);
        }
        tile(darkOak, hole.at, 1.52, normal, 0.045, 0.8, 0.08);
        tile(darkOak, hole.at, 1.53, normal, 0.88, 0.042, 0.08);
      }
      start = right;
    }
    run(start, span, -0.07, 2.77, lime);
    // A rough stone belt covers the terrain cut on all four sides.
    const lowerDoor = openings.find((o) => !o.window);
    const wallRuns = lowerDoor
      ? [
          [-span, -doorWidth / 2],
          [doorWidth / 2, span],
        ]
      : [[-span, span]];
    for (const [a, b] of wallRuns) {
      run(a, b, -0.31, 0.27, stone, wall + 0.084);
      let u = a;
      while (u < b - 0.08) {
        const sz = Math.min(b - u, 0.26 + rand() * 0.32);
        tile(
          trim,
          u + sz * 0.5,
          -0.09 + rand() * 0.105,
          normal + side * (wall * 0.5 + 0.02),
          sz * 0.96,
          0.14 + rand() * 0.2,
          0.09 + rand() * 0.06,
        );
        u += sz;
      }
    }
    for (const edge of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const u = edge * (span - 0.12);
        tile(
          trim,
          u,
          0.37 + j * 0.43,
          normal + side * 0.155,
          (j % 2 ? 0.49 : 0.38) + rand() * 0.07,
          0.31,
          0.16,
        );
      }
    }
    tile(darkOak, 0, 2.65, normal + side * 0.09, span * 2 + 0.15, 0.17, 0.27);
  }
  buildWall(1, false, [windowAt(-2.2), { at: 0, width: doorWidth, from: 0, to: doorHeight }, windowAt(2.45)]);
  buildWall(-1, false, [windowAt(-0.82)]);
  buildWall(1, true, [windowAt(0.52)]);
  buildWall(-1, true, [windowAt(-0.78)]);

  for (const sign of [-1, 1]) {
    const x = sign * (w + 0.15);
    const points: Point[] = [
      [x, eave - 0.15, -d - 0.13],
      [x, eave - 0.15, d + 0.13],
      [x, ridge - 0.13, 0],
    ];
    face(darkOak, points, [0, 0, 3.8, 0, 1.9, 1.9], sign > 0 ? [2, 1, 0] : [0, 1, 2]);
    for (const z of [-1.4, 0, 1.4]) {
      beam(oak, [x + sign * 0.044, eave, z], [x + sign * 0.044, ridge - 0.43 - Math.abs(z) * 0.89, z], 0.085);
    }
    beam(darkOak, [x + sign * 0.051, 3.72, -2.31], [x + sign * 0.051, 3.72, 2.31], 0.14);
    for (const side of [-1, 1])
      beam(darkOak, [sign * (w + 0.47), eave - 0.07, side * over], [sign * (w + 0.47), ridge, 0], 0.17, 0.23);
  }

  for (const side of [-1, 1]) {
    const left = -w - 0.48,
      right = w + 0.48;
    const winding = side === 1 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    face(
      darkOak,
      [
        [left, eave - 0.13, side * over],
        [right, eave - 0.13, side * over],
        [right, ridge - 0.13, 0],
        [left, ridge - 0.13, 0],
      ],
      [0, 0, 3.8, 0, 3.8, 2.4, 0, 2.4],
      winding.slice().reverse(),
    );
    const rowCount = 13,
      columnCount = 18;
    for (let row = 0; row < rowCount; row++) {
      const start = row / rowCount,
        end = Math.min(1, (row + 1.04) / rowCount);
      const z0 = side * over * (1 - start),
        z1 = side * over * (1 - end);
      const y0 = eave + (ridge - eave) * start,
        y1 = eave + (ridge - eave) * end;
      const cell = (right - left) / columnCount;
      for (let col = 0; col <= columnCount; col++) {
        const stagger = row % 2 === 0 ? 0 : cell * 0.5;
        const a = Math.max(left, left + col * cell - stagger);
        const b = Math.min(right, left + (col + 1) * cell - stagger);
        if (b - a < 0.05) continue;
        const lip = 0.032 + rand() * 0.035;
        const chipA = (rand() - 0.5) * 0.045,
          chipB = (rand() - 0.5) * 0.043;
        const u = (col * 0.122 + row * 0.38) % 0.84,
          v = (row * 0.071 + col * 0.148) % 0.89;
        face(
          slate,
          [
            [a, y0 + lip, z0 + side * chipA],
            [b, y0 + lip, z0 + side * chipB],
            [b, y1 + 0.015, z1],
            [a, y1 + 0.015, z1],
          ],
          [u, v, u + 0.117, v, u + 0.117, v + 0.082, u, v + 0.082],
          winding,
        );
        face(
          slate,
          [
            [a, y0 - 0.012, z0 + side * chipA],
            [b, y0 - 0.012, z0 + side * chipB],
            [b, y0 + lip, z0 + side * chipB],
            [a, y0 + lip, z0 + side * chipA],
          ],
          [u, v, u + 0.117, v, u + 0.117, v + 0.028, u, v + 0.028],
          winding,
        );
      }
    }
    beam(darkOak, [left, eave - 0.07, side * over], [right, eave - 0.07, side * over], 0.14, 0.2);
    for (let i = 0; i < 17; i++) {
      const x = -4.15 + i * 0.517;
      beam(oak, [x, 2.67, side * 3.47], [x, 2.76 + rand() * 0.024, side * 3.98], 0.102, 0.122);
    }
  }
  for (let i = 0; i < 27; i++)
    box(slate, -4.71 + i * 0.359, ridge + 0.025, 0, 0.37, 0.09, 0.26 + (i % 3) * 0.016);
  for (let i = 0; i < 9; i++) {
    box(stone, -2.65 + i * 0.009, 4.78 + i * 0.237, -1.45, 0.64 - i * 0.014, 0.244, 0.69 - i * 0.012);
  }
  box(trim, -2.58, 6.82, -1.45, 0.75, 0.13, 0.81);
  box(soot, -2.58, 6.896, -1.45, 0.41, 0.018, 0.43);
  // The door stays swung to the side of the actual walkable opening.
  for (const sign of [-1, 1])
    box(darkOak, sign * (doorWidth / 2 + 0.065), doorHeight / 2, d + 0.02, 0.13, doorHeight + 0.05, 0.42);
  box(darkOak, 0, doorHeight + 0.1, d, 0.1 + doorWidth, 0.2, 0.43);
  const hinge = doorWidth * 0.5 + 0.004;
  for (let i = 0; i < 7; i++) {
    const y = 1.04 + (i % 3 === 0 ? 0.016 : 0);
    box(
      entranceOak,
      hinge,
      y,
      d - 0.13 - (i + 0.5) * (doorWidth / 7),
      0.088,
      2.12 - (i % 3) * 0.018,
      doorWidth / 7 - 0.009,
    );
  }
  for (const y of [0.37, 1.69]) box(darkOak, hinge - 0.059, y, d - 0.65, 0.058, 0.13, 1.12);
  const handle = new T.TorusGeometry(0.065, 0.012, 6, 12);
  handle.rotateY(Math.PI / 2);
  handle.translate(hinge - 0.092, 0.98, d - 1.11);
  add(handle, iron);
  box(trim, 0, -0.106, d + 0.3, 1.67, 0.208, 0.88);
  for (let p = 0; p < 19; p++) {
    const z = 3.98 + p * 0.403,
      worldX = site.x - z,
      x = (rand() - 0.5) * 0.46;
    const y = heightAt(worldX, site.z + x) - site.floor;
    const slab = new T.CylinderGeometry(0.5, 0.54, 0.06 + rand() * 0.031, 5 + Math.floor(rand() * 3));
    slab.scale(0.81 + rand() * 0.38, 1, 0.41 + rand() * 0.19);
    slab.rotateY((rand() - 0.5) * 0.23);
    slab.translate(x, y + 0.017, z);
    add(slab, flagstone);
  }

  // Floor, ceiling and furniture keep the middle of the room open.
  for (let i = 0; i < 23; i++) {
    const x = -4.08 + (i + 0.5) * (8.16 / 23);
    box(oak, x, -0.045, 0, 8.16 / 23 - 0.005, 0.092, 6.58);
  }
  box(darkOak, 0, 2.69, 0, 8.39, 0.15, 6.51);
  for (const x of [-3.61, -2.4, -1.2, 0, 1.2, 2.4, 3.61]) beam(oak, [x, 2.54, -d], [x, 2.54, d], 0.17, 0.2);
  beam(darkOak, [-w, 2.46, 0], [w, 2.46, 0], 0.22, 0.19);
  const f = furnishings.hearth;
  box(stone, f.x, 0.095, f.z + 0.04, f.width, 0.19, f.depth + 0.07);
  box(soot, f.x, 0.62, f.z - 0.38, 1.39, 1.25, 0.25);
  for (const s of [-1, 1])
    for (let row = 0; row < 5; row++)
      box(
        trim,
        f.x + s * 0.73 + (rand() - 0.5) * 0.05,
        0.23 + row * 0.21,
        f.z,
        0.32 + rand() * 0.12,
        0.21,
        0.76 + rand() * 0.11,
      );
  box(oak, f.x, 1.21, f.z + 0.12, 1.85, 0.19, 0.65);
  for (let row = 0; row < 4; row++) {
    const width = 1.57 - row * 0.12;
    for (let col = 0; col < 4; col++) {
      box(
        col % 3 === 0 ? trim : stone,
        f.x + ((col - 1.5) * width) / 4,
        1.39 + row * 0.179,
        f.z - 0.09 - row * 0.039,
        width / 4 + 0.018,
        0.186,
        0.76 - row * 0.085,
      );
    }
  }
  for (let i = 0; i < 5; i++) {
    beam(
      darkOak,
      [f.x - 0.35 + i * 0.1, 0.29, f.z + 0.25],
      [f.x + 0.35 - i * 0.11, 0.36, f.z - 0.26],
      0.1,
      0.1,
    );
  }
  const t = furnishings.table;
  for (let i = 0; i < 5; i++)
    box(oak, t.x, 0.81, t.z + (i - 2) * 0.185, t.width + (rand() - 0.5) * 0.065, 0.102, 0.18);
  for (const xs of [-1, 1])
    for (const zs of [-1, 1])
      beam(darkOak, [t.x + xs * 0.85, 0.04, t.z + zs * 0.35], [t.x + xs * 0.72, 0.8, t.z + zs * 0.31], 0.13);
  beam(darkOak, [t.x - 0.91, 0.32, t.z], [t.x + 0.91, 0.32, t.z], 0.09);
  for (const b of [furnishings.bench, furnishings.wallBench]) {
    box(oak, b.x, 0.46, b.z, b.width, 0.095, b.depth);
    for (const sign of [-1, 1])
      box(
        darkOak,
        b.x + sign * Math.max(0, b.width / 2 - 0.22),
        0.22,
        b.z + sign * (b.depth > 0.8 ? 0.71 : 0),
        0.13,
        0.45,
        0.21,
      );
  }
  const chest = furnishings.chest;
  box(darkOak, chest.x, 0.27, chest.z, chest.width, 0.54, chest.depth);
  box(oak, chest.x, 0.56, chest.z, chest.width + 0.05, 0.085, chest.depth + 0.06);
  for (const x of [chest.x - 0.45, chest.x + 0.45]) box(iron, x, 0.33, chest.z + 0.296, 0.056, 0.48, 0.023);
  box(oak, 0.62, 1.57, -3.02, 1.69, 0.06, 0.36);
  for (const x of [0.02, 1.24]) {
    beam(darkOak, [x, 1.28, -3.1], [x, 1.56, -2.88], 0.066);
  }
  pottery(0.08, 1.61, -2.98, 0.14, 0.24);
  pottery(0.53, 1.61, -2.97, 0.115, 0.182);
  pottery(1.11, 1.61, -3, 0.18, 0.28);
  pottery(t.x + 0.68, 0.865, t.z - 0.2, 0.15, 0.28);
  pottery(t.x + 0.75, 0.864, t.z + 0.196, 0.112, 0.13);
  pottery(-3.64, 0.045, -1.13, 0.205, 0.41);
  pottery(-3.54, 0.045, -0.72, 0.143, 0.29);
  beam(oak, [-3.985, 1.45, 0.31], [-3.985, 1.45, 2.38], 0.115, 0.08);
  for (const z of [0.57, 1.05, 1.6, 2.08]) beam(darkOak, [-3.97, 1.45, z], [-3.82, 1.48, z], 0.05);
  face(
    cloth,
    [
      [-3.83, 1.47, 1.87],
      [-3.86, 1.49, 2.43],
      [-3.83, 0.87, 2.46],
      [-3.76, 0.82, 1.89],
    ],
    [0, 0, 1, 0, 1, 1, 0, 1],
    [0, 1, 2, 0, 2, 3],
  );
  // A folded survey map with hand-drawn contour lines.
  const px = t.x - 0.27,
    pz = t.z + 0.035;
  face(
    paper,
    [
      [px - 0.39, 0.865, pz - 0.26],
      [px + 0.39, 0.873, pz - 0.23],
      [px + 0.38, 0.866, pz + 0.21],
      [px - 0.41, 0.879, pz + 0.25],
    ],
    [0, 0, 1, 0, 1, 1, 0, 1],
    [0, 2, 1, 0, 3, 2],
  );
  for (let i = 0; i < 26; i++) {
    const x = px + (i - 13) * 0.026,
      z = pz + Math.sin(i * 0.27) * 0.11;
    box(ink, x, 0.88, z, 0.031, 0.001, 0.005, (rand() - 0.5) * 0.68);
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 10; i++) {
      const x = px + 0.09 + i * 0.023,
        z = pz - 0.16 + row * 0.061 + Math.sin(0.61 * i + row) * 0.014;
      box(ink, x, 0.881, z, 0.028, 0.001, 0.002, 0.2 * Math.sin(i + row));
    }
  }
  face(
    cloth,
    [
      [-3.72, 0.42, 0.49],
      [-3.28, 0.47, 0.46],
      [-3.27, 0.52, 1.12],
      [-3.73, 0.51, 1.08],
      [-3.73, 0.18, 1.17],
      [-3.27, 0.15, 1.21],
    ],
    [0, 0, 1, 0, 1, 0.6, 0, 0.6, 0, 1, 1, 1],
    [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4],
  );

  for (const [surface, pieces] of meshBatches) {
    addRoomFill(surface);
    const merged = mergeGeometries(pieces);
    if (merged) {
      const mesh = new T.Mesh(merged, surface);
      mesh.castShadow = surface !== paper && surface !== ink;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
    pieces.forEach((geo) => geo.dispose());
  }
  return root;
}
