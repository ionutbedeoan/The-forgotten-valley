import * as THREE from 'three'
import { forestDensity, heightAt, pathDistance, riverCenter, riverDistance, riverWidth } from './land'
import { farmSite, isFarmGroundCleared } from './farm-site'
import { barn, barnGroundClear, pen } from './barn-site'
import { isMillGroundCleared, millSite } from './mill-site'
import { occlusionNorthOffset, occlusionSpan } from './contact-shading'
import { cave, observatory, overlook, regionFarms, tarn } from './valley-layout'
import { beds, granarySize, isFieldGround, type GranarySite } from './field-sites'

type Quality = 'low' | 'medium' | 'ultra'
type Species = 'fir' | 'larch' | 'ash' | 'aspen'
type Random = () => number
type Placement = { x: number; y: number; z: number; size: number; angle: number; tone: number; tile?: number; color?: number; slopeX?: number; slopeZ?: number }
const TAU = Math.PI * 2

function generator(seed: number): Random {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// A bough has a raised midrib, sagging margins and a turned-up growing tip.
// The yaw, length and sweep of each bough remain visible from a steep camera.
class Surface {
  positions: number[] = []
  normals: number[] = []
  uvs: number[] = []
  colors: number[] = []
  indices: number[] = []

  point(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, shade: number) {
    this.positions.push(p.x, p.y, p.z)
    this.normals.push(n.x, n.y, n.z)
    this.uvs.push(u, v)
    this.colors.push(shade, shade, shade)
    return this.positions.length / 3 - 1
  }

  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
}

function limb(surface: Surface, start: THREE.Vector3, end: THREE.Vector3, base: number, tip: number, sides = 6) {
  const d = end.clone().sub(start).normalize()
  const across = d.clone().cross(new THREE.Vector3(0, 0, 1)).normalize()
  const forward = d.clone().cross(across).normalize()
  const first = surface.positions.length / 3
  const length = start.distanceTo(end)
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i <= sides; i++) {
      const t = TAU * i / sides
      const n = across.clone().multiplyScalar(Math.cos(t)).addScaledVector(forward, Math.sin(t))
      const p = (ring ? end : start).clone().addScaledVector(n, ring ? tip : base)
      surface.point(p, n, i / sides, p.y * .7 + ring * length * .09, .90 + .1 * Math.sin(t + 2))
      if (ring === 0 && i < sides) {
        const a = first + i, b = a + sides + 1
        surface.indices.push(a, a + 1, b, a + 1, b + 1, b)
      }
    }
  }
}

function spray(surface: Surface, origin: THREE.Vector3, yaw: number, length: number, width: number,
  rise: number, droop: number, bank: number, shade: number) {
  const first = surface.positions.length / 3
  const direction = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw))
  const side = new THREE.Vector3(-direction.z, 0, direction.x)
  for (let row = 0; row < 3; row++) {
    const t = row / 2
    const spine = origin.clone().addScaledVector(direction, length * t)
    spine.y += rise * t - droop * Math.sin(t * Math.PI)
    for (let col = 0; col < 3; col++) {
      const s = col - 1
      const p = spine.clone().addScaledVector(side, width * s)
      p.y += width * (bank * s - Math.abs(s) * .32)
      const normal = direction.clone().multiplyScalar(.23 + .20 * t)
        .addScaledVector(side, .41 * s - bank * .3).add(new THREE.Vector3(0, .9, 0)).normalize()
      surface.point(p, normal, col / 2, t, shade * (.68 + .32 * t - .08 * Math.abs(s)))
      if (row < 2 && col < 2) {
        const a = first + row * 3 + col
        surface.indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3)
      }
    }
  }
}

function ashShape(variant: number) {
  const r = generator(551 + variant * 2909 + 97 * 3392)
  const bark = new Surface(), needles = new Surface()
  const h = 8.6 + r() * 2.4
  const root = new THREE.Vector3(0, -.16, 0)
  const lean = new THREE.Vector3((r() - .5) * .68, h, (r() - .5) * .68)
  const center = (y: number) => new THREE.Vector3(lean.x * (y / h) ** 2, y, lean.z * y / h)
  let previous = root
  for (let i = 1; i <= 5; i++) {
    const next = center(h * i / 5)
    const radius = .34
    limb(bark, previous, next, radius * (1 - (i - 1) / 5) ** .82, Math.max(.018, radius * (1 - i / 5) ** .82), 8)
    previous = next
  }

  for (let j = 0; j < 32; j++) {
    const t = j / 32
    const a = (j * 2.39996 + r() * .94)
    const origin = center(h * (.18 + t * .75))
    const reach = 3.5 * (.36 + .76 * Math.sin((t * .76 + .20) * Math.PI)) * (.68 + r() * .43)
    const elbow = origin.clone().add(new THREE.Vector3(Math.cos(a) * reach * .52, .6 + r() * 1.0, Math.sin(a) * reach * .52))
    const end = elbow.clone().add(new THREE.Vector3(Math.cos(a + .28) * reach * .46, .32 + r() * 1.02, Math.sin(a + .28) * reach * .46))
    limb(bark, origin, elbow, .096 * (1 - t * .64), .055, 5)
    limb(bark, elbow, end, .057, .018, 4)
    for (let k = 0; k < 6; k++) {
      const f = k / 6
      const twig = k % 3 ? elbow.clone().lerp(end, f) : origin.clone().lerp(elbow, .3 + f*.53)
      const yaw = a + (k % 2 ? 1 : -1) * (1.1 - f * .62) + (r() - .5)
      const len = 1.28 + r() * 1.02
      spray(needles, twig, yaw, len, len * (.41 + r() * .18), len * (.26 + r() * .77),
        len * .11, (r() - .5) * 1.8, .83 + r() * .30)
    }
  }
  return { bark: bark.geometry(), leaves: needles.geometry() }
}

