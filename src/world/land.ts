import * as THREE from 'three';
import { farmPathDistance } from './farm-site';
import { barn, barnPathDistance, farmyardTreeClear, pen } from './barn-site';
import { flumeClearance, isMillGroundCleared, millPathDistance, millSite, millWheel } from './mill-site';
import { bridgeFloor,cave, market, northTrailDistance, observatory, overlook, regionFarms, southTrailDistance, stonebridge,tarn } from './valley-layout';
import ridge from './ridge-data.json' with { type: 'json' };
import surveyProfile from './survey-profile.json' with { type: 'json' };
import { bakeGroundOcclusion, occlusionSpan, occlusionNorthOffset, type Footprint } from './contact-shading';
import { beds } from './field-sites';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function smooth(a: number, b: number, value: number) {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function hash(x: number, z: number) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z);
  const u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

// Upstream is negative Z. The authored bend leaves a terrace on its east bank.
export function riverCenter(z: number) {
  return 9.3 * Math.sin((z - 21) * 0.065) + 4.8 * Math.sin((z - 60) * 0.035) + 1.3
    + 0.74 * Math.sin(0.31*z+1) + 0.26 * Math.sin(0.8*z);
}

export function riverWidth(z: number) {
  const pool = 1.55 * Math.exp(-(((z + 23) / 9) ** 2));
  const throat = 1.65 * Math.exp(-(((z + 34) / 5.5) ** 2));
  const upperBasin = 8.7 * Math.exp(-(((z - tarn.z) / 11.6) ** 2));
  return 6.3 + pool - throat + 1.35 * Math.sin(z * 0.105 + 0.6) + 0.64 * Math.sin(z * 0.28)
    + 0.53 * Math.sin(z * 0.53 + 0.4) + 0.2 * Math.sin(z * 1.1 + 1.7) + upperBasin;
}

export function riverDistance(x: number, z: number) {
  return Math.abs(x - riverCenter(z)) - riverWidth(z);
}

export function waterHeight(z: number) {
  return -0.018 * z + 2.8 * (1 - smooth(-34, -30, z));
}

export function eastTrailX(z: number) {
  const east = 20 + 6.5 * Math.sin((z - 12) * 0.043) + 2.6 * Math.sin(z * 0.096 + 0.8)
    + 0.67 * Math.sin(0.26*z) + 0.23 * Math.sin(0.58*z);
  return z < -28 && z > -82 ? Math.max(east, riverCenter(z) + riverWidth(z) + 2.7) : east;
}

const fieldAccess = beds.map((bed) => {
  const approach = bed.z + bed.depth * 0.34;
  return { approach, gate: bed.x + bed.width / 2 + 0.18, trail: eastTrailX(approach) };
});

export function pathDistance(x: number, z: number) {
  const west = -29 + 4.7 * Math.sin((z + 20) * 0.054);
  let fieldPath = Infinity;
  if (z > 0 && z < 20)
    for (const { approach, gate, trail } of fieldAccess) {
      fieldPath = Math.min(fieldPath, 1.65 * Math.hypot(z - approach, Math.max(gate - x, x - trail, 0)));
    }
  return Math.min(
    Math.hypot(x - eastTrailX(z), Math.max(0, -z - 78, z - 39)),
    Math.hypot(x - west, Math.max(-z - 56, z - 10, 0)),
    farmPathDistance(x,z) * 1.75,
    barnPathDistance(x,z) * 1.13,
    millPathDistance(x,z) * 1.25,
    northTrailDistance(x,z),
    southTrailDistance(x,z),
    (z>104&&z<121&& x>43&&x<60) ?
      1.15*Math.max(0,Math.hypot((x-market.x)*.82,z-market.z-2.37)-2.94) : Infinity,
    fieldPath,
  );
}

function meadow(x: number, z: number) {
  return 1 - smooth(0.65, 1.35, Math.hypot((x - 26) / 18, (z - 12) / 24));
}

