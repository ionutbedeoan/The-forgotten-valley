import { ClampToEdgeWrapping, DataTexture, LinearFilter, RGBAFormat, UnsignedByteType } from 'three';

export interface Footprint {
  x: number;
  z: number;
  radius: number;
  height?: number;
}

export const occlusionSpan = 320;
export const occlusionNorthOffset = 40;
const size = 512;

export function bakeGroundOcclusion(trees: readonly Footprint[], rocks: readonly Footprint[]) {
  const pixels = new Uint8Array(size * size * 4).fill(255);
  function stamp({x,z,radius}: Footprint, canopy: boolean) {
    if (!(radius > 0) || !Number.isFinite(x+z+radius)) return;
    const r = Math.min(20, Math.max(.45, radius)) * (canopy ? 1.16 : 1.28) * size / occlusionSpan;
    const cx = (x / occlusionSpan + .5) * size, cz = ((z + occlusionNorthOffset) / occlusionSpan + .5) * size;
    const aspect = .88 + .10 * Math.sin(x*.72 + z*1.13);
    const minX = Math.max(1,Math.floor(cx-r)), maxX = Math.min(size-2,Math.ceil(cx+r));
    const minZ = Math.max(1,Math.floor(cz-r)), maxZ = Math.min(size-2,Math.ceil(cz+r));
    for (let j=minZ; j<=maxZ; j++) for (let i=minX; i<=maxX; i++) {
      const d = Math.hypot((i+.5-cx)/r,(j+.5-cz)/(r*aspect));
      if (d>=1) continue;
      const shade = (1-d*d)**2;
      const core = Math.exp(-d*d*(canopy ? 22 : 4.5));
      const strength = canopy ? shade*.26 + core*.30 : shade*.25 + core*.45;
      const p = (j*size+i)*4;
      pixels[p] = Math.max(92,Math.round(pixels[p]*(1-strength)));
      pixels[p+1] = Math.min(pixels[p+1], Math.round(255*(1-core)));
      if (canopy) pixels[p+2] = Math.max(28,Math.round(pixels[p+2]*(1-.7*shade)));
    }
  }
  for (const tree of trees) stamp(tree,true);
  for (const rock of rocks) stamp(rock,false);
  const texture = new DataTexture(pixels,size,size,RGBAFormat,UnsignedByteType);
  texture.name = 'Canopy, root collar and boulder ground occlusion';
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