function distantTree(source: THREE.BufferGeometry, crown: boolean) {
  const g = new THREE.BufferGeometry()
  for (const [name, attr] of Object.entries(source.attributes)) g.setAttribute(name, attr)
  if (crown) {
    const indices = []
    // At distance the raised midrib is subpixel. Keep the same textured outline.
    for (let i = 0; i < g.attributes.position.count; i += 9) {
      indices.push(i, i + 2, i + 6, i + 2, i + 8, i + 6)
    }
    g.setIndex(indices)
  } else {
    g.setIndex(source.index)
    g.setDrawRange(0, 5 * 8 * 6)
  }
  g.boundingSphere = source.boundingSphere
  return g
}

// Each pair of orthogonal stacks preserves the actual crown's interior depths.
// The archive meshes used for these cutouts have 0.5–4.2 million triangles each.
function treeVolume(h: number, width: number, far = false) {
  const s = new Surface()
  for (let axis = far ? 1 : 0; axis < 2; axis++) {
    for (let layer = 0; layer < (far ? 1 : 7); layer++) {
      const depth = far ? 0 : ((layer + .5) / 7 - .5) * width
      const first = s.positions.length / 3
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const lateral = (i - .5) * width
        const p = new THREE.Vector3(axis ? lateral : depth, j*h - .13, axis ? depth : -lateral)
        const n = new THREE.Vector3(p.x*.095, 1, p.z*.095).normalize()
        s.point(p, n, ((far?7:layer) + .002 + i*.996)/8, (1-axis + .002 + j*.996)/2, 1)
      }
      s.indices.push(first, first+1, first+2, first+1, first+3, first+2)
    }
  }
  return s.geometry()
}

function facingMaterial(source: THREE.MeshLambertMaterial) {
  const m=source.clone()
  m.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile(shader,renderer)
    shader.vertexShader='varying vec2 vCrownShape;\n'+shader.vertexShader
    shader.fragmentShader='varying vec2 vCrownShape;\n'+shader.fragmentShader
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec2 eye = cameraPosition.xz-instanceMatrix[3].xz;
      vec2 localEye = normalize(vec2(dot(eye,instanceMatrix[0].xz),dot(eye,instanceMatrix[2].xz)));
      transformed.xz = vec2(localEye.y,-localEye.x)*position.x;
      bool sideView = abs(localEye.x)>abs(localEye.y);
      if(sideView) vMapUv.y += .5;
      if((sideView && localEye.x<0.) || (!sideView && localEye.y<0.)) vMapUv.x = 1.875-vMapUv.x;
      vCrownShape=vec2((uv.x-.9375)*16.,fract(uv.y*2.));
      #include <project_vertex>
    `)
    // Impostor meshes have flat faces; reconstruct a rounded crown normal for
    // moving sunlight, using the cutout's own per-needle albedo for detail.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float across=clamp(vCrownShape.x/(.4+.49*sin(vCrownShape.y*3.14)),-1.,1.);
      normal=normalize(vec3(across,.18+.64*vCrownShape.y,sqrt(max(.02,1.-across*across))));
      float leafLight=dot(diffuseColor.rgb,vec3(.21,.72,.07));
      diffuseColor.rgb*=mix(.71,1.55,smoothstep(.023,.16,leafLight));
    `)
  }
  m.customProgramCacheKey=()=>'alpine-camera-facing-canopy'
  return m
}

interface SpruceScan { height:number; bark:number[][]; index:number[]; branches:number[][] }
function scannedBoughs(scan:SpruceScan,height:number,width:number,seed:number) {
  const leaves=new Surface(),stem=new Surface(),random=generator(seed)
  const vertical=height/scan.height, horizontal=width/(scan.height*.59)
  for(const [x,y,z,nx,ny,nz] of scan.bark){
    const p=new THREE.Vector3(x*.001*horizontal,y*.001*vertical,z*.001*horizontal)
    const normal=new THREE.Vector3(nx,ny,nz).normalize()
    stem.point(p,normal,(Math.atan2(z,x)/TAU+.5)*1.8,p.y*1.12,1)
  }
  stem.indices=scan.index
  for(const [ix,iy,iz,confidence] of scan.branches) {
    const x=ix*.001,y=iy*.001,z=iz*.001, density=confidence*.001
    const yaw=Math.atan2(z,x)+(random()-.5)*1.1,t=y/scan.height
    const reach=(.43+.58*density+random()*.24)*horizontal
    const p=new THREE.Vector3(x*horizontal-Math.cos(yaw)*reach*.31,y*vertical,z*horizontal-Math.sin(yaw)*reach*.31)
    const shade=.70+.30*t+random()*.28
    const delta=reach*(-.44+.55*random()+t*.44)
    spray(leaves,p,yaw,reach,reach*(.25+.13*random()),delta,reach*.16,(random()-.5)*1.23,shade)
  }
  return {wood:stem.geometry(),leaves:leaves.geometry()}
}

function meadowBlades() {
  const s = new Surface(), random = generator(7136)
  for (let blade = 0; blade < 34; blade++) {
    const yaw = random()*TAU, width = .009 + random()*.017, h = .16 + random()*.31
    const x = (random()-.5)*1.61, z = (random()-.5)*1.61
    const a = new THREE.Vector3(Math.cos(yaw)*width,0,Math.sin(yaw)*width)
    const lean = new THREE.Vector3(Math.sin(yaw)*h*.41,0,-Math.cos(yaw)*h*.41)
    const root = new THREE.Vector3(x,0,z), tip = root.clone().add(lean)
    tip.y = h
    const n = new THREE.Vector3(.26*Math.sin(yaw),1,.26*Math.cos(yaw)).normalize()
    const mid = root.clone().addScaledVector(lean,.24)
    mid.y=h*.66
    const first = s.point(root.clone().sub(a),n,0,0,.70)
    s.point(root.clone().add(a),n,1,0,.72)
    s.point(mid.clone().sub(a.clone().multiplyScalar(.39)),n,.29,.66,1)
    s.point(mid.clone().add(a.clone().multiplyScalar(.39)),n,.71,.66,1)
    s.point(tip,n,.5,1,1.20)
    s.indices.push(first,first+1,first+2,first+1,first+3,first+2,first+2,first+3,first+4)
  }
  return s.geometry()
}

