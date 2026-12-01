import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { heightAt, riverCenter, riverWidth, waterHeight } from '../land';

export type RiverQuality = 'low' | 'medium' | 'ultra';
export interface Obstacle { x: number; z: number; radius: number }

function ribbon(obstacles: Obstacle[]) {
  const pos: number[] = [], coords: number[] = [], hydro: number[] = [], indices: number[] = [];
  const columns = 42;
  let row = 0;
  for (let z = -170; z < 157; z += Math.abs(z + 32) < 9 ? 0.32 : 0.95, row++) {
    const center = riverCenter(z), width = riverWidth(z);
    const candidates = obstacles.filter(rock => z > rock.z - rock.radius * 1.8 && z < rock.z + rock.radius * 6);
    for (let col = 0; col <= columns; col++) {
      const across = (col / columns * 2 - 1) * (width + 0.8);
      const rapid = Math.exp(-Math.pow((z + 32) / 2.45, 2));
      // Flow wrinkles around ribs of rock before plunging into the lower pool.
      const offset = (Math.sin(across*1.35+.3)*.52+Math.sin(across*2.7)*.21)*rapid;
      const x = center + across, y = waterHeight(z+offset) + 0.035;
      const runnel = Math.max(0, Math.sin(across*2.05 + Math.sin(z*.7)*.44));
      const depth = y - heightAt(x, z);
      let wake = 0;
      for (const rock of candidates) {
        const downstream = (z - rock.z) / rock.radius;
        const lateral = Math.abs(x - rock.x) / rock.radius;
        const edge = Math.abs(lateral - (0.72 + Math.max(0, downstream) * 0.18));
        const trail = Math.exp(-edge * edge * 3.2 - Math.max(0, downstream) * 0.46);
        wake = Math.max(wake, trail * Math.min(1, downstream + 1.8));
      }
      pos.push(x, y, z);
      coords.push(across, z);
      hydro.push(depth, wake, rapid * (.21 + runnel * .79), width - Math.abs(across));
      if (row && col) {
        const d = row * (columns + 1) + col, c = d - 1, b = d - columns - 1, a = b - 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  const geom = new T.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geom.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
  geom.setAttribute('hydro', new T.Float32BufferAttribute(hydro, 4));
  geom.computeVertexNormals();
  return geom;
}

export function makeWater(obstacles: Obstacle[]) {
  const normalMap = new T.TextureLoader().load('/assets/river/ripples.png');
  normalMap.wrapS = normalMap.wrapT = T.RepeatWrapping;
  normalMap.anisotropy = 4;
  const uniforms = T.UniformsUtils.merge([T.UniformsLib.fog, T.UniformsLib.lights, {
    uTime: { value: 0 }, uQuality: { value: 1 }, uRipples: { value: null },
    uReflection: { value: null }, uMirror: { value: new T.Matrix4() },
    uSun: { value: new T.Vector3(-0.5, 0.7, -0.3).normalize() }, uSunColor: { value: new T.Color(0xffedc4) },
  }]);
  uniforms.uRipples.value = normalMap;
  const material = new T.ShaderMaterial({
    uniforms, fog: true, lights: true, transparent: true, depthWrite: false,
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      attribute vec4 hydro;
      varying vec4 vHydro;
      varying vec2 vStream;
      varying vec3 vWorld;
      varying vec3 vNormal;
      uniform float uTime;
      void main(){
        vHydro = hydro;
        vStream = uv;
        vec4 worldPosition = modelMatrix * vec4(position,1.);
        worldPosition.y += .011 * sin(uv.y * 1.5 - uTime * 2.0 + uv.x) * smoothstep(.08,.45,hydro.x);
        vWorld = worldPosition.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec3 transformedNormal = normalMatrix * normal;
        vec4 mvPosition = viewMatrix * worldPosition;
        gl_Position = projectionMatrix * mvPosition;
        #include <shadowmap_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform float uTime, uQuality;
      uniform sampler2D uRipples, uReflection;
      uniform mat4 uMirror;
      uniform vec3 uSun, uSunColor;
      varying vec4 vHydro;
      varying vec2 vStream;
      varying vec3 vWorld, vNormal;
      void main(){
        float depth = max(0.,vHydro.x);
        float rapid = vHydro.z;
        float reach = .5+.5*sin(vStream.y*.094+1.1*sin(vStream.y*.038));
        float current = mix(.13,.5,reach) + rapid*.71 + vHydro.y*.32;
        float speed = .3 + reach*.26 + rapid * 1.3;
        vec2 st = vStream * vec2(.155,.19);
        vec4 a = texture2D(uRipples, st + vec2(.025,-.12)*uTime*speed);
        vec4 b = texture2D(uRipples, vec2(st.y*.74,-st.x*.83) + vec2(-.085,.025)*uTime*speed);
        vec2 slopes = (a.rg - .5) * .81 + vec2(b.g,-b.r) * .59 - vec2(.295,-.295);
        if(uQuality > .5){
          vec4 c = texture2D(uRipples, st*2.35 + vec2(.021,-.245)*uTime*speed);
          slopes += (c.rg - .5) * .31;
        }
        vec3 N = normalize(vNormal + vec3(slopes.x,0.,slopes.y) * (.24 + current*.86));
        vec3 V = normalize(cameraPosition - vWorld);
        float grazing = 1. - max(0.,dot(N,V));
        float fresnel = .0204 + .9796 * pow(grazing,5.);
        float shade = getShadowMask();
        float ripple = a.b*.54 + b.b*.46;
        float bank = clamp(vHydro.w * .22,0.,1.);
        vec3 reflectDir = reflect(-V,N);
        vec3 reflection = mix(vec3(.028,.046,.026),vec3(.28,.34,.34),
                              smoothstep(-.14,.55,reflectDir.y-.23*(1.-bank)));
        if(uQuality > 1.5){
          vec4 projected = uMirror * vec4(vWorld,1.);
          vec2 uvRef = clamp(projected.xy/projected.w + slopes * .018,vec2(.002),vec2(.998));
          reflection = texture2D(uReflection,uvRef).rgb;
        }
        float opticalDepth = 1.-exp(-depth*.94 / max(.46,abs(dot(V,N))));
        vec3 mineral = mix(vec3(.10,.125,.067), vec3(.027,.073,.052), opticalDepth);
        mineral *= (.83+.22*ripple) * mix(.56,1.,shade);
        float spec = pow(max(0.,dot(N,normalize(V+uSun))),230.);
        float crest = smoothstep(.54,.78,ripple);
        float shore = (1.-smoothstep(.0,.19,abs(vHydro.w))) * .15;
        float agitation = clamp(rapid*.75 + vHydro.y*.63 + shore,0.,1.);
        vec4 lace = texture2D(uRipples,vec2(vStream.x*.72, vStream.y*.15-uTime*.33));
        float filaments = smoothstep(.49,.74,lace.b*.72 + b.a*.28);
        float froth = smoothstep(.46,.79,a.a*.53+b.b*.47) * agitation * agitation;
        froth += rapid*filaments*.53;
        vec3 water = mix(mineral, reflection, clamp(.075 + .90*fresnel,0.,.95));
        water += uSunColor * shade * spec * 1.58;
        water += vec3(.008,.010,.008)*crest*bank*current;
        water = mix(water, vec3(.54,.62,.56)*mix(.65,1.,shade), min(.78,froth));
        float alpha = min(.97,.07+opticalDepth*.82+fresnel*.49+froth*.39+spec*.18);
        alpha *= smoothstep(-.14,.07,vHydro.x);
        gl_FragColor=vec4(water,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new T.Mesh(ribbon(obstacles), material);
  mesh.name = 'River surface';
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  const reflector = new Reflector(new T.PlaneGeometry(1, 1), { textureWidth: 512, textureHeight: 384, multisample: 0, clipBias: 0.006 });
  reflector.rotation.x = -Math.PI / 2;
  const mirrorMaterial = reflector.material as T.ShaderMaterial;
  const toLocal = new T.Matrix4();
  uniforms.uReflection.value = reflector.getRenderTarget().texture;
  let frame = 0;
  mesh.onBeforeRender = (renderer, scene, camera, geometry, activeMaterial, group) => {
    if (uniforms.uQuality.value < 2 || frame++ % 3 !== 0) return;
    reflector.position.y = waterHeight(T.MathUtils.clamp(camera.position.z - 10,-165,150));
    reflector.updateMatrixWorld();
    mesh.visible = false;
    try {
      reflector.onBeforeRender(renderer, scene, camera, geometry, activeMaterial, group);
    } finally { mesh.visible = true; }
    toLocal.copy(reflector.matrixWorld).invert();
    uniforms.uMirror.value.copy(mirrorMaterial.uniforms.textureMatrix.value).multiply(toLocal);
  };
  return {
    mesh,
    update(time: number) { uniforms.uTime.value = time; },
    setQuality(q: RiverQuality) { uniforms.uQuality.value = q === 'ultra' ? 2 : q === 'medium' ? 1 : 0; frame = 0; },
    setSun(direction: T.Vector3, color: T.Color) { uniforms.uSun.value.copy(direction).normalize(); uniforms.uSunColor.value.copy(color); },
    dispose() { reflector.geometry.dispose(); reflector.dispose(); normalMap.dispose(); },
  };
}
