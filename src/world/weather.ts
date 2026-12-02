import * as T from 'three';
import { heightAt } from './land';
import { calendarAt } from './calendar';

export function lightAt(time: number) {
  const c = calendarAt(time);
  const elevation = Math.sin(((c.hour - 6) * Math.PI) / 12);
  const night = 1 - T.MathUtils.smoothstep(elevation, -0.33, 0.16);
  const twilight = (1 - T.MathUtils.smoothstep(Math.abs(elevation), 0.08, 0.46)) * (1 - night * 0.62);
  const wet = c.weather === 'Rain' ? 1 : c.weather === 'Mist' ? 0.65 : c.weather === 'Snow' ? 0.79 : 0;
  return { ...c, night, twilight, wet, elevation };
}

function particles(kind: 'rain' | 'snow') {
  const rain = kind === 'rain',
    count = rain ? 830 : 570,
    stride = rain ? 2 : 1;
  const origin = new Float32Array(count * stride * 3),
    seeds = new Float32Array(count * stride);
  let state = rain ? 847 : 8104;
  const sample = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < count; i++) {
    const x = sample(),
      y = sample(),
      z = sample();
    for (let j = 0; j < stride; j++) {
      origin.set([x, y, z], (i * stride + j) * 3);
      seeds[i * stride + j] = j;
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(origin, 3));
  geometry.setAttribute('tip', new T.BufferAttribute(seeds, 1));
  const uniforms = {
    time: { value: 0 },
    strength: { value: 0 },
    ground: { value: 0 },
    ceiling: { value: 24 },
    origin: { value: new T.Vector2() },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float tip;
      uniform float time,ground,ceiling;
      uniform vec2 origin;
      varying float vAlpha;
      void main(){
        float phase=position.x*37.+position.z*19.;
        float drift=sin(time*.88+phase)*1.25;
        float vertical=fract(position.y-time*${rain ? '.56' : '.074'}*(.78+position.z*.65));
        float height=mix(ground,ceiling,vertical);
        vec3 p=vec3(origin.x+(position.x-.5)*53.,height,origin.y+(position.z-.5)*51.);
        p.x+= ${rain ? '(1.-vertical)*4.0-tip*.13' : 'drift'};
        p.z+= ${rain ? '(1.-vertical)*1.4-tip*.06' : 'sin(time*.54+phase)*.91'};
        p.y-=tip*.58;
        vec4 mv=viewMatrix*vec4(p,1.);
        vAlpha=smoothstep(.9,5.,-mv.z)*(1.-smoothstep(15.,29.,-mv.z))*smoothstep(.0,.08,vertical);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(43./max(2.,-mv.z)*(.43+position.z),1.2,6.);
      }`,
    fragmentShader: `
      uniform float strength;
      varying float vAlpha;
      void main(){
        float alpha=vAlpha*strength*${rain ? '.37' : '.79'};
        ${rain ? '' : 'alpha *= 1.-smoothstep(.1,.51,length(gl_PointCoord-.5));'}
        if(alpha<.012)discard;
        gl_FragColor=vec4(${rain ? '.55,.65,.71' : '.87,.93,1.'},alpha);
      }`,
  });
  const mesh = rain ? new T.LineSegments(geometry, material) : new T.Points(geometry, material);
  mesh.name = rain ? 'Rain between the valley slopes' : 'Windborne snow';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 14;
  return { mesh, uniforms };
}

function stars() {
  const pos: number[] = [],
    weight: number[] = [];
  for (let i = 0; i < 530; i++) {
    const y = 0.035 + 0.958 * (0.5 + Math.sin(i * 74.61) * 0.5),
      a = i * 2.399963;
    const ring = Math.sqrt(1 - y * y);
    pos.push(780 * ring * Math.cos(a), 780 * y, 780 * ring * Math.sin(a));
    weight.push(0.42 + 0.68 * (0.5 + Math.sin(i * 35.1) * 0.5));
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('weight', new T.Float32BufferAttribute(weight, 1));
  const brightness = { value: 0 };
  const mesh = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { brightness },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute float weight;varying float vWeight;void main(){
      vWeight=weight;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=1.55*weight;}`,
      fragmentShader: `uniform float brightness;varying float vWeight;void main(){
      float blur=1.-smoothstep(.08,.51,length(gl_PointCoord-.5));
      gl_FragColor=vec4(.76,.83,1.,brightness*blur*vWeight);
    }`,
    }),
  );
  mesh.name = 'Stars over the alpine ridge';
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, brightness };
}

export function createWeather() {
  const group = new T.Group();
  const rain = particles('rain'),
    snow = particles('snow'),
    sky = stars();
  group.add(rain.mesh, snow.mesh, sky.mesh);
  return {
    group,
    update(
      place: T.Camera,
      time: number,
      wind: number,
      climate: boolean,
      indoors: boolean,
      reduced: boolean,
    ) {
      const state = lightAt(time);
      const ground = heightAt(place.position.x, place.position.z);
      for (const [item, enabled] of [
        [rain, state.weather === 'Rain'],
        [snow, state.weather === 'Snow'],
      ] as const) {
        item.mesh.visible = climate && !indoors && enabled;
        if (!item.mesh.visible) continue;
        item.uniforms.origin.value.set(place.position.x, place.position.z);
        item.uniforms.ground.value = ground + 0.22;
        item.uniforms.ceiling.value = Math.max(ground + 20, place.position.y + 2);
        item.uniforms.time.value = reduced ? 0 : wind;
        item.uniforms.strength.value = reduced ? 0.52 : 1;
      }
      sky.mesh.visible = climate && state.night > 0.56;
      sky.brightness.value = T.MathUtils.smoothstep(state.night, 0.53, 0.98) * (1 - state.wet * 0.9) * 0.81;
      return state;
    },
    dispose() {
      for (const object of [rain.mesh, snow.mesh, sky.mesh]) {
        object.geometry.dispose();
        object.material.dispose();
      }
    },
  };
}
