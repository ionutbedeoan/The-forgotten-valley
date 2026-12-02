import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightAt } from './land';
import { beds, type Bed } from './field-sites';
import type { FarmProgress } from './farm-economy';
import { districtOpen } from './campaign';
import { workshop } from './mesh-workshop';
import { scanned } from './building-material';

const rowCount = 10;

function soil(bed: Bed, surface: T.Material) {
  const ground = new T.PlaneGeometry(bed.width, bed.depth, 92, 48).rotateX(-Math.PI / 2);
  const positions = ground.attributes.position;
  const uv = ground.attributes.uv;
  const colors = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getZ(i);
    const feather = Math.min(1, (bed.width / 2 - Math.abs(x)) / 0.28, (bed.depth / 2 - Math.abs(z)) / 0.32);
    const ridged =
      0.5 +
      0.5 * Math.cos((x / bed.width + 0.5) * Math.PI * 2 * rowCount + Math.PI + Math.sin(z * 1.6) * 0.17);
    positions.setY(i, heightAt(x + bed.x, z + bed.z) - 0.011 + feather * (0.035 + 0.082 * ridged));
    uv.setXY(i, x * 0.66, z * 0.66);
    const variation =
      0.64 + 0.23 * ridged + 0.065 * Math.sin(x * 5.7 + z * 2.7) + 0.035 * Math.sin(x * 26 - z * 14);
    colors.set([variation, variation * 0.88, variation * 0.75], i * 3);
  }
  ground.setAttribute('color', new T.BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  const mesh = new T.Mesh(ground, surface);
  mesh.position.set(bed.x, 0, bed.z);
  mesh.receiveShadow = true;
  return mesh;
}

function stalk() {
  const stalk = new T.CylinderGeometry(0.01, 0.019, 0.55, 4, 1, true).translate(0, 0.275, 0).toNonIndexed();
  const ears = [];
  for (let i = 0; i < 4; i++) {
    for (let side = -1; side <= 1; side += 2) {
      ears.push(
        new T.IcosahedronGeometry(0.034, 0)
          .scale(0.63, 1.26, 0.62)
          .rotateZ(-side * 0.48)
          .translate(side * 0.023, 0.52 + i * 0.035, 0)
          .rotateY(i * 1.26),
      );
    }
  }
  const blades = new T.BufferGeometry();
  blades.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0.15, 0, 0.082, 0.22, -0.015, 0.18, 0.26, 0.044, 0, 0.15, 0, 0.18, 0.26, 0.044, 0.079, 0.236,
        0.027, 0, 0.28, 0, -0.09, 0.358, -0.042, -0.166, 0.42, -0.104, 0, 0.28, 0, -0.166, 0.42, -0.104,
        -0.074, 0.38, -0.068,
      ],
      3,
    ),
  );
  blades.computeVertexNormals();
  // All components use a continuous variation along the height of the plant.
  const parts = [stalk, ...ears, blades];
  for (const part of parts) part.deleteAttribute('uv');
  const plant = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  return plant;
}

