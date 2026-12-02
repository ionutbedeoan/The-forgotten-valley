import * as T from 'three';
import { scanned } from './building-material';
import { durations, type FarmProgress } from './farm-economy';
import { granarySize } from './field-sites';
import { heightAt } from './land';
import type { Survey } from './granary-placement';
import { workshop } from './mesh-workshop';

const { width, depth, door } = granarySize;
const w = width / 2,
  d = depth / 2;
const decks = () => new T.Group();

function sackcloth() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = ((x >> 2) + (y >> 2)) % 2 === 0;
      const thread = Math.sin((((warp ? x : y) + 0.5) * Math.PI) / 2);
      const fibre = 212 + thread * 16 + Math.sin(x * 13.97 + y * 18.19) * 12;
      const index = (x + y * size) * 4;
      data.set([fibre, fibre, fibre, 255], index);
    }
  }
  const weave = new T.DataTexture(data, size, size);
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.repeat.set(5, 3);
  weave.magFilter = T.LinearFilter;
  weave.minFilter = T.LinearMipmapLinearFilter;
  weave.generateMipmaps = true;
  weave.anisotropy = 4;
  weave.needsUpdate = true;
  return new T.MeshStandardMaterial({
    color: 0xbfa382,
    map: weave,
    bumpMap: weave,
    bumpScale: 0.022,
    roughness: 0.98,
  });
}