export function forestDensity(x: number, z: number) {
  if (farmyardTreeClear(x,z)) return 0;
  if (isMillGroundCleared(x,z) || Math.hypot(x - millSite.x, z - millSite.z) < 9.8 ||
      Math.hypot(x - millWheel.x, z - millWheel.z) < 8.6) return 0;
  if (z > -35.35 && z < -25.23 && (flumeClearance(x,z)?.distance ?? Infinity) < 4.8) return 0;
  const dry = smooth(1.0, 7.2, riverDistance(x, z));
  if (dry === 0) return 0;
  const grove = noise(x * 0.035 + 19, z * 0.035 - 7);
  const broad = smooth(10, 46, Math.abs(x - riverCenter(z)));
  const northWood = smooth(12, 47, -z) * 0.29;
  const shade = smooth(0.23, 0.85, 0.2 * broad + 0.73 * grove + northWood);
  const waymark = smooth(3.2, 9.8, Math.hypot(x + 29, z + 20));
  const upperOpenings = smooth(4.5, 15, Math.hypot(x-tarn.x,z-tarn.z))
    * smooth(6, 18, Math.hypot(x-overlook.x,z-overlook.z))
    * smooth(4, 12, Math.hypot(x-observatory.x,z-observatory.z));
  const southernClearing = z > 41 && Math.min(
    Math.hypot(x-regionFarms[0].x,z-regionFarms[0].z),
    Math.hypot(x-regionFarms[1].x,z-regionFarms[1].z),
    Math.hypot(x-cave.x,z-cave.z),
    Math.hypot(x-market.x,z-market.z),
  );
  return dry * shade * (1-meadow(x,z)) * waymark * upperOpenings *
    (southernClearing === false ? 1 : smooth(8,18,southernClearing)) * smooth(1.2,4.4,pathDistance(x,z));
}

const mapScale = 15;
const extent = ridge.width / (2 * mapScale);
function massifHeight(x: number, z: number) {
  const limit = ridge.size - 1;
  const col = clamp(0.5 - z / (2 * extent)) * limit;
  const row = clamp(0.5 + x / (2 * extent)) * limit;
  const i = Math.min(Math.floor(col), limit - 1), j = Math.min(Math.floor(row), limit - 1);
  const start = j * ridge.size + i;
  return mix(mix(ridge.height[start], ridge.height[start + 1], col - i),
    mix(ridge.height[start + ridge.size], ridge.height[start + ridge.size + 1], col - i), row - j);
}
const valleyDatum = massifHeight(0, 0);

function mountainBlend(x: number, z: number) {
  const lowerValley = smooth(63,104,z) * (1-smooth(213,259,z)) * (1-smooth(99,165,Math.abs(x)));
  return smooth(103, 210, Math.hypot(x * 1.1, z)) * (1 - Math.max(northFloor(x,z),lowerValley));
}

function northFloor(x: number, z: number) {
  return smooth(72, 101, -z) * (1 - smooth(173, 220, -z)) * (1 - smooth(73, 128, Math.abs(x)));
}

function baseHeight(x: number, z: number) {
  const distant = mountainBlend(x, z);
  const relief = mix(.91, 1.14, smooth(170, 455, Math.hypot(x, z)));
  const mountain = (massifHeight(x, z) - valleyDatum) / mapScale * relief;
  if (distant >= 1) return mountain;
  const border = riverDistance(x, z);
  const water = waterHeight(z);
  if (border < 0 && !distant) {
    return water - smooth(0, 0.8, -border / riverWidth(z)) * (1.13 + 0.36 * Math.sin(z * 0.12))
      - Math.min(-border * 0.21, 0.23);
  }
  const broad = noise(x * 0.036 + 7, z * 0.032 - 11);
  const bend = Math.sign(x-riverCenter(z))*Math.sin((z-21)*.065);
  const bank = 0.67 + 0.66 * broad + 0.51 * Math.sin(z * 0.19 + (x > riverCenter(z) ? 2 : 0)) + .61*bend;
  const shelf = bank * smooth(0, 2.25 + broad * 1.8 - bend*1.65, border) + 0.11 * Math.max(0, Math.min(5, border));
  const flank = smooth(7, 68, border) * (4 + 8.5 * broad + 2.5 * Math.sin(z * 0.054 + 1));
  const ridgeWest = 12 * Math.exp(-(((x + 56) / 19) ** 2 + ((z + 12) / 32) ** 2));
  // Successive diagonal rock shelves break the western hillside into ribs.
  const w = x + 0.52 * z + 2.3*Math.sin(z*.12);
  const scarp = ridgeWest * (.38*Math.exp(-(((w+55)/3.1)**2)) + .26*Math.exp(-(((w+67)/2.8)**2)));
  const micro = (noise(x * 0.29, z * 0.29) - 0.5) * 0.33 + (noise(x * 0.115, z * 0.11) - 0.5) * 1.1;
  const northRidge = 15.5 * Math.exp(-(((x-overlook.x)/21)**2+((z-overlook.z)/19)**2));
  const westernSpur = 10.1 * Math.exp(-(((x+39)/16)**2+((z+127)/27)**2));
  const local = water + shelf + (flank + ridgeWest + scarp + micro) * smooth(0, 5.5, border)
    + (northRidge + westernSpur) * smooth(0, 10, border);
  const terrace = 2.24 + 0.011 * (x - 26) - 0.009 * (z - 12) + (broad - 0.5) * 0.32;
  return mix(mix(local, terrace, meadow(x, z) * smooth(0, 6, border)), mountain, distant);
}