function bladeMaterial(time: {value:number}, limit: {value:number}, granary: {value:THREE.Vector2},
  climate:{value:THREE.Vector2}, plots:{value:THREE.Vector2}) {
  const m = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
  m.onBeforeCompile = shader => {
    shader.uniforms.uBladeTime = time
    shader.uniforms.uBladeFar = limit
    shader.uniforms.uFoliageSeason=climate
    shader.uniforms.uFarmPlots=plots
    shader.vertexShader = 'uniform float uBladeTime; uniform float uBladeFar; uniform vec2 uFoliageSeason; varying vec2 vValleyBlade;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 anchor = instanceMatrix[3].xyz;
      float cover = 1.0-smoothstep(uBladeFar*.66,uBladeFar,distance(anchor,cameraPosition));
      transformed.y *= cover*(1.-uFoliageSeason.y*.64);
      if (anchor.x > ${pen.west} && anchor.x < ${pen.east} && anchor.z > ${pen.north} && anchor.z < ${pen.south}) {
        transformed.y *= .36 + .22*sin(anchor.x*3.1+anchor.z*4.3)*sin(anchor.z*1.7);
      }
      transformed.x += position.y*position.y*(.25*sin(uBladeTime*1.4+dot(anchor.xz,vec2(.13,.21)))+.10*sin(uBladeTime*2.7+anchor.z));
      vValleyBlade = (instanceMatrix * vec4(transformed,1.)).xz;
    `)
    shader.uniforms.uGranary = granary
    shader.fragmentShader = 'uniform vec2 uGranary,uFoliageSeason,uFarmPlots; varying vec2 vValleyBlade;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      vec2 house = abs(vValleyBlade - vec2(${farmSite.x.toFixed(2)},${farmSite.z.toFixed(2)}));
      if (house.x < ${farmSite.halfDepth.toFixed(2)} && house.y < ${farmSite.halfWidth.toFixed(2)}) discard;
      vec2 barn = abs(vValleyBlade - vec2(${barn.x},${barn.z}));
      if (barn.x < ${barn.w} && barn.y < ${barn.d}) discard;
      vec2 mill = abs(vValleyBlade - vec2(${millSite.x.toFixed(2)},${millSite.z.toFixed(2)}));
      if (mill.x < 3.6 && mill.y < 3.94) discard;
      vec2 granary = abs(vValleyBlade - uGranary);
      if (granary.x < ${(granarySize.width/2+.065).toFixed(3)} && granary.y < ${(granarySize.depth/2+.07).toFixed(3)}) discard;
      ${beds.map((bed,i) => `vec2 bed${i}=abs(vValleyBlade-vec2(${bed.x.toFixed(2)},${bed.z.toFixed(2)}));
      if (${bed.district===undefined?'':`uFarmPlots[${bed.district}]>.5 && `}bed${i}.x < ${(bed.width/2-.05).toFixed(3)} && bed${i}.y < ${(bed.depth/2-.08).toFixed(3)}) discard;`).join('\n')}
      ${[...regionFarms,cave,observatory].map((site,i)=>`vec2 floor${i}=abs(vValleyBlade-vec2(${site.x.toFixed(2)},${site.z.toFixed(2)}));
      if (floor${i}.x<${i===2?'2.85':'3.43'} && floor${i}.y<${i===2?'4.62':'2.74'}) discard;`).join('\n')}
    `).replace('#include <color_fragment>',`
    #include <color_fragment>
      diffuseColor.rgb *= mix(vec3(1.),vec3(1.34,.92,.49),uFoliageSeason.x);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.46,.48,.43),uFoliageSeason.y*.74);
    `).replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;')
  }
  m.customProgramCacheKey = () => 'meadow-blade-ribbons'
  return m
}

function floweringStems(bells: boolean) {
  const s=new Surface(), random=generator(bells?198:572)
  const up = new THREE.Vector3(0,1,0), green=new THREE.Color(0x779050)
  const petals=new THREE.Color(bells?0x9982ca:0xf4eed6), heart=new THREE.Color(0xe4b84b)
  function tri(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,tint:THREE.Color) {
    const first=s.positions.length/3
    for (const p of [a,b,c]) {
      s.point(p,up,0,0,1)
      const last=s.colors.length-3
      s.colors[last]=tint.r;s.colors[last+1]=tint.g;s.colors[last+2]=tint.b
    }
    s.indices.push(first,first+1,first+2)
  }
  for(let stem=0;stem<4;stem++) {
    const x=(random()-.5)*.49,z=(random()-.5)*.46, height=.28+random()*.29
    const root=new THREE.Vector3(x,0,z)
    const tip=new THREE.Vector3(x+(random()-.5)*.17,height,z+(random()-.5)*.13)
    tri(root.clone().add(new THREE.Vector3(-.011,0,0)),root.clone().add(new THREE.Vector3(.011,0,0)),tip,green)
    for(let i=0;i<3;i++) {
      const mid=root.clone().lerp(tip,.2+i*.19), a=random()*TAU
      const end=mid.clone().add(new THREE.Vector3(Math.cos(a)*.12,.065,Math.sin(a)*.12))
      tri(mid,mid.clone().lerp(end,.53).add(new THREE.Vector3(-.022,.023,.022)),end,green)
    }
    const heads=bells ? 4 : 2
    for(let h=0;h<heads;h++) {
      const a=random()*TAU,lateral=bells?.045:.076*h
      const center=tip.clone().add(new THREE.Vector3(Math.cos(a)*lateral,-.035*h,Math.sin(a)*lateral))
      for(let j=0;j<5;j++) {
        const theta=TAU*j/5
        const side=new THREE.Vector3(-Math.sin(theta),0,Math.cos(theta))
        const outer=center.clone().add(new THREE.Vector3(Math.cos(theta)*.04,bells?-.045:.010,Math.sin(theta)*.04))
        tri(center,outer.clone().addScaledVector(side,-.017),outer.clone().addScaledVector(side,.017),petals)
      }
      if(!bells) tri(center.clone().add(new THREE.Vector3(-.014,.005,-.012)),
        center.clone().add(new THREE.Vector3(.017,.005,-.006)),center.clone().add(new THREE.Vector3(.003,.007,.018)),heart)
    }
  }
  return s.geometry()
}

