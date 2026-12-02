import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { heightAt, riverCenter, riverWidth, waterHeight } from '../land';
import { cascadeClearanceGLSL } from './cascade-clearance';

export type RiverQuality = 'low' | 'medium' | 'ultra';
export interface Obstacle { x: number; z: number; radius: number }

function spillOffset(across:number,z:number){
  const reach=Math.exp(-((z+32)**2)/20);
  const midstream=1-T.MathUtils.smoothstep(Math.abs(across)/riverWidth(z),.70,1);
  return reach*midstream*(.14*across+.63*Math.sin(across*.91+.5)+.22*Math.sin(across*2.7));
}

// Thin fast streams leave the rock lip before hitting the shallower water below.
function cascadeSheets(normalMap:T.Texture, rockTop:T.Texture) {
  const pos:number[]=[],uv:number[]=[],surface:number[]=[],indices:number[]=[];
  const jets=[[-.62,.26,-.46],[-.37,.46,.32],[-.23,.22,.07],[.01,.57,-.25],[.41,.22,.31],[.59,.41,-.14],[.76,.25,.48]];
  const rows=22,cols=4;
  for(const [across,span,ledge] of jets){
    const base=pos.length/3, inlet=-33.55+ledge, travel=3.45+(across+.5)*.43;
    const lip=waterHeight(inlet+spillOffset(across*riverWidth(inlet),inlet))+.046;
    const tail=waterHeight(inlet+travel)-.01;
    for(let i=0;i<=rows;i++){
      const t=i/rows, z=inlet+travel*t;
      for(let j=0;j<=cols;j++){
        const w=j/cols*2-1;
        const center=riverCenter(z)+across*riverWidth(z)+.1*Math.sin(t*5+across*3);
        const x=center+w*span*(.75+.48*t+.16*Math.sin(t*6+across));
        // Gravity stretches each sheet vertically while the sides develop ragged braids.
        const ballistic=lip+(tail-lip)*t*t;
        const water=waterHeight(z+spillOffset(x-riverCenter(z),z))+.035;
        // A jet follows the main spill through the rocks, then opens into spray near the pool.
        const loft=.07+.14*T.MathUtils.smoothstep(t,.5,1.);
        const y=Math.min(water+loft,T.MathUtils.lerp(water,ballistic,T.MathUtils.smoothstep(t,0,.24)))+.015;
        pos.push(x,y+.027*w*Math.sin(t*8.+across*7),z);
        uv.push(w,t);
        surface.push(water);
        if(i && j){
          const d=base+i*(cols+1)+j,c=d-1,b=d-cols-1,a=b-1;
          indices.push(a,c,b,b,c,d);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('spillHeight',new T.Float32BufferAttribute(surface,1));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  const material=new T.ShaderMaterial({
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uCurrent:{value:null},uRockTop:{value:null},uTime:{value:0},uTint:{value:new T.Color(0xffefd7)}}]),
    fog:true,transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`
      #include <fog_pars_vertex>
      attribute float spillHeight;
      varying vec2 vJet;varying vec3 vWorld;
      varying float vSpill;
      uniform float uTime;
      void main(){
        vJet=uv;vWorld=position;vSpill=spillHeight;
        float flicker=sin(uv.y*29.-uTime*7.+position.x*5.);
        vWorld.z+=flicker*.024*sin(uv.y*3.1416);
        vec4 mvPosition=modelViewMatrix*vec4(vWorld,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform sampler2D uCurrent;
      uniform float uTime;uniform vec3 uTint;
      varying vec2 vJet;varying vec3 vWorld;
      varying float vSpill;
      ${cascadeClearanceGLSL}
      void main(){
        float rockEdge=rockClearance(vec3(vWorld.x,min(vWorld.y,vSpill),vWorld.z));
        if(rockEdge<=0.) discard;
        float fall=clamp(vJet.y,0.,1.);
        vec2 st=vec2(vWorld.x*.82,vWorld.z*.18-uTime*.44);
        vec4 run=texture2D(uCurrent,st);
        float fine=texture2D(uCurrent,st*vec2(4.,2.)+vec2(fall*.21,-uTime*.27)).b;
        float filaments=smoothstep(.43,.75,run.b*.57+fine*.43);
        float taper=smoothstep(.0,.13,fall)*(1.-smoothstep(.88,1.,fall));
        float fray=1.-smoothstep(.51+run.a*.18,1.,abs(vJet.x));
        float air=fall*.11+filaments*.43+.12;
        float opacity=taper*fray*air*rockEdge;
        vec3 wet=mix(vec3(.145,.245,.21),vec3(.76,.84,.76),filaments*.78+fall*.15);
        gl_FragColor=vec4(wet*uTint,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  material.uniforms.uCurrent.value=normalMap;
  material.uniforms.uRockTop.value=rockTop;
  const mesh=new T.Mesh(geo,material);mesh.name='Millrace spill curtains';mesh.renderOrder=3;
  return mesh;
}

function ribbon(obstacles: Obstacle[]) {
  const pos: number[] = [], coords: number[] = [], hydro: number[] = [], indices: number[] = [];
  const columns = 42;
  let row = 0;
  for (let z = -232; z < 242; z += Math.abs(z + 32) < 9 ? 0.32 : z>151 ? 1.38 : 0.95, row++) {
    const center = riverCenter(z), width = riverWidth(z);
    const candidates = obstacles.filter(rock => z > rock.z - rock.radius * 1.8 && z < rock.z + rock.radius * 6);
    for (let col = 0; col <= columns; col++) {
      const across = (col / columns * 2 - 1) * (width + 0.8);
      const rapid = Math.exp(-Math.pow((z + 32) / 2.45, 2));
      // Flow wrinkles around ribs of rock before plunging into the lower pool.
      const offset = spillOffset(across,z);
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

export function makeWater(obstacles: Obstacle[], rockTop:T.Texture) {
  const normalMap = new T.TextureLoader().load('/assets/river/ripples.png');
  normalMap.wrapS = normalMap.wrapT = T.RepeatWrapping;
  normalMap.anisotropy = 4;
  const uniforms = T.UniformsUtils.merge([T.UniformsLib.fog, T.UniformsLib.lights, {
    uTime: { value: 0 }, uQuality: { value: 1 }, uRipples: { value: null }, uRockTop: { value: null },
    uReflection: { value: null }, uSky: { value: null }, uSkyYaw: { value: 0 }, uSkyGain: { value: 0 }, uMirror: { value: new T.Matrix4() },
    uSun: { value: new T.Vector3(-0.5, 0.7, -0.3).normalize() }, uSunColor: { value: new T.Color(0xffedc4) },
  }]);
  uniforms.uRipples.value = normalMap;
  uniforms.uRockTop.value = rockTop;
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
      uniform sampler2D uRipples, uReflection, uSky;
      uniform float uSkyYaw, uSkyGain;
      uniform mat4 uMirror;
      uniform vec3 uSun, uSunColor;
      varying vec4 vHydro;
      varying vec2 vStream;
      varying vec3 vWorld, vNormal;
      ${cascadeClearanceGLSL}
      void main(){
        float rockEdge=rockClearance(vWorld);
        if(rockEdge<=0.) discard;
        float depth = max(0.,vHydro.x);
        float rapid = vHydro.z;
        float reach = .5+.5*sin(vStream.y*.094+1.1*sin(vStream.y*.038));
        float tarn = 1.-smoothstep(4.,17.,abs(vStream.y+126.));
        float current = mix(.13,.5,reach) + rapid*.71 + vHydro.y*.32;
        float speed = (.3 + reach*.26 + rapid * 1.3) * mix(1.,.34,tarn);
        vec2 st = vStream * vec2(.155,.19);
        vec4 a = texture2D(uRipples, st + vec2(.025,-.12)*uTime*speed);
        vec4 b = texture2D(uRipples, vec2(st.y*.74,-st.x*.83) + vec2(-.085,.025)*uTime*speed);
        vec2 slopes = (a.rg - .5) * .81 + vec2(b.g,-b.r) * .59 - vec2(.295,-.295);
        if(uQuality > .5){
          vec4 c = texture2D(uRipples, st*2.35 + vec2(.021,-.245)*uTime*speed);
          slopes += (c.rg - .5) * .31;
        }
        slopes *= mix(1.,.52,tarn);
        vec3 N = normalize(vNormal + vec3(slopes.x,0.,slopes.y) * (.18 + current*.73));
        vec3 V = normalize(cameraPosition - vWorld);
        float grazing = 1. - max(0.,dot(N,V));
        float fresnel = .0204 + .9796 * pow(grazing,5.);
        float shade = getShadowMask();
        float ripple = a.b*.54 + b.b*.46;
        float bank = clamp(vHydro.w * .22,0.,1.);
        vec3 reflectDir = reflect(-V,N);
        vec3 reflection = mix(vec3(.028,.046,.026),vec3(.28,.34,.34),
                              smoothstep(-.14,.55,reflectDir.y-.23*(1.-bank)));
        if(uSkyGain > 0. && uQuality < 1.5) {
          float ca=cos(uSkyYaw),sa=sin(uSkyYaw);
          vec3 rd=vec3(ca*reflectDir.x-sa*reflectDir.z,reflectDir.y,sa*reflectDir.x+ca*reflectDir.z);
          vec2 pano=vec2(atan(rd.z,rd.x)*.15915494+.5,asin(clamp(rd.y,-1.,1.))*.31830989+.5);
          vec3 sky=texture2D(uSky,pano).rgb * uSkyGain;
          reflection=mix(reflection,clamp(sky,0.,1.4),.36*smoothstep(-.1,.42,rd.y));
        }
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
        float impactZ = -29.45 + .40*sin(vStream.x*1.8) + .27*sin(vStream.x*.95);
        float impact = exp(-pow((vStream.y-impactZ)/1.01,2.)) * smoothstep(.18,1.8,vHydro.w);
        float shore = (1.-smoothstep(.0,.19,abs(vHydro.w))) * .15;
        float agitation = clamp(rapid*.75 + vHydro.y*.63 + shore,0.,1.);
        vec4 lace = texture2D(uRipples,vec2(vStream.x*.72, vStream.y*.15-uTime*.33));
        float filaments = smoothstep(.49,.74,lace.b*.72 + b.a*.28);
        float froth = smoothstep(.46,.79,a.a*.53+b.b*.47) * agitation * agitation;
        froth += rapid*filaments*.34;
        vec2 boilUv=vec2(vStream.x*.64 + .14*sin(vStream.y*2.+uTime*.7),vStream.y*.49-uTime*.20);
        float bubbles=texture2D(uRipples,boilUv).b;
        float seams=1.-smoothstep(.028,.14,abs(bubbles-.53));
        float jetImpact=.42+.58*smoothstep(-.4,.75,
          sin(vStream.x*1.72+sin(vStream.x*.84)+vStream.y*.25));
        impact*=jetImpact;
        froth += impact*(.10+.56*seams+.24*smoothstep(.57,.84,bubbles));
        vec3 water = mix(mineral, reflection, clamp(.048 + .90*fresnel,0.,.95));
        water += uSunColor * shade * spec * 1.58;
        // Steeper wavelets pick out narrow gaps in the bank and reflected sky.
        float opening=smoothstep(.38,.60,reflectDir.y)*smoothstep(.18,.61,a.a);
        float glancing=smoothstep(.67,.89,ripple)*opening*bank*(1.-rapid);
        water+=vec3(.18,.20,.17)*glancing*shade;
        water += vec3(.008,.010,.008)*crest*bank*current;
        water = mix(water, vec3(.54,.62,.56)*mix(.65,1.,shade), min(.78,froth));
        float alpha = min(.97,.07+opticalDepth*.82+fresnel*.49+froth*.39+spec*.18);
        alpha *= smoothstep(-.14,.07,vHydro.x) * rockEdge;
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
  const sheets=cascadeSheets(normalMap,rockTop);
  const mirrorMaterial = reflector.material as T.ShaderMaterial;
  const toLocal = new T.Matrix4();
  uniforms.uReflection.value = reflector.getRenderTarget().texture;
  let frame = 0;
  mesh.onBeforeRender = (renderer, scene, camera, geometry, activeMaterial, group) => {
    if(scene.background instanceof T.Texture && scene.background.mapping===T.EquirectangularReflectionMapping){
      uniforms.uSky.value=scene.background;
      uniforms.uSkyYaw.value=scene.backgroundRotation.y;
      uniforms.uSkyGain.value=scene.backgroundIntensity;
    }
    if (uniforms.uQuality.value < 2 || frame++ % 3 !== 0) return;
    reflector.position.y = waterHeight(T.MathUtils.clamp(camera.position.z - 10,-212,150));
    reflector.updateMatrixWorld();
    mesh.visible = sheets.visible = false;
    try {
      reflector.onBeforeRender(renderer, scene, camera, geometry, activeMaterial, group);
    } finally { mesh.visible = sheets.visible = true; }
    toLocal.copy(reflector.matrixWorld).invert();
    uniforms.uMirror.value.copy(mirrorMaterial.uniforms.textureMatrix.value).multiply(toLocal);
  };
  return {
    mesh,sheets, ripples: normalMap,
    update(time: number) { uniforms.uTime.value = time; sheets.material.uniforms.uTime.value=time; },
    setQuality(q: RiverQuality) { uniforms.uQuality.value = q === 'ultra' ? 2 : q === 'medium' ? 1 : 0; frame = 0; },
    setSun(direction: T.Vector3, color: T.Color) { uniforms.uSun.value.copy(direction).normalize(); uniforms.uSunColor.value.copy(color); sheets.material.uniforms.uTint.value.copy(color); },
    dispose() { reflector.geometry.dispose(); reflector.dispose(); normalMap.dispose(); rockTop.dispose(); },
  };
}
