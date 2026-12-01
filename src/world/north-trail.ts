import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightAt, riverCenter, riverWidth, waterHeight } from './land';
import { overlook, tarn } from './valley-layout';

export function createNorthTrail() {
  const group = new T.Group();
  group.name = 'Glasswater landing and surveyor’s rest';
  const loader = new T.TextureLoader();
  function material(path: string, color: number) {
    const map = loader.load(path);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshStandardMaterial({ map, color, roughness: 0.96 });
  }
  const wood = material('/assets/farm/oak-diff.webp', 0xbb9d75);
  const stone = material('/assets/land/limestone-color.webp', 0xa39e86);
  const pieces = new Map<T.Material, T.BufferGeometry[]>([
    [wood, []],
    [stone, []],
  ]);
  const footing = new T.CylinderGeometry(0.54, 0.65, 1, 7);
  let seed = 1641;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  function add(shape: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, yaw = 0) {
    shape.rotateY(yaw);
    shape.translate(x, y, z);
    const geometry = shape.toNonIndexed();
    shape.dispose();
    pieces.get(mat)!.push(geometry);
  }
  function plank(x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0) {
    add(new T.BoxGeometry(sx, sy, sz), wood, x, y, z, yaw);
  }
  function block(x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    add(footing.clone().scale(sx, sy, sz), stone, x, y, z, random() * Math.PI);
  }
  // The old landing crosses the actual shoreline onto four timber piles.
  const bank = riverCenter(tarn.z) + riverWidth(tarn.z);
  const deck = waterHeight(tarn.z) + 0.53;
  for (let i = 0; i < 13; i++) {
    const x = bank + 1.18 - i * 0.29;
    plank(x, deck + random() * 0.023, tarn.z + (random() - 0.5) * 0.11, 0.267, 0.082, 1.75 + random() * 0.16);
  }
  for (const z of [tarn.z - 0.65, tarn.z + 0.65]) {
    plank(bank - 0.55, deck - 0.11, z, 3.78, 0.18, 0.18);
    for (const x of [bank - 2.26, bank + 0.59]) {
      const ground = heightAt(x, z) - 0.14;
      const top = deck + 0.24;
      plank(x, (top + ground) / 2, z, 0.2, Math.max(0.23, top - ground), 0.2);
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = bank + 1.45 + i * 0.42;
    const z = tarn.z + (random() - 0.5) * 0.32;
    block(x, heightAt(x, z) + 0.02, z, 0.61, 0.1, 0.86);
  }
  // A low rubble seat and stacked fieldstones mark the viewpoint.
  const { x, z } = overlook;
  const ground = heightAt(x, z);
  for (const dz of [-0.74, 0.74]) {
    const y = heightAt(x, z + dz);
    block(x, (ground + y) / 2 + 0.17, z + dz, 0.55, Math.max(0.3, ground + 0.38 - y), 0.47);
  }
  plank(x, ground + 0.43, z, 0.63, 0.09, 2.02, 0.045);
  for (const dz of [-0.75, 0.74]) {
    plank(x + 0.23, ground + 0.72, z + dz, 0.1, 0.73, 0.11);
  }
  plank(x + 0.24, ground + 0.9, z, 0.092, 0.21, 1.93, 0.045);
  const cairn = { x: x - 2.1, z: z - 1.3 };
  let level = heightAt(cairn.x, cairn.z) - 0.12;
  for (let i = 0; i < 6; i++) {
    const height = 0.27 - 0.025 * i;
    const width = 1.32 - 0.17 * i;
    block(cairn.x + (random() - 0.5) * 0.12, level + height / 2, cairn.z, width, height, width * 0.85);
    level += height * 0.81;
  }
  footing.dispose();
  for (const [mat, geometries] of pieces) {
    const merged = mergeGeometries(geometries);
    if (merged) {
      const mesh = new T.Mesh(merged, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    geometries.forEach((g) => g.dispose());
  }
  return group;
}
