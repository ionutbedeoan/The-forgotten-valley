import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightAt } from './land';
import type { GroundPoint } from './barn-site';

// Two surviving runs of a split chestnut boundary mark the old hay meadow.
// Each rail follows its own bowed centre line; tapered ends overlap at a stake.
export function createHurdles() {
  const wood: T.BufferGeometry[] = [];
  const withies: T.BufferGeometry[] = [];
  const rails: [GroundPoint, GroundPoint][] = [];
  const up = new T.Vector3(0, 1, 0);
  let state = 1942;
  const random = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
  function pole(
    parts: T.BufferGeometry[],
    a: T.Vector3,
    b: T.Vector3,
    bottom: number,
    top: number,
    sides: number,
  ) {
    const d = b.clone().sub(a);
    const g = new T.CylinderGeometry(top, bottom, d.length(), sides);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(g);
  }
  for (const [x0, z0, bays, bearing] of [
    [27, 1, 4, 1.27],
    [27, 14, 4, 1.36],
    [27.9, 24.7, 2, 1.58],
  ]) {
    let prev: T.Vector3 | undefined;
    for (let i = 0; i <= bays; i++) {
      const x = x0 + i * 2.35 * Math.cos(bearing) + random() * 0.23;
      const z = z0 + i * 2.35 * Math.sin(bearing) + random() * 0.28;
      const foot = new T.Vector3(x, heightAt(x, z) - 0.1, z);
      const head = foot
        .clone()
        .add(new T.Vector3(random() * 0.23 - 0.1, 1.32 + random() * 0.28, random() * 0.21));
      pole(wood, foot, head, 0.085, 0.062, 7);
      pole(wood, head, head.clone().add(new T.Vector3(0.025, 0.14, 0)), 0.064, 0.012, 6);
      if (prev) {
        rails.push([
          [prev.x, prev.z],
          [foot.x, foot.z],
        ]);
        const side = new T.Vector3(-Math.sin(bearing), 0, Math.cos(bearing));
        for (let row = 0; row < 3; row++) {
          if (row === 2 && random() > 0.84) continue;
          const a = prev.clone().addScaledVector(side, -0.068);
          const b = foot.clone().addScaledVector(side, -0.068);
          a.y += 0.36 + row * 0.36 + random() * 0.09;
          b.y += 0.37 + row * 0.34 + random() * 0.07;
          const mid = a
            .clone()
            .lerp(b, 0.55)
            .addScaledVector(side, random() * 0.09);
          mid.y -= random() * 0.07;
          pole(wood, a, mid, 0.061 - row * 0.004, 0.055, 6);
          pole(wood, mid, b, 0.055, 0.04, 6);
          for (let twist = 0; twist < 2; twist++) {
            const loop = new T.TorusGeometry(0.098, 0.012, 4, 9);
            loop.rotateX(1.0);
            loop.rotateY(bearing);
            loop.translate(b.x, b.y + twist * 0.039, b.z);
            withies.push(loop);
          }
        }
      }
      prev = foot;
    }
  }
  const map = new T.TextureLoader().load('/assets/river/bark.webp');
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const group = new T.Group();
  for (const [parts, material] of [
    [wood, new T.MeshStandardMaterial({ map, color: 0xb8a78d, roughness: 0.98 })],
    [withies, new T.MeshStandardMaterial({ color: 0x716548, roughness: 1 })],
  ] as const) {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    parts.forEach((p) => p.dispose());
  }
  return { group, rails };
}