export function createFarmFields() {
  const group = new T.Group();
  group.name = 'Meadow wheat beds';
  const loader = new T.TextureLoader();
  const map = loader.load('/assets/land/moor-color.webp');
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  const dirt = new T.MeshStandardMaterial({ color: 0xb79877, map, vertexColors: true, roughness: 0.96 });
  const plant = stalk();
  const time = { value: 0 };
  const climate = { value: new T.Vector2() };
  const dummy = new T.Object3D();
  const growth = beds.map((bed) => {
    const ground = soil(bed, dirt);
    group.add(ground);
    const age = { value: 0 };
    const material = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.95 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uGrowth = age;
      shader.uniforms.uWheatWind = time;
      shader.uniforms.uFieldClimate = climate;
      shader.vertexShader =
        'uniform float uGrowth; uniform float uWheatWind; varying float vStalk;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        vStalk = position.y;
        transformed.y *= mix(.17,1.,uGrowth);
        float sway = sin(uWheatWind*1.8 + instanceMatrix[3].x*.58 + instanceMatrix[3].z*.71);
        transformed.x += transformed.y*transformed.y*.11*sway;
        transformed.z -= transformed.y*.045*sway;`,
        );
      shader.fragmentShader =
        'uniform float uGrowth; uniform vec2 uFieldClimate; varying float vStalk;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float seed = smoothstep(.44,.62,vStalk);
        vec3 shoot = mix(vec3(.23,.41,.091),vec3(.61,.45,.16),smoothstep(.48,1.,uGrowth));
        vec3 kernel = mix(vec3(.4,.52,.15),vec3(.91,.67,.26),smoothstep(.58,.98,uGrowth));
        diffuseColor.rgb *= mix(mix(shoot,kernel,seed),vec3(.62,.67,.67),uFieldClimate.y*seed*.48);`,
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        outgoingLight += diffuseColor.rgb * vec3(.29,.28,.23)*(1.-uFieldClimate.x*.94);
        #include <opaque_fragment>`,
      );
    };
    const plants = new T.InstancedMesh(plant, material, rowCount * 52);
    for (let i = 0; i < plants.count; i++) {
      const row = Math.floor(i / 52),
        n = i % 52;
      const jitter = Math.sin(i * 28.43 + bed.x);
      const x = bed.x + ((row + 0.5) / rowCount - 0.5) * bed.width + jitter * 0.17;
      const z = bed.z + ((n + 0.5) / 52 - 0.5) * (bed.depth - 0.48) + Math.cos(i * 23.139) * 0.07;
      dummy.position.set(x, heightAt(x, z) + 0.087, z);
      dummy.rotation.set(jitter * 0.18, i * 2.3999, jitter * 0.28);
      dummy.scale.setScalar(0.93 + (jitter + 1) * 0.26);
      dummy.updateMatrix();
      plants.setMatrixAt(i, dummy.matrix);
      plants.setColorAt(i, new T.Color().setScalar(0.69 + (Math.sin(i * 3.721) + 1) * 0.2));
    }
    plants.receiveShadow = true;
    plants.visible = false;
    group.add(plants);
    return { plants, age, ground, district: bed.district };
  });
  const stones = new T.Group();
  const x = 25.75,
    z = 8.6;
  const rubble = scanned('rubble', 0x9a9383, 0.44);
  const borderStone = scanned('rubble', 0xc2b59b, 0.55);
  borderStone.vertexColors = true;
  const borders = workshop(group);
  for (const bed of beds) {
    for (let i = 0; i < 23; i++) {
      const x = bed.x - bed.width / 2 - 0.06 + Math.sin(i * 2.7) * 0.09;
      const z = bed.z + ((i + 0.5) / 23 - 0.5) * (bed.depth - 0.38);
      borders.add(
        new T.DodecahedronGeometry(1, 0)
          .scale(0.15 + (i % 3) * 0.035, 0.1 + (i % 4) * 0.021, 0.17 + (i % 2) * 0.043)
          .rotateY(i * 2.4)
          .translate(x, heightAt(x, z) + 0.066, z),
        borderStone,
        0.78 + (i % 7) * 0.041,
      );
    }
  }
  borders.build();
  const pile = workshop(stones);
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.3999,
      r = (i % 7) * 0.1,
      dx = Math.sin(angle) * r,
      dz = Math.cos(angle) * r;
    pile.add(
      new T.DodecahedronGeometry(1, 0)
        .scale(0.18 + (i % 3) * 0.045, 0.13 + (i % 4) * 0.019, 0.17 + (i % 2) * 0.085)
        .rotateY(angle)
        .translate(x + dx, heightAt(x + dx, z + dz) + 0.06 + (1 - r) * 0.15, z + dz),
      rubble,
      0.78 + (i % 4) * 0.06,
    );
  }
  pile.build();
  group.add(stones);
  return {
    group,
    setClimate(night: number, snow: number) {
      climate.value.set(night, snow);
    },
    update(farm: FarmProgress, t: number) {
      time.value = t;
      growth.forEach(({ plants, age, ground, district }, i) => {
        const crop = farm.crops[i];
        ground.visible = district === undefined || districtOpen(farm, district);
        plants.visible = crop !== null;
        const start = farm.planted[i];
        if (crop !== null && start != null)
          age.value = T.MathUtils.clamp((farm.time - start) / Math.max(0.01, crop - start), 0, 1);
      });
      stones.visible = !farm.recoveredStone;
    },
  };
}