const filmHorizon = 295, filmFocal = 535;
function surveyFrame(angle: number) {
  const u = .5+(angle-.19)/2.22;
  const continuous = clamp(u)*(surveyProfile.length-1);
  const i = Math.min(surveyProfile.length-2,Math.floor(continuous));
  const f = continuous-i;
  return {u, top:mix(surveyProfile[i][0],surveyProfile[i+1][0],f),
    bottom:mix(surveyProfile[i][1],surveyProfile[i+1][1],f)};
}

export function heightAt(x: number, z: number) {
  let original = baseHeight(x,z);
  if (z > 51 && z < 172 && x > 26 && x < 97) {
    for (const site of [regionFarms[0],regionFarms[1],market,cave]) {
      const spread = site.id.endsWith('-farm') ? 17 : site===cave ? 13 : 10;
      const range = Math.hypot(x-site.x,(z-site.z)*(site===cave?.60:1));
      const terrace = site.floor-.07 + .009*(x-site.x) -.005*(z-site.z);
      original = mix(original, terrace, 1-smooth(spread*.48,spread,range));
    }
    if (z > 82&&z<106&&x>62&&x<89) {
      const rx=x-cave.x, rz=z-cave.z;
      const cliff=6.9*Math.exp(-((rx/9.3)**2+((rz+6.6)/7.0)**2));
      const wall=Math.max(smooth(3.6,6.6,Math.abs(rx)),1-smooth(-10.2,-6.34,rz));
      original+=cliff*wall*(1-smooth(2,6.8,rz));
    }
  }
  if(x>48&&x<65&&z>-161&&z<-142) {
    const pad=Math.hypot((x-observatory.x)*.92,z-observatory.z);
    original=mix(original,23.02+.016*(x-observatory.x)-.011*(z-observatory.z),1-smooth(3.13,7.10,pad));
  }
  if(Math.abs(z-stonebridge.z)<4.4&&(x<stonebridge.west+.32||x>stonebridge.east-.30)
    && x>stonebridge.west-8&&x<stonebridge.east+9) {
    const distance=Math.min(Math.abs(x-stonebridge.west),Math.abs(x-stonebridge.east));
    const apron=(1-smooth(.9,7,distance))*(1-smooth(1.63,4.35,Math.abs(z-stonebridge.z)));
    original=mix(original,bridgeFloor(x)-.105,apron);
  }
  if (x > 25 && x < 45 && z > 16.3 && z < 41) {
    const barnPad = (1-smooth(barn.w+.1,barn.w+2.6,Math.abs(x-barn.x))) *
      (1-smooth(barn.d+.16,barn.d+2.6,Math.abs(z-barn.z)));
    const pasture = smooth(pen.west-2,pen.west,x) * (1-smooth(pen.east,pen.east+3.1,x)) *
      smooth(pen.north-1.6,pen.north,z) * (1-smooth(pen.south,pen.south+3.1,z));
    original = mix(original, 2.38 + .043*(x-barn.x) + .032*(z-pen.north), pasture);
    original = mix(original, barn.floor-.09, barnPad);
  }
  if (x > -25 && x < 14.6 && Math.abs(z - millSite.z) < 6.7) {
    const pad = (1 - smooth(3.2, 5.2, Math.abs(x - millSite.x))) *
      (1 - smooth(3.7, 5.7, Math.abs(z - millSite.z)));
    original = mix(original, millSite.floor - 0.17, pad);
    const bed = (1 - smooth(1.75, 2.65, Math.abs(z - millWheel.z))) *
      smooth(-16.1, -15.16, x) * (1 - smooth(-1.6, 0, x - riverCenter(z) + riverWidth(z)));
    original = mix(original, Math.min(original, -.15), bed);
    const east = smooth(6.7, 8.2, x) * (1 - smooth(1.23, 3.0, Math.abs(z - millSite.z)));
    original = mix(original, mix(millSite.floor - 0.1, original, smooth(8.15, 14.5, x)), east);
  }
  if (x > -16 && x < 3.5 && z > -35.35 && z < -25.23) {
    const flume = flumeClearance(x, z);
    if (flume) {
      const bank = smooth(0, .8, riverDistance(x,z));
      original = mix(original, Math.min(original, flume.floor), (1 - smooth(.69, 1.5, flume.distance)) * bank);
    }
  }
  const distance = Math.hypot(x,z);
  if (distance < 122) return original;
  const u = .5+(Math.atan2(x,-z)-.19)/2.22;
  const blend = smooth(122,214,distance) * (1.-smooth(.36,.50,Math.abs(u-.5))) * (1-northFloor(x,z));
  // The scanned DEM becomes the visible foothills beneath the outer cirque.
  return 4 + (original-4)*mix(1,.33,blend);
}

