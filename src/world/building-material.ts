import * as T from 'three';

const loader = new T.TextureLoader();

export function scanned(name: string, color: number, relief: number) {
  const surface = new T.MeshStandardMaterial({ color, roughness: 0.88 });
  surface.userData.scan = name;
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

export function snowOnRoofs(scene: T.Object3D) {
  const snow = { value: 0 };
  const roofs = new Set<T.Material>();
  scene.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material])
      if (material.userData.scan === 'slate') roofs.add(material);
  });
  for (const material of roofs) {
    const compose = material.onBeforeCompile,
      key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      compose.call(material, shader, renderer);
      shader.uniforms.uRoofSnow = snow;
      shader.vertexShader =
        'varying vec3 vSnowRoof; varying float vRoofSlope;\n' +
        shader.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            `
          #include <beginnormal_vertex>
          vRoofSlope=normalize(mat3(modelMatrix)*objectNormal).y;`,
          )
          .replace(
            '#include <begin_vertex>',
            `
          #include <begin_vertex>
          vSnowRoof=(modelMatrix*vec4(transformed,1.)).xyz;`,
          );
      shader.fragmentShader =
        'uniform float uRoofSnow; varying vec3 vSnowRoof; varying float vRoofSlope;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          float drift=sin(vSnowRoof.x*1.17+sin(vSnowRoof.z*.49)*1.3)*sin(vSnowRoof.z*1.28+vSnowRoof.y*.18);
          float cap=smoothstep(.35,.76,vRoofSlope)*smoothstep(-.62,.35,drift)*uRoofSnow;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.75,.80),cap);`,
        );
    };
    material.customProgramCacheKey = () => key + ' roof snow';
  }
  return snow;
}
