import * as THREE from 'three'
import { forestDensity, heightAt, pathDistance, riverDistance } from './land'

type Quality = 'low' | 'medium' | 'ultra'
type Species = 'fir' | 'larch' | 'ash' | 'aspen'
type Random = () => number
type Placement = { x: number; y: number; z: number; size: number; angle: number; tone: number; tile?: number }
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

function treeShape(species: Species, variant: number) {
  const r = generator(551 + variant * 2909 + species.charCodeAt(0) * 3392)
  const bark = new Surface(), needles = new Surface()
  const conifer = species === 'fir' || species === 'larch'
  const h = conifer ? 11.6 + r() * 1.8 : 8.6 + r() * 2.4
  const root = new THREE.Vector3(0, -.16, 0)
  const lean = new THREE.Vector3((r() - .5) * .68, h, (r() - .5) * .68)
  const center = (y: number) => new THREE.Vector3(lean.x * (y / h) ** 2, y, lean.z * y / h)
  let previous = root
  for (let i = 1; i <= 5; i++) {
    const next = center(h * i / 5)
    const radius = conifer ? .29 : .34
    limb(bark, previous, next, radius * (1 - (i - 1) / 5) ** .82, Math.max(.018, radius * (1 - i / 5) ** .82), 8)
    previous = next
  }

  if (conifer) {
    const larch = species === 'larch'
    const start = larch ? .25 : .13 + r() * .07
    const count = larch ? 11 : 13
    for (let i = 0; i < count; i++) {
      const tier = i / count
      const y = h * (start + (1 - start) * tier)
      const radius = h * (larch ? .29 : .255) * (1 - tier) ** .68 * (.86 + .14 * Math.sin(Math.PI * tier))
      const branches = Math.round(7.5 - tier * 3 + r() * 2)
      const phase = r() * TAU
      for (let j = 0; j < branches; j++) {
        const angle = phase + TAU * (j + r() * .47) / branches
        const reach = radius * (.73 + r() * .43)
        const origin = center(y + (r() - .5) * h * .032)
        const upward = reach * (tier * .47 + (larch ? .11 : -.16) + r() * .20)
        const sag = reach * (.12 + (1 - tier) * .11)
        spray(needles, origin, angle, reach, reach * (.24 + r() * .15), upward, sag,
          (r() - .5) * .72, .78 + r() * .21 + tier * .1)
        if (tier < .57 && j % 2 === 0) {
          const elbow = origin.clone().add(new THREE.Vector3(Math.cos(angle) * reach * .64, upward * .56 - sag, Math.sin(angle) * reach * .64))
          limb(bark, origin, elbow, .052 * (1 - tier), .009, 4)
        }
      }
    }
    for (let j = 0; j < 5; j++) spray(needles, center(h * .89), j * TAU / 5, .42, .24, h * .115, .05, .2, 1.15)
    // Dead limbs below old spruce crowns provide scale and keep the bole visible.
    for (let j = 0; j < 6; j++) {
      const a = r() * TAU, y = h * (.09 + .22 * r()), reach = .55 + r()
      limb(bark, center(y), new THREE.Vector3(Math.cos(a) * reach, y + .34, Math.sin(a) * reach), .075, .014, 4)
    }
  } else {
    const tall = species === 'aspen'
    for (let j = 0; j < 23; j++) {
      const t = j / 23
      const a = (j * 2.39996 + r() * .94)
      const origin = center(h * (.25 + t * .70))
      const reach = (tall ? 2.7 : 3.5) * (.36 + .76 * Math.sin((t * .76 + .20) * Math.PI)) * (.68 + r() * .43)
      const elbow = origin.clone().add(new THREE.Vector3(Math.cos(a) * reach * .52, .6 + r() * 1.0, Math.sin(a) * reach * .52))
      const end = elbow.clone().add(new THREE.Vector3(Math.cos(a + .28) * reach * .46, .32 + r() * 1.02, Math.sin(a + .28) * reach * .46))
      limb(bark, origin, elbow, .096 * (1 - t * .64), .055, 5)
      limb(bark, elbow, end, .057, .018, 4)
      for (let k = 0; k < 5; k++) {
        const f = k / 5
        const twig = elbow.clone().lerp(end, f)
        const yaw = a + (k % 2 ? 1 : -1) * (1.1 - f * .62) + (r() - .5)
        const len = 1.16 + r() * .76
        spray(needles, twig, yaw, len, len * (.33 + r() * .12), len * (.19 + r() * .70),
          len * .11, (r() - .5) * 1.8, .83 + r() * .30)
      }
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
function firVolume(sparse: boolean) {
  const s = new Surface()
  const h = sparse ? 13 : 14, width = sparse ? 6.7 : 6.55
  for (let axis = 0; axis < 2; axis++) {
    for (let layer = 0; layer < 7; layer++) {
      const depth = ((layer + .5) / 7 - .5) * width
      const first = s.positions.length / 3
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const lateral = (i - .5) * width
        const p = new THREE.Vector3(axis ? lateral : depth, j*h - .13, axis ? depth : -lateral)
        const n = new THREE.Vector3(p.x*.095, 1, p.z*.095).normalize()
        s.point(p, n, (layer + .002 + i*.996)/7, (1-axis + .002 + j*.996)/2, 1)
      }
      s.indices.push(first, first+1, first+2, first+1, first+3, first+2)
    }
  }
  return s.geometry()
}

function meadowBlades() {
  const s = new Surface(), random = generator(7136)
  for (let blade = 0; blade < 27; blade++) {
    const yaw = random()*TAU, width = .025 + random()*.031, h = .18 + random()*.39
    const x = (random()-.5)*1.61, z = (random()-.5)*1.61
    const a = new THREE.Vector3(Math.cos(yaw)*width,0,Math.sin(yaw)*width)
    const lean = new THREE.Vector3(Math.sin(yaw)*h*.41,0,-Math.cos(yaw)*h*.41)
    const root = new THREE.Vector3(x,0,z), tip = root.clone().add(lean)
    tip.y = h
    const n = new THREE.Vector3(.26*Math.sin(yaw),1,.26*Math.cos(yaw)).normalize()
    const first = s.point(root.clone().sub(a),n,0,0,.68)
    s.point(root.clone().add(a),n,1,0,.68)
    s.point(tip,n,.5,1,1.20)
    s.indices.push(first, first+1, first+2)
  }
  return s.geometry()
}

function bladeMaterial(time: {value:number}, limit: {value:number}) {
  const m = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
  m.onBeforeCompile = shader => {
    shader.uniforms.uBladeTime = time
    shader.uniforms.uBladeFar = limit
    shader.vertexShader = 'uniform float uBladeTime; uniform float uBladeFar;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 anchor = instanceMatrix[3].xyz;
      float cover = 1.0-smoothstep(uBladeFar*.66,uBladeFar,distance(anchor,cameraPosition));
      transformed.y *= cover;
      transformed.x += position.y*position.y*(.25*sin(uBladeTime*1.4+dot(anchor.xz,vec2(.13,.21)))+.10*sin(uBladeTime*2.7+anchor.z));
    `)
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;')
  }
  m.customProgramCacheKey = () => 'meadow-blade-ribbons'
  return m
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
  }
  m.customProgramCacheKey = () => grass ? 'alpine-understory' : 'alpine-canopy'
  return m
}

export function createFlora(seed: number) {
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
  const matureFir = foliageMaterial(load('fir-volume'), time, false, cutoff)
  const thinFir = foliageMaterial(load('larch-volume'), time, false, cutoff)
  for (const material of [matureFir, thinFir]) {
    material.alphaTest = .115
    material.emissiveMap = material.map
    material.emissive.setHex(0x9ba599)
    material.emissiveIntensity = .60
  }
  const ash = foliageMaterial(load('ash'), time, false, cutoff)
  const aspen = foliageMaterial(load('aspen'), time, false, cutoff)
  const herbs = foliageMaterial(load('understory'), time, true, cutoff)
  const bladeMat = bladeMaterial(time, cutoff)
  const patches: { mesh: THREE.InstancedMesh; total: number; herb: boolean }[] = []
  const treeBands: {
    near: THREE.InstancedMesh; far: THREE.InstancedMesh; points: Placement[]
    matrices: Float32Array; tints: Float32Array; nearFlags: Uint8Array
  }[] = []
  const lastEye = new THREE.Vector3(Infinity, Infinity, Infinity)
  let tier: Quality = 'medium'
  const transform = new THREE.Object3D()
  const tint = new THREE.Color()

  function batch(g: THREE.BufferGeometry, mat: THREE.Material, points: Placement[], label: string,
    isHerb = false, aspect = 1, speciesTint = 0xffffff, farGeometry?: THREE.BufferGeometry) {
    if (!points.length) return
    const mesh = new THREE.InstancedMesh(g, mat, points.length)
    mesh.name = label
    mesh.castShadow = !isHerb
    mesh.receiveShadow = true
    points.forEach((p, index) => {
      transform.rotation.set(0, p.angle, 0)
      transform.position.set(p.x, p.y, p.z)
      const width = isHerb ? (p.tile === 3 ? 1.8 : p.tile === 2 ? .98 : 1.48) : aspect
      transform.scale.set(p.size * width, p.size, p.size * width)
      transform.updateMatrix()
      mesh.setMatrixAt(index, transform.matrix)
      tint.setHex(speciesTint).multiplyScalar(p.tone)
      mesh.setColorAt(index, tint)
    })
    mesh.computeBoundingSphere()
    group.add(mesh)
    if (farGeometry && mesh.instanceColor) {
      const far = new THREE.InstancedMesh(farGeometry, mat, points.length)
      far.name = label + ' at distance'
      far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceColor.array), 3)
      far.boundingSphere = mesh.boundingSphere?.clone() ?? null
      far.castShadow = far.receiveShadow = true
      far.count = 0
      group.add(far)
      treeBands.push({near: mesh, far, points, matrices: new Float32Array(mesh.instanceMatrix.array),
        tints: new Float32Array(mesh.instanceColor.array), nearFlags: new Uint8Array(points.length)})
    } else patches.push({ mesh, total: points.length, herb: isHerb })
  }

  const species: Species[] = ['fir', 'larch', 'ash', 'aspen']
  const places: Placement[][] = Array.from({ length: 8 }, () => [])
  const put = (x: number, z: number, size: number): Placement => ({
    x, y: heightAt(x, z) - .035, z, size, angle: r() * TAU, tone: .80 + r() * .34,
  })
  // Jitter forest points before sorting into species so quality changes thin every stand evenly.
  const candidates: { x: number; z: number; rank: number }[] = []
  for (let z = -118; z < 119; z += 5.2) {
    for (let x = -118; x < 119; x += 5.2) {
      candidates.push({ x: x + r() * 4.8, z: z + r() * 4.8, rank: r() })
    }
  }
  candidates.sort((a, b) => a.rank - b.rank)
  for (const { x, z } of candidates) {
    const edge = riverDistance(x, z)
    if (edge < 1.8 || pathDistance(x, z) < 2.1) continue
    const rim = THREE.MathUtils.smoothstep(Math.hypot(x, z), 91, 135)
    if (r() < rim*.79 || Math.hypot(heightAt(x+1,z)-heightAt(x-1,z),heightAt(x,z+1)-heightAt(x,z-1))>2) continue
    if (Math.hypot(x-16,z+19) < 5.2) continue
    const density = forestDensity(x, z)
    if (r() > Math.pow(density, 1.45) * .91) continue
    const roll = r()
    const bank = edge < 11
    const idx = bank ? (roll < .61 ? 3 : roll < .86 ? 2 : 1)
      : roll < .54 ? 0 : roll < .78 ? 1 : roll < .91 ? 2 : 3
    const size = (.59 + r() ** .65 * .63) * (density > .62 ? 1.08 : .90) * (1-rim*.45)
    places[idx * 2 + Math.floor(r() * 2)].push(put(x, z, size))
  }
  for (let i = 0; i < places.length; i++) {
    const name = species[i >> 1]
    if (name === 'fir' || name === 'larch') {
      const sparse = name === 'larch' && i%2 === 1
      batch(firVolume(sparse), sparse ? thinFir : matureFir, places[i], name + ' needle volume',
        false, name === 'larch' ? .90 : 1.09, name === 'larch' ? 0xf3edb2 : 0xe7f1d5)
      continue
    }
    const g = treeShape(name, i % 2)
    batch(g.bark, wood, places[i], name + ' trunks', false, 1, 0xffffff, distantTree(g.bark, false))
    const leaf = name === 'ash' ? ash : aspen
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
        if (edge < -.14 || pathDistance(x, z) < 1.0 + r() * .53) continue
        const forest = forestDensity(x, z)
        const patch = Math.sin(.18 * x + Math.cos(z * .13) * 1.6) * Math.cos(.20 * z - Math.sin(x * .08))
        const damp = edge < 1.1 + (patch + 1) * 1.3
        if (r() > .60 + .27 * patch + (damp ? .21 : 0) - .26 * forest) continue
        let type = 0, height = .33 + .40 * r()
        if (damp) { type = 2; height *= 1.75 }
        else if (forest > .59 && r() < .32) { type = 3; height = .43 + .51 * r() }
        else if (patch > .25 && r() < .27) { type = Math.sin(.1 * x + .19 * z) > .3 ? 4 : 5 }
        else if (patch < -.16 || (edge < 4.8 && r() < .63)) { type = 1 }
        const p = put(x,z,height * (type === 0 ? .96 : 1))
        p.tone = .83 + r() * .32
        p.tile = type
        points.push(p)
        atlasOffsets.push(type % 3, 1 - Math.floor(type / 3))
        if (i % 95 === 0 && forest > .18 && edge > 1.6) bushes.push(put(x, z, .13 + r() * .18))
      }
      const g = plantGeometry()
      g.setAttribute('atlasOffset', new THREE.InstancedBufferAttribute(new Float32Array(atlasOffsets), 2))
      batch(g, herbs, points, 'understory ' + cx + ',' + cz, true)
    }
  }
  const shrub = treeShape('ash', 17)
  batch(shrub.bark, wood, bushes, 'hazel stems', false, 1.29)
  batch(shrub.leaves, ash, bushes, 'hazel coppice', false, 1.29, 0xcfd29c)

  function setQuality(q: Quality) {
    tier = q
    lastEye.setScalar(Infinity)
    cutoff.value = q === 'low' ? 64 : q === 'medium' ? 88 : 116
    for (const { mesh, total, herb } of patches) {
      const ratio = herb ? (q === 'low' ? .48 : q === 'medium' ? .75 : 1)
        : (q === 'low' ? .77 : q === 'medium' ? .91 : 1)
      mesh.count = Math.ceil(total * ratio)
    }
  }
  setQuality('medium')
  return {
    group, setQuality,
    update(seconds: number, camera: THREE.Camera) {
      time.value = seconds
      if (lastEye.distanceToSquared(camera.position) < 1.5) return
      lastEye.copy(camera.position)
      const threshold = tier === 'low' ? 39 : tier === 'medium' ? 51 : 68
      const density = tier === 'low' ? .77 : tier === 'medium' ? .91 : 1
      for (const band of treeBands) {
        const total = Math.ceil(band.points.length * density)
        const force = total !== band.near.count + band.far.count
        let changed = force
        for (let i = 0; i < total; i++) {
          const p = band.points[i], range = threshold + (band.nearFlags[i] ? 2 : -2)
          const dist = (p.x-lastEye.x)**2 + (p.y+5-lastEye.y)**2 + (p.z-lastEye.z)**2
          const next = dist < range ** 2 ? 1 : 0
          changed ||= next !== band.nearFlags[i]
          band.nearFlags[i] = next
        }
        if (!changed && band.far.count > 0) continue
        band.near.count = band.far.count = 0
        for (let i = 0; i < total; i++) {
          const mesh = band.nearFlags[i] ? band.near : band.far
          const j = mesh.count++
          for (let k = 0; k < 16; k++) mesh.instanceMatrix.array[j*16+k] = band.matrices[i*16+k]
          for (let k = 0; k < 3; k++) mesh.instanceColor!.array[j*3+k] = band.tints[i*3+k]
        }
        for (const mesh of [band.near, band.far]) {
          mesh.instanceMatrix.needsUpdate = true
          mesh.instanceColor!.needsUpdate = true
          mesh.visible = mesh.count > 0
        }
      }
      // Grass tiles beyond the fade radius contribute no coverage or draw calls.
      for (const { mesh, herb } of patches) {
        if (herb && mesh.boundingSphere)
          mesh.visible = mesh.boundingSphere.center.distanceTo(camera.position) - mesh.boundingSphere.radius < cutoff.value
      }
    },
  }
}