function loadMap(file: string, color: boolean, clampEdge = false) {
  const loader = new THREE.TextureLoader();
  const texture = loader.load(`/assets/land/${file}.webp`, undefined, undefined, () => {
    // Keep landmarks and controls usable if an individual image is unavailable.
    const tile = document.createElement('canvas');
    tile.width = tile.height = 1;
    const ctx = tile.getContext('2d')!;
    ctx.fillStyle = !color ? '#8080cd' : file.startsWith('sward') ? '#879265' : '#968e80';
    ctx.fillRect(0, 0, 1, 1);
    texture.image = tile;
    texture.needsUpdate = true;
  });
  texture.name = file;
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function landMaterial(groundOcclusion: THREE.Texture, season: {value:THREE.Vector3}) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  const maps = {
    sward: loadMap('sward-color', true), gravel: loadMap('gravel-color', true),
    stone: loadMap('limestone-color', true), turfDetail: loadMap('sward-surface', false),
    gravelDetail: loadMap('gravel-surface', false), stoneDetail: loadMap('limestone-surface', false),
    massif: loadMap('alpine-ridges', true, true), relief: loadMap('ridge-detail', false, true),
    litter: loadMap('litter-color', true), moor: loadMap('moor-color', true), groundOcclusion,
  };
  material.name = 'Meadow, schist, gravel and glacial peaks';
  material.userData.textures = Object.values(maps);
  material.addEventListener('dispose', () => Object.values(maps).forEach(texture => texture.dispose()));
  material.onBeforeCompile = shader => {
    shader.uniforms.uSeason=season;
    for (const [name, tex] of Object.entries(maps)) shader.uniforms[name] = {value: tex};
    shader.vertexShader = `
      attribute vec4 environment;
      varying vec4 vBiome;
      varying vec3 vGround;
      varying vec3 vGroundNormal;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vBiome = environment;
      vGround = position;
      vGroundNormal = normal;
    `);
    shader.fragmentShader = `
      uniform sampler2D sward, gravel, stone, turfDetail, gravelDetail, stoneDetail, massif, relief, litter, moor;
      uniform sampler2D groundOcclusion;
      uniform vec3 uSeason;
      varying vec4 vBiome;
      varying vec3 vGround;
      varying vec3 vGroundNormal;
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = vGround.xz;
      vec2 swardUv = mat2(.91,-.41,.41,.91) * p * .29;
      vec2 gravelUv = mat2(.98,.20,-.20,.98) * p * .37;
      vec2 rockUv = vec2(p.x*.72+p.y*.46, vGround.y*.82 + p.y*.43-p.x*.21)*.19;
      vec2 ridgeUV = vec2(.5-p.y/${(2*extent).toFixed(5)},.5-p.x/${(2*extent).toFixed(5)});
      vec3 alpine = texture2D(massif,ridgeUV).rgb;
      float northFloor = smoothstep(72.,101.,-p.y)*(1.-smoothstep(173.,220.,-p.y))*
                         (1.-smoothstep(73.,128.,abs(p.x)));
      float southFloor = smoothstep(63.,104.,p.y)*(1.-smoothstep(213.,259.,p.y))*
                         (1.-smoothstep(99.,165.,abs(p.x)));
      float distant = smoothstep(97.,184.,length(p*vec2(1.1,1.)))*(1.-max(northFloor,southFloor));
      vec3 detail = vec3(.5,.5,.92);
      vec2 ridgeBump = vec2(0.);
      vec3 contact = vec3(1.);
      if (distant > .001) {
        vec3 creases = texture2D(relief,ridgeUV).rgb * 2. - 1.;
        ridgeBump = creases.rg * distant;
        // Orthophotography sees cliff faces at grazing incidence. Reconstruct their
        // surface from fracture patterns projected sideways, preserving snowfields.
        vec3 n = abs(normalize(vGroundNormal));
        float exposure = smoothstep(.10,.59,1.-n.y);
        float pale = dot(alpine,vec3(.22,.62,.16));
        float snow = smoothstep(.29,.64,pale) * smoothstep(77.,137.,vGround.y)
                   * (1.-.7*smoothstep(.55,.9,1.-n.y));
        float vegetation = smoothstep(.0,.052,alpine.g-alpine.b*.98)
                         * (1.-exposure*.84) * (1.-snow);
        vec2 face = vec2(mix(p.x,p.y,n.x/(n.x+n.z+.001)),vGround.y);
        vec2 strataUV = mat2(.96,-.27,.27,.96)*face*.073;
        float coarse = texture2D(stone,strataUV*.28+vec2(.34,.62)).g;
        vec3 fracture = texture2D(stone,strataUV+coarse*.17).rgb;
        float block = clamp((fracture.g-.12)*2.8 + (coarse-.13)*1.6, -.35, .76);
        float strata = .94 + .13*sin(face.y*.72 + face.x*.095 + 1.9*sin(face.x*.07) + coarse*13. + fracture.g*4.);
        vec3 bedrock = vec3(.102,.117,.127) * (.69+.48*sqrt(pale)) * (1.+block) * strata;
        bedrock *= 1.+clamp(creases.b,-.4,.4)*.36;
        vec3 heather = mix(vec3(.073,.092,.052),vec3(.164,.181,.104),clamp(alpine.g*2.7,0.,1.));
        vec3 shoulder = mix(bedrock, heather * (.93+block*.35), vegetation);
        float detailWeight = (.36+.51*exposure)*(1.-.78*smoothstep(245.,465.,length(p)));
        float nearRock = exposure * (1.-vegetation) * (1.-snow) * (1.-smoothstep(230.,465.,length(p)));
        alpine = mix(mix(alpine*(.84-.20*nearRock),shoulder,detailWeight),
                     alpine*vec3(.90,.96,1.04)+vec3(.028,.038,.045),snow);
        float azimuth = atan(p.x,-p.y);
        float northApron = (1.-smoothstep(.80,1.07,abs(azimuth-.19))) *
                           smoothstep(122.,235.,length(p)) * (1.-smoothstep(49.,85.,vGround.y));
        float paleApron = smoothstep(.16,.53,dot(alpine,vec3(.22,.62,.16)));
        vec3 alpineScrub = mix(vec3(.042,.073,.052),vec3(.106,.133,.079),paleApron);
        alpine = mix(alpine, mix(alpineScrub,shoulder,.26) * (.65+.75*coarse), northApron*.92);
      }
      if (distant < .999) {
        contact = texture2D(groundOcclusion,(p+vec2(0.,${occlusionNorthOffset.toFixed(1)}))/${occlusionSpan.toFixed(1)}+.5).rgb;
        vec3 meadowFine = texture2D(sward,swardUv).rgb;
        vec3 meadowWide = texture2D(sward,mat2(.76,.65,-.65,.76)*p*.087).rgb;
        vec3 heath = texture2D(moor,p*.036+meadowWide.gb*.075).rgb;
        float exposure = smoothstep(.032,.19,heath.g);
        float breakup = (meadowWide.g-.19)*2. + (exposure-.5)*.8;
        float pointBar = smoothstep(-.4,.85,-sin((p.y-21.)*.065)*sign(p.x-1.3-9.3*sin((p.y-21.)*.065)-4.8*sin((p.y-60.)*.035)));
        float bank = 1.-smoothstep(.12,1.55+pointBar*3.2,vBiome.y+breakup*1.3);
        float wear = clamp(.52+.28*sin(p.y*.35)+.25*sin(p.y*.13+2.)+.5*(vBiome.w-.5),.18,1.15);
        float path = 1.-smoothstep(.17*wear,1.67*wear+.23,vBiome.x+breakup*.83);
        float soilWeight = max(bank,path);
        float cliff = 1.-smoothstep(.65,.93,normalize(vGroundNormal).y+breakup*.11);
        vec3 turf = mix(meadowFine,meadowWide,.30)*mix(vec3(.58,.65,.41),vec3(1.03,1.,.69),exposure);
        turf *= mix(.71,1.21,vBiome.w);
        turf *= mix(vec3(1.),vec3(1.29,.94,.46),uSeason.x);
        float understory = smoothstep(.14,.81,vBiome.z+breakup*.24);
        vec3 duff = texture2D(litter, p*.27).rgb * vec3(.54,.65,.45);
        float leafLitter = max(understory*.86,(1.-contact.b)*.94);
        turf = mix(turf,duff,leafLitter);
        vec3 pebbles = texture2D(gravel,gravelUv).rgb;
        float wet = 1.-smoothstep(-.05,1.32,vBiome.y+breakup*.52);
        vec3 soil = pebbles * mix(vec3(1.03,.96,.78),vec3(.43,.48,.41),wet);
        soil *= mix(.88,1.06,exposure);
        vec3 limestone = texture2D(stone,rockUv).rgb;
        vec3 local = mix(mix(turf,soil,soilWeight),limestone,cliff);
        local *= mix(vec3(.63,.60,.52),vec3(1.),contact.g);
        local *= mix(.69,1.,contact.r);
        diffuseColor.rgb *= mix(local,alpine,distant);
        detail = mix(mix(texture2D(turfDetail,swardUv).rgb,texture2D(gravelDetail,gravelUv).rgb,soilWeight),
          texture2D(stoneDetail,rockUv).rgb,cliff);
        detail.xy = mix(vec2(.5),detail.xy,1.-distant);
      } else {
        diffuseColor.rgb *= alpine;
      }
      float drift = smoothstep(.19,.62,normalize(vGroundNormal).y)*
        smoothstep(-.56,1.63,vBiome.y)*(1.-.52*(1.-smoothstep(.15,1.4,vBiome.x)));
      float settled = drift*mix(.56,1.,smoothstep(.19,.82,vBiome.w))*uSeason.y;
      diffuseColor.rgb *= 1.-uSeason.z*.24;
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.69,.75,.80)*(detail.z*.22+.78),settled);
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor = clamp(detail.z-uSeason.z*.25,.36,.98);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 tangentGround = normalize(mat3(viewMatrix)*vec3(1.,0.,0.));
      vec3 bitangentGround = normalize(mat3(viewMatrix)*vec3(0.,0.,-1.));
      normal = normalize(normal + (tangentGround*(detail.x-.5) + bitangentGround*(detail.y-.5)) * .7);
      normal = normalize(normal + mat3(viewMatrix)*vec3(ridgeBump.x,0.,ridgeBump.y)*.86);
    `).replace('#include <aomap_fragment>', `
      #include <aomap_fragment>
      reflectedLight.indirectDiffuse *= contact.r;
      reflectedLight.indirectSpecular *= contact.r;
    `).replace('#include <fog_fragment>', `
      #include <fog_fragment>
      #ifdef USE_FOG
        float mountainAir = .075 * distant * smoothstep(75.,420.,vFogDepth);
        gl_FragColor.rgb = mix(gl_FragColor.rgb,fogColor,mountainAir);
      #endif
    `);
  };
  return material;
}

