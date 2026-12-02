import * as T from 'three';

const loader = new T.TextureLoader();

export function scanned(name: string, color: number, relief: number) {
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
