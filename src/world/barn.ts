import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  barn,
  barnWalls,
  hayStore,
  pen,
  penRails,
  penTrough,
  stallRails,
  workbench,
} from './barn-site';
import { scanned } from './building-material';
import { heightAt } from './land';
import { workshop } from './mesh-workshop';

export function createBarn() {
  const group = new T.Group();
  group.name = 'Meadow barn and livestock yard';
  const { add, beam, box, build } = workshop(group);
  const { x, z, floor, w, d, door } = barn;
  const timber = scanned('oak', 0x9e7756, 0.79);
  const planks = timber.clone();
  planks.color.setHex(0xcbb399);
  const pegs = timber.clone();
  pegs.color.setHex(0x79614b);
  const granite = scanned('rubble', 0xcecbb8, 0.91);
  const chalk = granite.clone();
  chalk.color.setHex(0xe4ddc9);
  const shingles = scanned('slate', 0x948f82, 0.88);
  const iron = new T.MeshStandardMaterial({ color: 0x47483f, roughness: 0.82, metalness: 0.29 });
  const straw = scanned('hay', 0xd4be91, 0.78);
  const twine = new T.MeshStandardMaterial({ color: 0x89724a, roughness: 1 });
  const water = new T.MeshStandardMaterial({ color: 0x485d54, roughness: 0.21, metalness: 0.13 });
  for (const mat of [timber, planks, pegs, granite, chalk, shingles, iron, straw, twine, water])
    mat.vertexColors = true;
  for (const surface of [planks, pegs, granite, chalk, timber, straw]) {
    surface.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 vBarnPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvBarnPoint=position;',
        );
      shader.fragmentShader =
        'varying vec3 vBarnPoint;\n' +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
        vec3 p=vBarnPoint-vec3(${x},${floor},${z});
        float indoor=step(abs(p.x),${w - 0.09})*step(abs(p.z),${d - 0.09})*step(p.y,5.25);
        vec3 lamp=p-vec3(2.62,2.1,-1.92);
        float distanceFromDoor=${d}-abs(p.z);
        float threshold=.65/(1.+.8*p.x*p.x+.65*distanceFromDoor*distanceFromDoor);
        float lamplight=.65/(1.+1.2*dot(lamp,lamp));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(.14,.155,.138)+indoor*(vec3(.32,.274,.224)+threshold*vec3(.61,.65,.71)+lamplight*vec3(1.,.51,.22)));`,
        );
    };
    surface.customProgramCacheKey = () => 'meadow-barn-light';
  }
  let seed = 90718;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tone = () => 0.77 + random() * 0.28;
  const eave = 2.67,
    ridge = 5.12;
  const roofY = (across: number) => ridge - (Math.abs(across) * (ridge - eave)) / d;

  for (const s of [-1, 1]) {
    box(granite, [x + s * w, floor - 0.22, z], [0.48, 0.36, d * 2 + 0.3]);
    for (const p of [-1, 1])
      box(granite, [x + (s * (w + door)) / 2, floor - 0.22, z + p * d], [w - door + 0.16, 0.36, 0.48]);
  }
  for (const part of barnWalls) {
    box(granite, [part.x, floor + 0.37, part.z], [part.w + 0.035, 0.82, part.d + 0.035], tone());
    const alongX = part.w > part.d;
    const span = alongX ? part.w : part.d;
    for (let offset = -span / 2 + 0.11; offset < span / 2 - 0.04; offset += 0.215) {
      const px = part.x + (alongX ? offset : 0),
        pz = part.z + (alongX ? 0 : offset);
      const high = alongX ? eave : roofY(pz - z);
      const vent = !alongX && Math.abs(offset) < 0.69;
      const depth = 0.205 + random() * 0.041;
      box(
        timber,
        [px, floor + (high + (vent ? 2.16 : 0.75)) / 2, pz],
        alongX ? [depth, high - (vent ? 2.16 : 0.75), 0.223] : [0.223, high - (vent ? 2.16 : 0.75), depth],
        tone(),
      );
      if (vent) box(timber, [px, floor + 1.05, pz], [0.223, 0.61, depth], tone());
    }
    box(pegs, [part.x, floor + 0.8, part.z], [part.w + 0.09, 0.145, part.d + 0.1]);
  }
  for (const s of [-1, 1]) {
    const wallZ = z + s * d;
    for (const side of [-1, 1]) {
      box(chalk, [x + side * (door + 0.14), floor + 0.48, wallZ], [0.38, 0.99, 0.43], tone());
      box(pegs, [x + side * (door + 0.042), floor + 1.57, wallZ], [0.197, 2.89, 0.34]);
      for (let i = 0; i < 5; i++) {
        const px = x + side * (w + 0.136),
          pz = z + s * (d - 0.18);
        box(chalk, [px, floor + 0.11 + i * 0.177, pz], [0.15, 0.152, 0.39 + (i % 2) * 0.21], tone());
      }
    }
    box(pegs, [x, floor + 2.42, wallZ], [door * 2 + 0.63, 0.29, 0.45], tone());
    box(chalk, [x, floor - 0.018, wallZ], [door * 2 + 0.16, 0.1, 0.57]);
    box(pegs, [x, floor + eave - 0.047, wallZ], [w * 2 + 0.28, 0.196, 0.24]);
    // North doors are pinned along the facade with their hinges exposed.
    if (s === -1)
      for (const side of [-1, 1]) {
        const hinge = x + side * (door + 0.17);
        for (let i = 0; i < 7; i++)
          box(
            planks,
            [hinge + side * (0.064 + i * 0.153), floor + 1.08, wallZ - 0.21],
            [0.148, 2.11, 0.087],
            tone(),
          );
        for (const row of [0.34, 1.77]) {
          box(iron, [hinge + side * 0.315, floor + row, wallZ - 0.27], [0.73, 0.069, 0.061], tone());
          box(iron, [hinge, floor + row, wallZ - 0.23], [0.087, 0.17, 0.082]);
        }
      }
  }
  for (const beamX of [x - w + 0.12, x - 2.31, x, x + 2.31, x + w - 0.12]) {
    box(pegs, [beamX, floor + eave - 0.123, z], [0.235, 0.227, d * 2]);
    beam(pegs, [beamX, floor + eave, z - d], [beamX, floor + ridge - 0.087, z], 0.17);
    beam(pegs, [beamX, floor + ridge - 0.087, z], [beamX, floor + eave, z + d], 0.17);
    if (Math.abs(x - beamX) > 4) box(pegs, [beamX, floor + 3.46, z], [0.177, 1.71, 0.164]);
  }
  for (const s of [-1, 1]) {
    const pitch = Math.atan((ridge - eave) / d);
    const angle = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), s * pitch);
    const eaveDepth = d + 0.53;
    box(
      pegs,
      [x, floor + roofY(eaveDepth / 2), z + (s * eaveDepth) / 2],
      [w * 2 + 0.98, 0.155, eaveDepth / Math.cos(pitch)],
      1,
      angle,
    );
    for (let row = 0; row < 14; row++) {
      const across = 0.11 + row * 0.279;
      for (let bx = x - w - 0.43 + (row % 2) * 0.213; bx < x + w + 0.47; bx += 0.433)
        box(
          shingles,
          [bx, floor + roofY(across) + 0.126 + random() * 0.029, z + s * across],
          [0.45 + random() * 0.024, 0.061, 0.41],
          tone(),
          angle,
        );
    }
    for (const gable of [x - w - 0.54, x + w + 0.54])
      beam(
        chalk,
        [gable, floor + ridge + 0.14, z],
        [gable, floor + roofY(eaveDepth), z + s * eaveDepth],
        0.139,
      );
  }
  for (let px = x - w - 0.52; px < x + w + 0.52; px += 0.37)
    box(shingles, [px, floor + ridge + 0.184, z], [0.395, 0.118, 0.292], tone());
  // Two stalls share a feed wall. Both stall bays and the cross-aisle stay open.
  box(granite, [x, floor - 0.07, z], [w * 2 - 0.08, 0.14, d * 2 - 0.08]);
  for (let pz = z - d + 0.14; pz < z + d; pz += 0.374)
    for (let px = x - 0.9; px < x + 1.1; px += 0.49)
      box(chalk, [px, floor + 0.007, pz], [0.46, 0.025 + random() * 0.015, 0.362], tone());
  for (const rail of stallRails) {
    const wide = rail.w > rail.d;
    for (const height of [0.33, 0.68, 1.03])
      box(timber, [rail.x, floor + height, rail.z], [rail.w, 0.135, rail.d], tone());
    for (const side of [-1, 1])
      box(
        pegs,
        [rail.x + (wide ? (side * rail.w) / 2 : 0), floor + 0.54, rail.z + (!wide ? (side * rail.d) / 2 : 0)],
        [0.163, 1.18, 0.169],
        tone(),
      );
  }
  function trough(px: number, py: number, pz: number, width: number, wet: boolean) {
    box(pegs, [px, py + 0.18, pz], [width, 0.24, 0.52]);
    for (const s of [-1, 1]) {
      box(planks, [px + s * (width * 0.5 - 0.037), py + 0.35, pz], [0.103, 0.35, 0.64], tone());
      box(timber, [px, py + 0.367, pz + s * 0.28], [width, 0.27, 0.11], tone());
      box(granite, [px + s * width * 0.32, py + 0.085, pz], [0.25, 0.214, 0.65], tone());
    }
    box(wet ? water : straw, [px, py + 0.316, pz], [width - 0.22, 0.026, 0.434], 0.91);
  }
  for (const pz of [20.81, 23.75]) {
    box(straw, [31.34, floor + 0.008, pz], [2.25, 0.021, 1.64], 0.68);
    trough(30.6, floor, pz, 1.12, false);
  }
  function hay(px: number, py: number, pz: number, scale: number) {
    const bale = new RoundedBoxGeometry(0.92 * scale, 0.69 * scale, 0.75 * scale, 3, 0.12 * scale);
    const positions = bale.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      positions.setY(i, positions.getY(i) * (1 + random() * 0.115));
      positions.setZ(i, positions.getZ(i) * (1 + random() * 0.118));
    }
    bale.computeVertexNormals();
    bale.translate(px, py, pz);
    add(bale, straw, tone());
    for (const offset of [-0.242, 0.234]) {
      const rx = px + offset * scale,
        h = 0.335 * scale,
        width = 0.37 * scale;
      for (const side of [-1, 1]) {
        beam(twine, [rx, py + side * h, pz - width], [rx, py + side * h, pz + width], 0.022);
        beam(twine, [rx, py - h, pz + side * width], [rx, py + h, pz + side * width], 0.022);
      }
    }
    for (let i = 0; i < 47; i++) {
      const sy = py + (random() - 0.5) * scale * 0.66,
        sz = pz + (i % 2 === 0 ? 0.37 : -0.37) * scale;
      const bx = px + (random() - 0.5) * 0.8 * scale;
      beam(
        straw,
        [bx, sy, sz],
        [bx + 0.11 + random() * 0.14, sy + 0.015 * (random() - 0.5), sz + 0.016 * (random() - 0.5)],
        0.008 + random() * 0.005,
        0.008,
        tone(),
      );
    }
  }
  box(pegs, [hayStore.x, floor + 0.075, hayStore.z], [hayStore.w, 0.15, hayStore.d]);
  for (const pz of [22.62, 23.53, 24.46]) hay(hayStore.x + 0.08, floor + 0.55, pz, 1.17);
  hay(hayStore.x + 0.17, floor + 1.44, 23.2, 1.12);
  hay(hayStore.x + 0.06, floor + 1.35, 24.09, 1.06);
  box(timber, [workbench.x, floor + 0.83, workbench.z], [1.68, 0.125, 0.79], tone());
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      box(pegs, [workbench.x + sx * 0.65, floor + 0.4, workbench.z + sz * 0.27], [0.12, 0.8, 0.125]);
  for (let i = 0; i < 5; i++)
    box(
      planks,
      [workbench.x + (i - 2) * 0.18, floor + 0.91 + i * 0.013, workbench.z + 0.09],
      [0.13, 0.061, 0.56],
      tone(),
    );
  beam(
    iron,
    [workbench.x - 0.61, floor + 0.91, workbench.z - 0.12],
    [workbench.x - 0.41, floor + 0.95, workbench.z + 0.14],
    0.053,
    0.026,
  );
  const glow = new T.MeshStandardMaterial({ color: 0xe9a657, emissive: 0xffae57, emissiveIntensity: 1.04 });
  for (const y of [2.26, 1.96]) box(iron, [x + 2.62, floor + y, z - 1.92], [0.237, 0.054, 0.237]);
  box(glow, [x + 2.62, floor + 2.105, z - 1.92], [0.162, 0.237, 0.162]);
  for (const dx of [-0.092, 0.092])
    for (const dz of [-0.092, 0.092])
      box(iron, [x + 2.62 + dx, floor + 2.105, z - 1.92 + dz], [0.022, 0.32, 0.022]);
  beam(iron, [x + 2.62, floor + 2.26, z - 1.92], [x + 2.62, floor + 2.72, z - 1.92], 0.027);

  for (const run of penRails) {
    const alongX = run.w > run.d,
      length = alongX ? run.w : run.d;
    const bays = Math.ceil(length / 1.94);
    for (let i = 0; i <= bays; i++) {
      const offset = length * (i / bays - 0.5);
      const aX = run.x + (alongX ? offset : 0),
        aZ = run.z + (alongX ? 0 : offset),
        aY = heightAt(aX, aZ);
      box(pegs, [aX, aY + 0.54, aZ], [0.17, 1.27, 0.17], tone());
      add(
        new T.ConeGeometry(0.123, 0.14, 4).rotateY(Math.PI * 0.25).translate(aX, aY + 1.209, aZ),
        timber,
        tone(),
      );
      if (i === bays) continue;
      const bX = aX + (alongX ? length / bays : 0),
        bZ = aZ + (alongX ? 0 : length / bays),
        bY = heightAt(bX, bZ);
      for (const row of [0.32, 0.66, 0.99]) {
        beam(timber, [aX, aY + row, aZ], [bX, bY + row + 0.04 * (random() - 0.5), bZ], 0.109, 0.089, tone());
        box(iron, [aX, aY + row + 0.006, aZ], [0.055, 0.052, 0.059], tone());
      }
    }
  }
  trough(penTrough.x, heightAt(penTrough.x, penTrough.z), penTrough.z, penTrough.w, true);
  for (let i = 0; i < 8; i++) {
    const px = pen.east + 0.29 + random() * 0.19,
      pz = pen.north + i * 1.35;
    add(
      new T.DodecahedronGeometry(1, 0)
        .scale(0.34 + random() * 0.22, 0.15 + random() * 0.13, 0.43 + random() * 0.34)
        .rotateY(random() * 2.2)
        .translate(px, heightAt(px, pz) + 0.065, pz),
      granite,
      tone(),
    );
  }
  build();
  return group;
}
