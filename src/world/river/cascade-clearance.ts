import * as T from 'three';

export const cascadeBounds = { x: -11, z: -39, width: 26, length: 16 } as const;
const pixelsPerMetre = 16;
const minHeight = -4;
const heightRange = 10;

// Render the upper surface of the same installed rocks into a small top-down height texture.
export function bakeCascadeClearance(solids: readonly T.Mesh[]) {
  const { x, z, width, length } = cascadeBounds;
  const cols = width * pixelsPerMetre,
    rows = length * pixelsPerMetre;
  const heights = new Float32Array(cols * rows).fill(minHeight);
  const instance = new T.Matrix4(),
    matrix = new T.Matrix4();
  const bounds = new T.Box3(),
    vertex = new T.Vector3();

  for (const mesh of solids) {
    mesh.updateWorldMatrix(true, false);
    const geometry = mesh.geometry;
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const points = new Float64Array(position.count * 3);
    const count = mesh instanceof T.InstancedMesh ? mesh.count : 1;

    for (let i = 0; i < count; i++) {
      matrix.copy(mesh.matrixWorld);
      if (mesh instanceof T.InstancedMesh) {
        mesh.getMatrixAt(i, instance);
        matrix.multiply(instance);
      }
      bounds.copy(geometry.boundingBox!).applyMatrix4(matrix);
      if (bounds.max.x < x || bounds.min.x > x + width || bounds.max.z < z || bounds.min.z > z + length)
        continue;

      for (let j = 0; j < position.count; j++) {
        vertex.fromBufferAttribute(position, j).applyMatrix4(matrix);
        points[j * 3] = (vertex.x - x) * pixelsPerMetre - 0.5;
        points[j * 3 + 1] = (vertex.z - z) * pixelsPerMetre - 0.5;
        points[j * 3 + 2] = vertex.y;
      }
      const offset = (j: number) => 3 * (index ? index.getX(j) : j);
      for (let j = 0; j < (index?.count ?? position.count); j += 3) {
        const a = offset(j),
          b = offset(j + 1),
          c = offset(j + 2);
        const ax = points[a],
          az = points[a + 1];
        const bx = points[b],
          bz = points[b + 1];
        const cx = points[c],
          cz = points[c + 1];
        const determinant = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
        if (Math.abs(determinant) < 1e-8) continue;
        const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
        const right = Math.min(cols - 1, Math.floor(Math.max(ax, bx, cx)));
        const first = Math.max(0, Math.ceil(Math.min(az, bz, cz)));
        const last = Math.min(rows - 1, Math.floor(Math.max(az, bz, cz)));
        for (let row = first; row <= last; row++) {
          for (let col = left; col <= right; col++) {
            const u = ((col - ax) * (cz - az) - (row - az) * (cx - ax)) / determinant;
            const v = ((bx - ax) * (row - az) - (bz - az) * (col - ax)) / determinant;
            if (u < -1e-7 || v < -1e-7 || u + v > 1 + 1e-7) continue;
            const height = points[a + 2] * (1 - u - v) + points[b + 2] * u + points[c + 2] * v;
            const pixel = row * cols + col;
            heights[pixel] = Math.max(heights[pixel], height);
          }
        }
      }
    }
  }

  const data = new Uint8Array(heights.length * 2);
  for (let row = 0; row < rows; row++) {
    const worldZ = z + (row + 0.5) / pixelsPerMetre;
    // At the drop the curtain can sit in front of a rock face in the same flow lane.
    // Leave a short lee behind the exposed rock so the jet rejoins below it.
    const lee = worldZ > -34.9 && worldZ < -28.35 ? 6 : 1;
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      let top = heights[i];
      for (let step = 0; step <= Math.min(row, lee); step++) {
        const upstream = i - step * cols;
        const center = heights[upstream];
        const left = col > 0 ? heights[upstream - 1] - 0.06 : minHeight;
        const right = col < cols - 1 ? heights[upstream + 1] - 0.06 : minHeight;
        top = Math.max(top, Math.max(center, left, right) - step * 0.026);
      }
      const packed = Math.round(65535 * T.MathUtils.clamp((top - minHeight) / heightRange, 0, 1));
      data[i * 2] = packed >> 8;
      data[i * 2 + 1] = packed & 255;
    }
  }
  const texture = new T.DataTexture(data, cols, rows, T.RGFormat);
  texture.name = 'Millrace rock top elevation';
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const cascadeClearanceGLSL = /* glsl */ `
  uniform sampler2D uRockTop;
  float rockClearance(vec3 point) {
    vec2 sampleUV = (point.xz - vec2(${cascadeBounds.x}., ${cascadeBounds.z}.)) /
                    vec2(${cascadeBounds.width}., ${cascadeBounds.length}.);
    if (any(lessThan(sampleUV, vec2(0.))) || any(greaterThan(sampleUV, vec2(1.)))) return 1.;
    vec2 encoded = texture2D(uRockTop, sampleUV).rg;
    float top = ${minHeight}. + ${heightRange}. * dot(encoded, vec2(256., 1.)) / 257.;
    return smoothstep(.018, .13, point.y - top);
  }
`;