export function createGranary() {
  const group = new T.Group();
  const building = decks(),
    plinth = decks(),
    frame = decks(),
    finished = decks(),
    reserve = decks();
  group.name = 'The meadow granary';
  building.add(plinth, frame, finished, reserve);
  group.add(building);
  const stone = scanned('rubble', 0xccc6b5, 0.75);
  const timber = scanned('oak', 0x9b8065, 0.78);
  const boards = scanned('oak', 0xcfaa82, 0.64);
  const slate = scanned('slate', 0xafb6b9, 0.65);
  const linen = sackcloth();
  const clay = new T.MeshStandardMaterial({ color: 0x996c49, roughness: 0.88 });
  const iron = new T.MeshStandardMaterial({ color: 0x363532, roughness: 0.72, metalness: 0.3 });
  for (const mat of [stone, timber, boards, slate, linen, iron, clay]) {
    mat.vertexColors = true;
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        outgoingLight += diffuseColor.rgb * vec3(.29,.27,.23);
        #include <opaque_fragment>`,
      );
    };
  }

  const base = workshop(plinth);
  base.box(stone, [0, -0.1, 0], [width + 0.12, 0.2, depth + 0.12]);
  // The door faces the meadow. Its landing is inset beneath deep eaves.
  base.box(stone, [0, -0.18, d + 0.24], [1.51, 0.19, 0.53], 0.96);
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 14; i++) {
      base.box(
        stone,
        [(-6.5 + i) * 0.397, -0.145, side * (d + 0.048)],
        [0.392, 0.23, 0.2],
        0.74 + ((i * 3) % 7) * 0.043,
      );
    }
    for (let i = 0; i < 11; i++) {
      base.box(
        stone,
        [side * (w + 0.043), -0.145, (-5 + i) * 0.373],
        [0.2, 0.23, 0.357],
        0.77 + ((i * 5) % 7) * 0.038,
      );
    }
  }
  for (let i = 0; i < 27; i++) {
    base.box(boards, [(i - 13) * 0.198, -0.013, 0], [0.193, 0.028, depth], 0.69 + ((i * 3) % 11) * 0.03);
  }
  base.build();
  const footingBox = new T.BoxGeometry(width, 1, depth);
  footingBox.setAttribute(
    'color',
    new T.BufferAttribute(new Float32Array(footingBox.attributes.position.count * 3).fill(0.78), 3),
  );
  const footing = new T.Mesh(footingBox, stone);
  footing.castShadow = true;
  footing.receiveShadow = true;
  plinth.add(footing);
  const bones = workshop(frame);
  for (const x of [-w, w]) for (const z of [-d, d]) bones.beam(timber, [x, -0.06, z], [x, 2.77, z], 0.21);
  for (const x of [-door / 2 - 0.078, door / 2 + 0.078]) bones.beam(timber, [x, 0, d], [x, 2.18, d], 0.17);
  bones.box(timber, [0, 2.17, d], [1.64, 0.18, 0.23]);
  for (const z of [-d, d]) {
    bones.beam(timber, [-w, 2.64, z], [w, 2.64, z], 0.2);
    bones.beam(timber, [-w - 0.43, 2.59, z], [0, 4.24, z], 0.18);
    bones.beam(timber, [0, 4.24, z], [w + 0.43, 2.59, z], 0.18);
    bones.beam(timber, [0, 2.64, z], [0, 4.2, z], 0.17);
    bones.beam(timber, [-w, 2.57, z], [-w + 0.72, 1.93, z], 0.14);
    bones.beam(timber, [w, 2.57, z], [w - 0.72, 1.93, z], 0.14);
  }
  for (const x of [-w, w]) {
    bones.beam(timber, [x, 2.64, -d], [x, 2.64, d], 0.19);
    bones.beam(timber, [x, 0.14, -d], [x, 0.14, d], 0.2);
  }
  bones.beam(timber, [0, 4.19, -d - 0.48], [0, 4.19, d + 0.56], 0.19);
  bones.build();

  const walls = workshop(finished);
  for (let i = 0; i < 31; i++) {
    const x = (i - 15) * 0.177;
    const tone = 0.71 + ((i * 17) % 13) * 0.031;
    walls.box(boards, [x, 1.33, -d], [0.174, 2.6, 0.114], tone);
    if (Math.abs(x) >= door / 2) walls.box(boards, [x, 1.33, d], [0.174, 2.6, 0.114], tone);
    else walls.box(boards, [x, 2.41, d], [0.172, 0.46, 0.115], tone);
    const top = 4.13 - Math.abs(x) * 0.53;
    for (const z of [-d, d]) {
      // Narrow loft vents between boards face both ends of the building.
      if (Math.abs(x) < 0.57 && i % 2 === 0) {
        walls.box(boards, [x, 2.84, z], [0.171, 0.36, 0.115], tone);
        walls.box(boards, [x, (3.55 + top) / 2, z], [0.171, top - 3.55, 0.115], tone);
      } else walls.box(boards, [x, (2.68 + top) / 2, z], [0.173, top - 2.68, 0.115], tone);
    }
  }
  for (let i = 0; i < 24; i++) {
    const z = (i - 11.5) * 0.177,
      tone = 0.7 + ((i * 9) % 13) * 0.035;
    for (const side of [-1, 1]) {
      const x = side * w,
        vent = i >= 8 && i < 16;
      walls.box(boards, [x, vent ? 0.8 : 1.35, z], [0.111, vent ? 1.52 : 2.61, 0.173], tone);
      if (vent) {
        walls.box(boards, [x, 2.45, z], [0.111, 0.39, 0.173], tone);
        walls.box(timber, [x, 1.96, z], [0.127, 0.59, 0.06], tone);
      }
    }
  }
  const angle = Math.atan2(1.65, w + 0.43);
  for (const side of [-1, 1]) {
    const tilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -angle * side);
    walls.box(boards, [side * 1.58, 3.35, 0], [3.57, 0.094, depth + 1.1], 0.68, tilt);
    for (let row = 0; row < 12; row++)
      for (let column = 0; column < 16; column++) {
        const x = side * (0.1 + row * 0.262),
          z = (column - 7.5) * 0.321 + ((row % 2) - 0.5) * 0.11;
        walls.box(
          slate,
          [x, 4.35 - Math.abs(x) * 0.527, z],
          [0.347, 0.052, 0.319],
          0.65 + ((column * 13 + row * 7) % 17) * 0.025,
          tilt,
        );
      }
  }
  for (let i = 0; i < 16; i++) walls.box(slate, [0, 4.37, (i - 7.5) * 0.325], [0.26, 0.105, 0.339], 0.87);
  // Open plank door, strap hinges, ladder and two bins leave the centre clear.
  for (let i = 0; i < 7; i++)
    walls.box(boards, [0.792 + i * 0.181, 1.04, d + 0.132], [0.173, 2.03, 0.083], 0.82 + (i % 3) * 0.065);
  for (const y of [0.44, 1.6]) walls.box(iron, [1.01, y, d + 0.177], [0.63, 0.06, 0.014]);
  walls.box(iron, [1.82, 0.99, d + 0.181], [0.049, 0.13, 0.035]);
  walls.box(timber, [-0.73, 1.1, d + 0.13], [0.11, 0.13, 0.11], 1.06);
  walls.box(iron, [-0.73, 1.1, d + 0.195], [0.066, 0.038, 0.023]);
  for (const x of [-1.57, -1.94]) walls.beam(timber, [x, 0, -1.44], [x, 2.62, -1.9], 0.078);
  for (let i = 1; i < 8; i++)
    walls.box(timber, [-1.755, i * 0.31, -1.44 - i * 0.055], [0.44, 0.059, 0.093], 0.9);
  for (const side of [-1, 1]) {
    const x = side * 1.97;
    for (let i = 0; i < 5; i++)
      walls.box(boards, [x + (i - 2) * 0.184, 0.45, 0.04], [0.18, 0.08, 2.77], 0.78 + (i % 3) * 0.07);
    for (const z of [1.31, 0.06, -1.24]) {
      for (const dx of [-0.38, 0.38]) walls.box(timber, [x + dx, 0.23, z], [0.091, 0.46, 0.43]);
    }
    walls.box(timber, [x - side * 0.36, 0.36, 0.04], [0.09, 0.11, 2.69], 0.93);
  }
  const jarProfile = [
    [0, 0],
    [0.09, 0],
    [0.127, 0.075],
    [0.13, 0.14],
    [0.109, 0.206],
    [0.065, 0.233],
    [0.065, 0.262],
    [0.086, 0.264],
    [0.085, 0.282],
    [0.062, 0.282],
    [0.062, 0.249],
    [0, 0.24],
  ].map(([r, h]) => new T.Vector2(r, h));
  walls.add(new T.LatheGeometry(jarProfile, 24).translate(2.16, 0.49, 0.59), clay, 0.95);
  walls.add(
    new T.SphereGeometry(1, 16, 8).scale(0.11, 0.035, 0.077).translate(-1.91, 0.533, 0.59),
    boards,
    0.89,
  );
  walls.beam(boards, [-1.85, 0.541, 0.62], [-1.7, 0.532, 0.74], 0.035);
  walls.box(boards, [0, 2.61, -1.16], [width - 0.32, 0.1, 1.69], 0.78);
  walls.build();

  const bagProfile = [
    [0, 0],
    [0.135, 0],
    [0.213, 0.035],
    [0.25, 0.126],
    [0.249, 0.243],
    [0.224, 0.335],
    [0.175, 0.404],
    [0.079, 0.464],
    [0.047, 0.491],
    [0.074, 0.527],
    [0.03, 0.54],
    [0, 0.527],
  ].map(([r, h]) => new T.Vector2(r, h));
  for (let i = 0; i < 6; i++) {
    const sackGroup = decks();
    const sack = workshop(sackGroup);
    const x = (i < 3 ? -1 : 1) * (1.9 + (i % 2) * 0.13),
      z = 1.02 - (i % 3) * 0.97;
    const scale = 1 + ((i % 3) - 1) * 0.075;
    const fabric = new T.LatheGeometry(bagProfile, 24).scale(scale, scale, scale * 0.86);
    const vertices = fabric.attributes.position;
    for (let j = 0; j < vertices.count; j++) {
      const px = vertices.getX(j),
        py = vertices.getY(j),
        pz = vertices.getZ(j);
      const a = Math.atan2(pz, px),
        fold = 1 + 0.09 * Math.sin(a * 7 + i) * Math.cos(py * 9);
      vertices.setXYZ(j, px * fold + 0.04 * py, py, pz * fold);
    }
    fabric.computeVertexNormals();
    sack.add(fabric.translate(x, 0.49, z), linen, 0.87 + (i % 3) * 0.07);
    sack.add(
      new T.TorusGeometry(0.049 * scale, 0.011, 5, 16)
        .rotateX(-Math.PI / 2)
        .translate(x + 0.02, 0.49 + 0.488 * scale, z),
      timber,
      0.88,
    );
    sack.build();
    reserve.add(sackGroup);
  }

  const preview = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xd9bf78, depthTest: true }),
  );
  preview.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(24 * 3), 3));
  preview.frustumCulled = false;
  preview.visible = false;
  group.add(preview);
  return {
    group,
    showSurvey(survey: Survey | null) {
      preview.visible = survey !== null;
      if (!survey) return;
      const { x, z, site } = survey;
      const edges = [
        [-w, -d],
        [w, -d],
        [w, d],
        [-w, d],
      ] as const;
      const pos = preview.geometry.attributes.position;
      let i = 0;
      for (const [a, b] of edges) {
        const px = x + a,
          pz = z + b,
          y = site?.floor ?? heightAt(px, pz) + 0.11;
        const [c, e] = edges[(i / 6 + 1) % 4];
        const qx = x + c,
          qz = z + e,
          qy = site?.floor ?? heightAt(qx, qz) + 0.11;
        pos.setXYZ(i++, px, y + 0.075, pz);
        pos.setXYZ(i++, qx, qy + 0.075, qz);
        pos.setXYZ(i++, px, y + 0.66, pz);
        pos.setXYZ(i++, qx, qy + 0.66, qz);
        pos.setXYZ(i++, px, y + 0.075, pz);
        pos.setXYZ(i++, px, y + 0.66, pz);
      }
      pos.needsUpdate = true;
      preview.material.color.setHex(site ? 0xeed796 : 0xee8167);
    },
    update(farm: FarmProgress) {
      if (!farm.granary) {
        building.visible = false;
        return 0;
      }
      const { site, readyAt, flour } = farm.granary;
      building.visible = true;
      building.position.set(site.x, site.floor, site.z);
      footing.position.y = -site.footing / 2 - 0.16;
      footing.scale.y = site.footing;
      const phase = readyAt === null ? 3 : readyAt - farm.time < durations.granary * 0.65 ? 2 : 1;
      frame.visible = phase >= 2;
      finished.visible = phase === 3;
      reserve.visible = finished.visible;
      reserve.children.forEach((sack, i) => {
        sack.visible = flour > i * 3;
      });
      return phase;
    },
  };
}
