import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Point = readonly [number, number, number];
const up = new T.Vector3(0, 1, 0);

// Positions are in metres. Bake the trim and carpentry by material into a few draws.
export function workshop(parent: T.Group) {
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