function plantGeometry() {
  const s = new Surface()
  for (let plate = 0; plate < 2; plate++) {
    const a = plate * Math.PI * .5
    const first = s.positions.length / 3
    for (let j = 0; j < 2; j++) {
      for (let k = 0; k < 3; k++) {
        const lateral = k * .5 - .5, fold = k === 1 ? .085 : -.018
        const p = new THREE.Vector3(Math.cos(a) * lateral + Math.sin(a) * fold, j,
          Math.sin(a) * lateral - Math.cos(a) * fold)
        s.point(p, new THREE.Vector3(0, 1, 0), .004 + k * .496, .004 + j * .992, j === 0 ? .66 : 1)
      }
    }
    s.indices.push(first, first + 1, first + 3, first + 1, first + 4, first + 3,
      first + 1, first + 2, first + 4, first + 2, first + 5, first + 4)
  }
  return s.geometry()
}

function foliageMaterial(map: THREE.Texture, time: { value: number }, grass: boolean, cutoff: { value: number }) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: grass ? .34 : .29 })
  m.onBeforeCompile = shader => {
    shader.uniforms.uFloraTime = time
    shader.uniforms.uFloraFar = cutoff
    shader.vertexShader = 'uniform float uFloraTime; uniform float uFloraFar;\n' + shader.vertexShader
    if (grass) {
      shader.vertexShader = 'attribute vec2 atlasOffset;\n' + shader.vertexShader.replace(
        '#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vMapUv + atlasOffset) / vec2(3.0, 2.0);')
    }
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 root = instanceMatrix[3].xyz;
      float breeze = sin(dot(root.xz, vec2(.087, .13)) + uFloraTime * 1.43)
                   + .44 * sin(dot(root.xz, vec2(.31, -.27)) + uFloraTime * 2.12);
      ${grass ? `
        float coverage = 1.0 - smoothstep(uFloraFar*.74, uFloraFar, distance(cameraPosition, root));
        transformed.y *= coverage;
        transformed.x += breeze * .072 * position.y * position.y;
      ` : `
        transformed.x += .006 * breeze * position.y * (.4 + .6 * uv.y);
        transformed.z += .008 * sin(uFloraTime * 1.13 + root.z + position.y) * uv.y;
      `}
    `)
    // Back-lit leaf cutouts transmit diffuse sky light. Keep one outward lighting
    // normal on both faces so turning a tuft never exposes a pitch-black side.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      #ifdef DOUBLE_SIDED
        normal *= faceDirection;
      #endif
    `)
    if (!grass) {
      // Fade needles and leaves when the freely orbiting lens moves into a crown.
      shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
        diffuseColor.a *= smoothstep(2.6, 6.0, length(vViewPosition));
        #include <alphatest_fragment>
      `)
    }
  }
  m.customProgramCacheKey = () => grass ? 'alpine-understory' : 'alpine-canopy'
  return m
}

export function createFlora(seed: number, views: readonly {x:number; z:number; radius:number; pitch:number; yaw:number}[] = []) {
  const group = new THREE.Group()
  group.name = 'Valley vegetation'
  const r = generator(seed ^ 0x91235)
  const time = { value: 0 }, cutoff = { value: 82 }
  const loader = new THREE.TextureLoader()
  const load = (name: string) => {
    const tex = loader.load('/assets/flora/' + name + '.webp')
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }
  const barkMap = load('bark')
  barkMap.wrapS = barkMap.wrapT = THREE.RepeatWrapping
  const wood = new THREE.MeshLambertMaterial({ map: barkMap, vertexColors: true, color: 0xcac1a3 })
  const needles=foliageMaterial(load('fir'),time,false,cutoff)
  needles.alphaTest=.26
  needles.alphaToCoverage=true
  needles.emissiveMap=needles.map
  needles.emissive.setHex(0x646e53)
  needles.emissiveIntensity=.25
  const matureFir = foliageMaterial(load('fir-volume'), time, false, cutoff)
  const thinFir = foliageMaterial(load('larch-volume'), time, false, cutoff)
  const youngFir = foliageMaterial(load('young-fir'), time, false, cutoff)
  const broadleaf = foliageMaterial(load('wild-broadleaf'), time, false, cutoff)
  for (const material of [matureFir, thinFir, youngFir, broadleaf]) {
    material.alphaTest = .30
    material.alphaToCoverage = true
    material.emissiveMap = material.map
    material.emissive.setHex(0x9ba599)
    material.emissiveIntensity = .16
  }
  const farMats=new Map([matureFir,thinFir,youngFir,broadleaf].map(m=>[m,facingMaterial(m)]))
  const ash = foliageMaterial(load('ash'), time, false, cutoff)
  const herbs = foliageMaterial(load('understory'), time, true, cutoff)
  const granary = {value:new THREE.Vector2(1000,1000)}
  const climate={value:new THREE.Vector2()}, plots={value:new THREE.Vector2()}
  const bladeMat = bladeMaterial(time, cutoff, granary, climate, plots)
  for (const [material,colorShift] of [
    [needles,.18],[matureFir,.16],[thinFir,.63],[youngFir,.32],[broadleaf,1],[ash,1],[herbs,.65],
    ...Array.from(farMats,([source,far])=>[far,source===broadleaf?1:source===thinFir?.65:.20] as const),
  ] as const) {
    const compile=material.onBeforeCompile
    const cacheKey=material.customProgramCacheKey()
    material.onBeforeCompile=(shader,renderer)=>{
      compile.call(material,shader,renderer)
      if(shader.uniforms.uFoliageSeason)return
      shader.uniforms.uFoliageSeason=climate
      shader.fragmentShader='uniform vec2 uFoliageSeason;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
        diffuseColor.rgb *= mix(vec3(1.),vec3(1.71,.80,.36),uFoliageSeason.x*${colorShift.toFixed(3)});
        float cap=smoothstep(.57,.98,vMapUv.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.53,.58),uFoliageSeason.y*(.14+.48*cap));
        diffuseColor.a*=1.-uFoliageSeason.y*${(colorShift*.34).toFixed(3)}*(1.-.55*cap);
        #include <alphatest_fragment>`)
    }
    material.customProgramCacheKey=()=>cacheKey+' season '+colorShift
  }
  const patches: { mesh: THREE.InstancedMesh; total: number; herb: boolean }[] = []
  const treeBands: {
    near: THREE.InstancedMesh; far: THREE.InstancedMesh; points: Placement[]
    matrices: Float32Array; tints: Float32Array; nearFlags: Uint8Array; budget?:number; extra?:THREE.InstancedMesh
  }[] = []
  const lastEye = new THREE.Vector3(Infinity, Infinity, Infinity)
  const lastDirection=new THREE.Vector3(), direction=new THREE.Vector3()
  const viewFrustum=new THREE.Frustum(), clipFromWorld=new THREE.Matrix4()
  const treeBounds=new THREE.Sphere(new THREE.Vector3(),1)
  let tier: Quality = 'medium'
  const transform = new THREE.Object3D()
  const tint = new THREE.Color()
  const normal = new THREE.Vector3(), up = new THREE.Vector3(0,1,0), yaw = new THREE.Quaternion()

  function batch(g: THREE.BufferGeometry, mat: THREE.Material, points: Placement[], label: string,
    isHerb = false, aspect = 1, speciesTint = 0xffffff, farGeometry?: THREE.BufferGeometry, farMat=mat) {
    if (!points.length) return
    const mesh = new THREE.InstancedMesh(g, mat, points.length)
    mesh.name = label
    mesh.castShadow = !isHerb
    mesh.receiveShadow = true
    points.forEach((p, index) => {
      transform.rotation.set(0, p.angle, 0)
      if (p.slopeX !== undefined && p.slopeZ !== undefined) {
        normal.set(-p.slopeX,1,-p.slopeZ).normalize()
        transform.quaternion.setFromUnitVectors(up,normal).multiply(yaw.setFromAxisAngle(up,p.angle))
      }
      transform.position.set(p.x, p.y, p.z)
      const width = p.tile !== undefined ? (p.tile === 3 ? 1.8 : p.tile === 2 ? .98 : 1.48) : aspect
      const size = isHerb && (isFarmGroundCleared(p.x,p.z) || isMillGroundCleared(p.x,p.z) || barnGroundClear(p.x,p.z)) ? .0001 : p.size
      transform.scale.set(size * width, size, size * width)
      transform.updateMatrix()
      mesh.setMatrixAt(index, transform.matrix)
      tint.setHex(p.color ?? speciesTint).multiplyScalar(p.tone)
      mesh.setColorAt(index, tint)
    })
    mesh.computeBoundingSphere()
    group.add(mesh)
    if (farGeometry && mesh.instanceColor) {
      const far = new THREE.InstancedMesh(farGeometry, farMat, points.length)
      far.name = label + ' at distance'
      far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceColor.array), 3)
      far.boundingSphere = mesh.boundingSphere?.clone() ?? null
      far.castShadow = true
      // The display card turns toward the observer while its shadow proxy stays
      // fixed. Sampling that proxy on the turning card bisects the crown.
      far.receiveShadow = farMat === mat
      far.count = 0
      group.add(far)
      treeBands.push({near: mesh, far, points, matrices: new Float32Array(mesh.instanceMatrix.array),
        tints: new Float32Array(mesh.instanceColor.array), nearFlags: new Uint8Array(points.length)})
    } else patches.push({ mesh, total: points.length, herb: isHerb })
    return mesh
  }

  const species: Species[] = ['fir', 'larch', 'ash', 'aspen']
  const places: Placement[][] = Array.from({ length: 8 }, () => [])
  const put = (x: number, z: number, size: number): Placement => ({
    x, y: heightAt(x, z) - .035, z, size, angle: r() * TAU, tone: .80 + r() * .34,
  })
  // Jitter forest points before sorting into species so quality changes thin every stand evenly.
  const candidates: { x: number; z: number; rank: number }[] = []
  const openings = views.map(v=>{
    const reach = v.radius*Math.cos(v.pitch)
    return { x:v.x+Math.sin(v.yaw)*reach, z:v.z+Math.cos(v.yaw)*reach,
      dx:-Math.sin(v.yaw), dz:-Math.cos(v.yaw), length:Math.min(15,reach*.45) }
  })
  const canopyClear = (x:number,z:number) => openings.every(v=>{
    const along=THREE.MathUtils.clamp((x-v.x)*v.dx+(z-v.z)*v.dz,0,v.length)
    return Math.hypot(x-v.x-v.dx*along,z-v.z-v.dz*along)>6.7
  })
  for (let z = -185; z < 119; z += 5.2) {
    for (let x = -118; x < 119; x += 5.2) {
      candidates.push({ x: x + r() * 4.8, z: z + r() * 4.8, rank: r() })
    }
  }
  candidates.sort((a, b) => a.rank - b.rank)
  for (const { x, z } of candidates) {
    const edge = riverDistance(x, z)
    if (edge < 1.8 || pathDistance(x, z) < 2.1) continue
    const range=Math.hypot(x,Math.max(z,z < -82 ? -82 - (Math.abs(z + 132) * .22) : z))
    const rim = THREE.MathUtils.smoothstep(range, 83, 106)
    if(range>106)continue
    if (r() < rim*.79 || Math.hypot(heightAt(x+1,z)-heightAt(x-1,z),heightAt(x,z+1)-heightAt(x,z-1))>2) continue
    if (!canopyClear(x,z)) continue
    const density = forestDensity(x, z)
    if (r() > Math.pow(density, 1.45) * .91) continue
    const roll = r()
    const bank = edge < 11
    const idx = bank ? (roll < .45 ? 3 : roll < .67 ? 2 : roll < .88 ? 0 : 1)
      : roll < .54 ? 0 : roll < .78 ? 1 : roll < .91 ? 2 : 3
    const size = (.59 + r() ** .65 * .63) * (density > .62 ? 1.08 : .90) * (1-rim*.45)
    places[idx * 2 + Math.floor(r() * 2)].push(put(x, z, size))
  }
  const southern = generator(seed ^ 0x739ab)
  for (let z0=80;z0<224;z0+=5.8) for (let x0=-78;x0<132;x0+=5.8) {
    const x=x0+southern()*5.4,z=z0+southern()*5.4,edge=riverDistance(x,z)
    if (edge<2 || pathDistance(x,z)<2.2 || !canopyClear(x,z) ||
      Math.hypot(heightAt(x+1,z)-heightAt(x-1,z),heightAt(x,z+1)-heightAt(x,z-1))>2.3) continue
    const stock=forestDensity(x,z)
    if(southern() > .88*stock**1.3) continue
    const kind = southern() < (edge<12?.56:.16) ? 6+Number(southern()>.5) : Math.floor(southern()*5)
    places[kind].push({x,z,y:heightAt(x,z)-.04,size:.57+southern()*.63,angle:southern()*TAU,tone:.79+southern()*.32})
  }
  for (let i = 0; i < places.length; i++) {
    const name = species[i >> 1]
    if (name === 'fir' || name === 'larch' || i===5 || name==='aspen') {
      const scannedLeaf = name === 'ash' || name==='aspen'
      const sparse = i === 3, young = i === 1 || i===2
      const h = scannedLeaf ? (i%2 ? 9.2 : 7.7) : sparse ? 12.5 : young ? 9.6 : 12.6
      const width = scannedLeaf ? h*1.24 : sparse ? 7.1 : young ? 7.0 : 8.7
      const mat = scannedLeaf ? broadleaf : sparse ? thinFir : young ? youngFir : matureFir
      const near=batch(treeVolume(h,width), mat, places[i], name + ' crown volume', false,
        i%2 ? 1.04 : .98, scannedLeaf ? 0xf2f2c5 : name === 'larch' ? 0xf6e8c1 : 0xe2efdc, treeVolume(h,width,true),farMats.get(mat))
      if(near && scannedLeaf) near.receiveShadow=false
      if(near && !scannedLeaf) {
        const band=treeBands[treeBands.length-1]
        const scanLoader=new THREE.FileLoader().setResponseType('json')
        scanLoader.load('/assets/flora/spruce-'+i%2+'.json',result=>{
          const mesh=scannedBoughs(result as unknown as SpruceScan,h,width,211+i)
          near.geometry.dispose()
          near.geometry=mesh.leaves
          near.material=needles
          const trunk=new THREE.InstancedMesh(mesh.wood,wood,places[i].length)
          trunk.instanceMatrix=near.instanceMatrix
          trunk.boundingSphere=near.boundingSphere
          trunk.castShadow=trunk.receiveShadow=true
          trunk.count=near.count
          trunk.visible=near.visible
          trunk.name=name+' scanned timber'
          band.extra=trunk
          group.add(trunk)
        })
      }
      continue
    }
    const g = ashShape(i % 2)
    batch(g.bark, wood, places[i], name + ' trunks', false, 1, 0xffffff, distantTree(g.bark, false))
    const leaf = ash
    const color = 0xf8f5d6
    batch(g.leaves, leaf, places[i], name + ' boughs', false, 1, color, distantTree(g.leaves, true))
  }

  const bushes: Placement[] = []
  for (let cz = -2; cz < 2; cz++) {
    for (let cx = -2; cx < 2; cx++) {
      const points: Placement[] = []
      const atlasOffsets: number[] = []
      for (let i = 0; i < 2450; i++) {
        const x = (cx + r()) * 42, z = (cz + r()) * 42
        const edge = riverDistance(x, z)
        if (edge < -.14 || pathDistance(x, z) < 1.0 + r() * .53 || isMillGroundCleared(x,z)) continue
        const forest = forestDensity(x, z)
        const patch = Math.sin(.18 * x + Math.cos(z * .13) * 1.6) * Math.cos(.20 * z - Math.sin(x * .08))
        const damp = edge < 1.1 + (patch + 1) * 1.3
        if (r() > .60 + .27 * patch + (damp ? .21 : 0) - .26 * forest) continue
        let type = 0, height = .33 + .40 * r()
        if (damp) { type = 2; height *= 1.75 }
        else if (forest > .59 && r() < .32) { type = 3; height = .43 + .51 * r() }
        else if (patch > .25 && r() < .27) { type = Math.sin(.1 * x + .19 * z) > .3 ? 4 : 5 }
        else if (patch < -.16 || (edge < 4.8 && r() < .63)) { type = 1 }
        if (type !== 3 || r() < .65) continue
        const p = put(x,z,height * (type === 3 ? .85 : 1.13))
        p.tone = .83 + r() * .32
        p.tile = type
        if (!isFieldGround(x,z)) {
          points.push(p)
          atlasOffsets.push(type % 3, 1 - Math.floor(type / 3))
        }
        if (i % 95 === 0 && forest > .18 && edge > 1.6) bushes.push(put(x, z, .13 + r() * .18))
      }
      const g = plantGeometry()
      g.setAttribute('atlasOffset', new THREE.InstancedBufferAttribute(new Float32Array(atlasOffsets), 2))
      batch(g, herbs, points, 'understory ' + cx + ',' + cz, true)
    }
  }
  const shrub = ashShape(17)
  batch(shrub.bark, wood, bushes, 'hazel stems', false, 1.29)
  batch(shrub.leaves, ash, bushes, 'hazel coppice', false, 1.29, 0xcfd29c)

  const blades = meadowBlades()
  const distantBlades=blades.clone()
  const bladeIndices:number[]=[]
  for(let i=0;i<blades.attributes.position.count;i+=5)bladeIndices.push(i,i+1,i+4)
  distantBlades.setIndex(bladeIndices)
  const grassTiles=new Set<THREE.InstancedMesh>()
  const verdant = new THREE.Color(0x8eaa69), golden = new THREE.Color(0xbab97e)
  const woodland = new THREE.Color(0x7d985c), mixGrass = new THREE.Color()
  const grassRows = [-5,-4,-3,-2,-1,0,1,2,3,4,-6,-7,-8,-9,-10,-11,5,6,7,8,9,10,11,12]
  for (const gz of grassRows) for (let gx = gz>4?-4:-5; gx < (gz>4?7:5); gx++) {
    const grass: Placement[] = []
    const count = gz < -5 ? 290 : 535
    for (let j=0; j<count; j++) {
      const x = (gx+r())*17, z = (gz+r())*17, edge=riverDistance(x,z)
      if (edge < -.08 || pathDistance(x,z) < 1.0+r()*.54) continue
      const forest = forestDensity(x,z)
      const patch = .5+.5*Math.sin(.12*x+Math.sin(z*.09)*2.1)*Math.cos(.15*z+Math.sin(x*.17))
      if (r() < .11+.18*forest + .09*patch) continue
      const dry = (.12+.66*patch) * (edge<2?.45:1)
      const p=put(x,z,(.71+patch*.62+r()*.32)*(edge<2.8?1.56:1))
      p.slopeX=heightAt(x+.5,z)-heightAt(x-.5,z)
      p.slopeZ=heightAt(x,z+.5)-heightAt(x,z-.5)
      p.color=mixGrass.copy(verdant).lerp(golden,dry).lerp(woodland,forest*.63).getHex()
      p.tone=.83+r()*.28
      grass.push(p)
    }
    const tileMesh=batch(blades,bladeMat,grass,'meadow blades '+gx+','+gz,true)
    if(tileMesh)grassTiles.add(tileMesh)
  }
  const flowerBeds:Placement[][]=Array.from({length:32},()=>[])
  for(let i=0;i<415;i++) {
    const x=(r()-.5)*157, z=(r()-.5)*157
    if(forestDensity(x,z)>.74||riverDistance(x,z)<.7||pathDistance(x,z)<1.9) continue
    const count=Math.floor(11+r()*31), kind=r()<.42?1:0
    for(let j=0;j<count;j++) {
      const a=r()*TAU, reach=r()**.7*2.7
      const px=x+Math.sin(a)*reach,pz=z+Math.cos(a)*reach
      if(riverDistance(px,pz)<.56||pathDistance(px,pz)<1.25)continue
      const p=put(px,pz,.72+r()*.59)
      p.tone=.90+r()*.23
      const tile=(Math.floor((pz+84)/42)*4+Math.floor((px+84)/42))*2
      if (!isFieldGround(px,pz)) flowerBeds[tile+kind].push(p)
    }
  }
  const flowerMeshes=[floweringStems(false),floweringStems(true)]
  flowerBeds.forEach((pts,i)=>batch(flowerMeshes[i%2],bladeMat,pts,i%2?'harebell drifts':'oxeye daisies',true))
  const reeds:Placement[]=[]
  for(let patch=0;patch<48;patch++){
    const side=r()<.5?-1:1, z0=-93-r()*75, band=.4+r()*.9
    for(let i=0;i<8;i++){
      const z=z0+(r()-.5)*3.2
      if(side>0&&Math.abs(z-tarn.z)<2.9)continue
      const x=riverCenter(z)+side*(riverWidth(z)+band+(r()-.5)*1.13)
      const plant=put(x,z,.60+r()*.48)
      plant.tile=2
      reeds.push(plant)
    }
  }
  const reedGeometry=plantGeometry()
  reedGeometry.setAttribute('atlasOffset',new THREE.InstancedBufferAttribute(
    new Float32Array(reeds.flatMap(()=>[2,1])),2))
  batch(reedGeometry,herbs,reeds,'Upper shore sedges',true)

  for(const [index,point] of [tarn,overlook].entries()){
    const flowers:Placement[]=[]
    for(let i=0;i<132;i++){
      const x=point.x+(r()-.5)*15,z=point.z+(r()-.5)*13
      if(riverDistance(x,z)<.62||pathDistance(x,z)<1.22||Math.hypot(x-point.x,z-point.z)<2)continue
      flowers.push(put(x,z,.58+r()*.62))
    }
    batch(flowerMeshes[index],bladeMat,flowers,'Northern trail flowers',true)
  }
  for(const [index,point] of [regionFarms[0],regionFarms[1],cave].entries()){
    const flowers:Placement[]=[]
    for(let i=0;i<250;i++){
      const a=southern()*TAU,d=5.1+southern()**.63*18.6
      const x=point.x+Math.cos(a)*d,z=point.z+Math.sin(a)*d*.82
      if(pathDistance(x,z)<1.42||isFieldGround(x,z)||riverDistance(x,z)<.62)continue
      if (Math.sin(x*.72+z*.91)<-.43)continue
      flowers.push({x,z,y:heightAt(x,z)-.028,size:.57+southern()*.74,angle:southern()*TAU,tone:.86+southern()*.21})
    }
    batch(flowerMeshes[index%2],bladeMat,flowers,'Lower valley flowers',true)
  }
  for (let tile=0;tile<4;tile++){
    const rushes:Placement[]=[]
    for(let i=0;i<110;i++){
      const z=83+tile*33+southern()*32.8,s=southern()<.54?1:-1
      if(Math.abs(z-116)<4.0)continue
      const x=riverCenter(z)+s*(riverWidth(z)-.16+southern()*1.34)
      if(pathDistance(x,z)<1.3)continue
      rushes.push({x,z,y:heightAt(x,z)-.048,size:.65+southern()*.75,angle:southern()*TAU,tone:.73+southern()*.24})
    }
    const geom=plantGeometry()
    geom.setAttribute('atlasOffset',new THREE.InstancedBufferAttribute(new Float32Array(rushes.flatMap(()=>[2,1])),2))
    batch(geom,herbs,rushes,'Lower shore sedges',true)
  }
  const groundTints=new WeakMap<THREE.InstancedMesh,Float32Array>()

  function setQuality(q: Quality) {
    tier = q
    lastEye.setScalar(Infinity)
    cutoff.value = q === 'low' ? 64 : q === 'medium' ? 88 : 116
    for (const { mesh, total, herb } of patches) {
      const ratio = herb ? (q === 'low' ? .69 : q === 'medium' ? .85 : 1)
        : (q === 'low' ? .77 : q === 'medium' ? .91 : 1)
      mesh.count = Math.ceil(total * ratio)
    }
  }
  setQuality('medium')
  return {
    group, setQuality,
    setClimate(autumn:number,snow:number) {climate.value.set(autumn,snow)},
    setPlots(larch:boolean,ridge:boolean) {plots.value.set(Number(larch),Number(ridge))},
    setGranary(site: GranarySite | undefined) {
      granary.value.set(site?.x??1000,site?.z??1000)
    },
    setGroundOcclusion(tex:THREE.DataTexture) {
      // The baked contact mask is static. Sample it at each plant root once.
      const {data,width,height}=tex.image
      for(const {mesh,herb,total} of patches) {
        if(!herb || !mesh.instanceColor)continue
        let base=groundTints.get(mesh)
        if(!base){base=new Float32Array(mesh.instanceColor.array);groundTints.set(mesh,base)}
        for(let i=0;i<total;i++) {
          const xx=THREE.MathUtils.clamp(Math.floor((mesh.instanceMatrix.array[i*16+12]/occlusionSpan+.5)*width),0,width-1)
          const zz=THREE.MathUtils.clamp(Math.floor(((mesh.instanceMatrix.array[i*16+14]+occlusionNorthOffset)/occlusionSpan+.5)*height),0,height-1)
          const shade=.37+.63*Number(data[(zz*width+xx)*4])/255
          for(let k=0;k<3;k++)mesh.instanceColor.array[i*3+k]=base[i*3+k]*shade
        }
        mesh.instanceColor.needsUpdate=true
      }
    },
    resetLod() {
      lastEye.setScalar(Infinity)
      for (const band of treeBands) {
        band.nearFlags.fill(0)
        band.budget=undefined
        band.near.count=band.far.count=0
      }
    },
    footprints:places.flatMap((stand,idx)=>stand.map(p=>({x:p.x,z:p.z,radius:p.size*(idx>3?3.2:2.9),height:p.size*(idx>3?8.7:12.3)}))),
    update(seconds: number, camera: THREE.Camera,shadow:THREE.Vector3,shadowRadius:number) {
      time.value = seconds
      camera.getWorldDirection(direction)
      if (lastEye.distanceToSquared(camera.position) < 1.5&&lastDirection.dot(direction)>.9986) return
      lastEye.copy(camera.position)
      lastDirection.copy(direction)
      viewFrustum.setFromProjectionMatrix(clipFromWorld.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      const threshold = tier === 'low' ? 25 : tier === 'medium' ? 32 : 41
      const density = tier === 'low' ? .77 : tier === 'medium' ? .91 : 1
      const shadeDistance=(shadowRadius*1.43+21)**2
      for (const band of treeBands) {
        const total = Math.ceil(band.points.length * density)
        let changed = band.budget!==total
        band.budget=total
        for (let i = 0; i < total; i++) {
          const p = band.points[i], range = threshold + (band.nearFlags[i]===1 ? 2 : -2)
          const dist = (p.x-lastEye.x)**2 + (p.y+5-lastEye.y)**2 + (p.z-lastEye.z)**2
          let next = dist < range ** 2 ? 1 : 0
          // Keep the trees that can still cast into the moving shadow volume.
          if((p.x-shadow.x)**2+(p.z-shadow.z)**2>shadeDistance) {
            treeBounds.center.set(p.x,p.y+p.size*5.2,p.z)
            treeBounds.radius=p.size*9.1+4.8
            if(!viewFrustum.intersectsSphere(treeBounds))next=2
          }
          changed ||= next !== band.nearFlags[i]
          band.nearFlags[i] = next
        }
        if (!changed && band.far.count > 0) continue
        band.near.count = band.far.count = 0
        for (let i = 0; i < total; i++) {
          if(band.nearFlags[i]===2)continue
          const mesh = band.nearFlags[i]===1 ? band.near : band.far
          const j = mesh.count++
          for (let k = 0; k < 16; k++) mesh.instanceMatrix.array[j*16+k] = band.matrices[i*16+k]
          for (let k = 0; k < 3; k++) mesh.instanceColor!.array[j*3+k] = band.tints[i*3+k]
        }
        for (const mesh of [band.near, band.far]) {
          mesh.instanceMatrix.needsUpdate = true
          mesh.instanceColor!.needsUpdate = true
          mesh.visible = mesh.count > 0
        }
        if(band.extra) { band.extra.count=band.near.count; band.extra.visible=band.near.visible }
      }
      // Grass tiles beyond the fade radius contribute no coverage or draw calls.
      for (const { mesh, herb } of patches) {
        if (herb && mesh.boundingSphere) {
          const d=mesh.boundingSphere.center.distanceTo(camera.position)
          mesh.visible=d-mesh.boundingSphere.radius<cutoff.value
          if(grassTiles.has(mesh))mesh.geometry=d<(tier==='low'?22:tier==='medium'?30:40)?blades:distantBlades
        }
      }
    },
  }
}