function sampleAxis(upstream = false) {
  const positive = [0];
  for (const [end, steps] of [[85,80], ...(upstream?[[214,76]]:[[195,43]]), [extent, 54]]) {
    const start = positive[positive.length - 1];
    for (let i = 1; i <= steps; i++) positive.push(mix(start, end, i / steps));
  }
  if(!upstream)return [...positive.slice(1).reverse().map(v => -v), ...positive];
  const north=positive.slice(0,81);
  for (const [end, steps] of [[178, 70], [225, 15], [extent, 49]]) {
    const start=north[north.length-1];
    for(let i=1;i<=steps;i++)north.push(mix(start,end,i/steps));
  }
  return [...north.slice(1).reverse().map(v=>-v),...positive];
}

function outerCirque() {
  const texture = loadMap('oeschinen-cliffs',true,true);
  const material = new THREE.MeshStandardMaterial({map:texture,color:0xbbc5c6,roughness:1,
    emissive:0x9ca9b1,emissiveMap:texture,emissiveIntensity:.70,side:THREE.DoubleSide});
  material.name = 'Terrestrial survey of the high north cirque';
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>',`
      #include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth *= .52;
      #endif
    `);
  };
  const cols=400, rows=34;
  const pos:number[] = [], uv:number[] = [], index:number[] = [];
  for (let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
    const u=i/cols, v=j/rows, angle=(u-.5)*2.22+.19;
    const frame=surveyFrame(angle);
    const yPixel=mix(frame.bottom,frame.top,v);
    const r=550+35*v+16*Math.sin(u*8-.65);
    // The full face uses one angular film scale, with independent distances
    // for the glacier and nearer rock spurs. Camera motion supplies parallax.
    const taper=1-smooth(.40,.50,Math.abs(u-.5));
    const y = mix(-29,4+r*(filmHorizon-yPixel)/filmFocal,taper);
    pos.push(Math.sin(angle)*r,y,-Math.cos(angle)*r);
    uv.push(u,v);
    if(i===cols||j===rows)continue;
    const a=j*(cols+1)+i,b=a+cols+1;
    index.push(a,a+1,b,a+1,b+1,b);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,material);
  mesh.name = 'Blüemlisalp and Doldenhorn';
  return mesh;
}

export function createLand(trees: readonly Footprint[] = [], rocks: readonly Footprint[] = []) {
  const groundOcclusion = bakeGroundOcclusion(trees,rocks);
  const season={value:new THREE.Vector3()};
  const cirque=outerCirque();
  const group = Object.assign(new THREE.Group(),{groundOcclusion,setClimate(autumn:number,snow:number,wet:number,night:number){
    season.value.set(autumn,snow,wet);
    cirque.material.emissiveIntensity=.70*(1-night*.88);
  }});
  group.name = 'Kander ridge and valley floor';
  const xs = sampleAxis(), zs = sampleAxis(true), width=xs.length;
  const height = Float32Array.from({ length: width * zs.length }, (_, i) => heightAt(xs[i % width], zs[Math.floor(i / width)]));
  const material = landMaterial(groundOcclusion,season);
  const chunk = 55;
  for (let z0 = 0; z0 < zs.length - 1; z0 += chunk) {
    for (let x0 = 0; x0 < width - 1; x0 += chunk) {
      const positions: number[] = [], normals: number[] = [], biome: number[] = [], indices: number[] = [];
      const x1 = Math.min(width - 1, x0 + chunk), z1 = Math.min(zs.length - 1, z0 + chunk);
      for (let j = z0; j <= z1; j++) {
        for (let i = x0; i <= x1; i++) {
          const x = xs[i], z = zs[j];
          const y = height[j * width + i];
          positions.push(x, y, z);
          const left = Math.max(i - 1, 0), right = Math.min(i + 1, width - 1);
          const up = Math.max(j - 1, 0), down = Math.min(j + 1, zs.length - 1);
          const nx = (height[j * width + left] - height[j * width + right]) / (xs[right] - xs[left]);
          const nz = (height[up * width + i] - height[down * width + i]) / (zs[down] - zs[up]);
          const len = Math.hypot(nx, 1, nz);
          normals.push(nx / len, 1 / len, nz / len);
          biome.push(pathDistance(x,z), riverDistance(x,z), forestDensity(x,z), noise(x*.077+22,z*.077));
          if (j === z1 || i === x1) continue;
          const a = (j - z0) * (x1 - x0 + 1) + i - x0, b = a + x1 - x0 + 1;
          indices.push(a,b,a+1,a+1,b,b+1);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
      geometry.setAttribute('environment',new THREE.Float32BufferAttribute(biome,4));
      geometry.setIndex(indices);
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry,material);
      mesh.name = 'Terrain';
      mesh.receiveShadow = true;
      const centerZ=zs[(z0+z1)>>1];
      mesh.castShadow = Math.abs(xs[(x0+x1)>>1]) < 118 && centerZ > -194 && centerZ < 223;
      group.add(mesh);
    }
  }
  group.add(cirque);
  return group;
}
