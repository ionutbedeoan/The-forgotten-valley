import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import scans from './stones.json';
import { heightAt, pathDistance, riverCenter, riverDistance, riverWidth, waterHeight } from '../land';
import type { Obstacle } from './water';

type Random = () => number;
interface Stone {
  x: number; y: number; z: number;
  a: number; b: number; c: number; turn: number; roll: number; color: T.Color;
}

function scanGeometry(scan: typeof scans[number]) {
  const mesh = new T.BufferGeometry();
  const data = new T.InterleavedBuffer(new Float32Array(scan.vertices), 8);
  mesh.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 0));
  mesh.setAttribute('normal', new T.InterleavedBufferAttribute(data, 3, 3));
  mesh.setAttribute('uv', new T.InterleavedBufferAttribute(data, 2, 6));
  mesh.setIndex(scan.triangles);
  return mesh;
}
export function boulderSpecimen(seed:number) {
  return scanGeometry(scans[Math.abs(Math.round(seed))%scans.length]);
}

function texture(name: string, color = true) {
  const map = new T.TextureLoader().load('/assets/river/' + name);
  map.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  map.anisotropy = 4;
  return map;
}

export function makeStones(random: Random, group: T.Group) {
  const tint = new T.Color(), dummy = new T.Object3D();
  const specimens: Stone[][] = scans.map(() => []);
  const pebbles: Stone[] = [], wakes: Obstacle[] = [];

  function place(x: number, z: number, radius: number, height: number, gravel = false, draw=random) {
    const y = heightAt(x,z) + height * (-.06 + draw()*.14);
    const wet = waterHeight(z) - y;
    const stone = {
      x,y,z,a:radius*(.72+draw()*.42),b:height,c:radius*(.7+draw()*.52),
      turn:draw()*Math.PI*2,roll:(draw()-.5)*.37,
      color: tint.setRGB(.75+draw()*.23,.76+draw()*.18,.73+draw()*.18)
        .multiplyScalar(wet > -.1 && riverDistance(x,z)<.7 ? .72 : 1).clone(),
    };
    if(gravel) pebbles.push(stone);
    else specimens[Math.floor(draw()*specimens.length)].push(stone);
    if (!gravel && wet < height*.78 && wet > -height && riverDistance(x,z)<.4)
      wakes.push({x,z,radius:radius*.89});
  }

  // A diagonal sill divides the water into several unequal tongues.
  for (const [across,z,radius,height] of [
    [-.86,-33.5,2.1,1.1],[-.62,-32.8,1.4,1.45],[-.47,-31.8,.78,1.36],
    [-.49,-30.9,.68,1.12],[-.46,-30.4,.58,1.1],[-.33,-30.7,.34,.63],
    [.23,-30.5,.58,1.14],[.21,-29.65,.58,1.12],[-.08,-30.1,.44,.92],
    [.15,-32.5,1.25,1.62],[.32,-31.1,.89,1.43],[.79,-30.8,1.55,1.2],[1.08,-30.2,2.05,1.64],
  ]) place(riverCenter(z)+across*riverWidth(z),z,radius,height);

  // Exposed bedrock mostly occurs on the outside of bends, with scree at its foot.
  for (let patch = 0; patch < 47; patch++) {
    const z0 = -97 + random()*190, side = random()<.5 ? -1 : 1;
    const offset = (random()-.39)*1.8, extent = .3+random()*1.25;
    const count = 2+Math.floor(random()*5);
    for(let i=0;i<count;i++){
      const z=z0+(random()-.5)*4.8*extent;
      const x=riverCenter(z)+side*(riverWidth(z)+offset+(random()-.5)*3*extent);
      const r=extent*(.18+random()*.96);
      place(x,z,r,r*(.36+random()*.45));
    }
  }
  for(const [x0,z0,scale] of [[-31.8,-23.9,.83],[-43,-52,2.8],[34,-25,2.6],[47,34,2],[-36,43,1.5],[21,-62,2.5]]) {
    for(let i=0;i<9;i++){
      const x=x0+(random()-.5)*8, z=z0+(random()-.5)*6;
      if(pathDistance(x,z)<1.7 || Math.hypot(x+29,z+20)<2) continue;
      const r=scale*(.48+random());
      place(x,z,r,r*(.55+random()*.52));
    }
  }
  // A low, broken crescent of fieldstones once edged the trail below the marker.
  for(let i=0;i<14;i++){
    const a=1+i*.142;
    const x=-29+Math.cos(a)*2.1+random()*.2, z=-20+Math.sin(a)*1.5+random()*.2;
    const r=.21+random()*.31;
    place(x,z,r,.19+random()*.22);
    if(i>2 && i<8) place(x-.09,z+.06,r*.68,.36+random()*.1);
  }
  for(let patch=0;patch<50;patch++){
    const z0=-95+random()*185, side=random()<.5?-1:1, inset=-2.7+random()*3.6;
    for(let i=0;i<22;i++){
      const z=z0+(random()-.5)*4.5;
      const x=riverCenter(z)+side*(riverWidth(z)+inset+(random()-.5)*2.1);
      const r=.045+.17*Math.pow(random(),2);
      place(x,z,r,r*(.36+random()*.43),true);
    }
  }

  // Glacial cobbles collect just downstream of the plunge pool.
  // Three emergent stones shelter the finer, submerged gravel in their lee.
  for(const [across,z,radius,clearance] of [
    [-.70,-23.9,.78,.28],[-.59,-23.6,.41,-.09],[-.80,-23,.35,.08],
    [.76,-24.3,.54,.22],[.66,-24.4,.34,-.16],[.88,-25.1,.37,.09],
    [.26,-22,.48,-.38],[-.16,-21.6,.53,-.42],[-.26,-20.4,.38,-.46],
  ]){
    const x=riverCenter(z)+across*riverWidth(z);
    const depth=waterHeight(z)-heightAt(x,z);
    place(x,z,radius,Math.max(radius*.48,Math.min(radius*1.2,depth+clearance)));
    for(let i=0;i<6;i++){
      const drift=(i+1)*.23, r=.08+.15*random();
      place(x+(random()-.5)*1.3,z+drift,r,r*.57,true);
    }
  }
  for(const [x,z,r] of [[-24,-123,2.1],[-29,-138,1.8],[-15,-151,1.42],[30,-135,0.83],
    [35,-156,2.08],[44,-170,1.74],[59,-152,1.67],[21,-112,1.18]]) {
    for(let i=0;i<5;i++){
      const px=x+(random()-.5)*7, pz=z+(random()-.5)*7;
      if(pathDistance(px,pz)<1.9)continue;
      const size=r*(.37+random()*.91);
      place(px,pz,size,size*(.58+random()*.36));
    }
  }
  for(let i=0;i<27;i++){
    const z=-90-random()*85, side=random()>.58 ? -1 : 1;
    const x=riverCenter(z)+side*(riverWidth(z)+(random()-.45)*2.1);
    // Keep the landing’s piles and shoreline approach clear.
    if(side>0&&Math.abs(z+126)<3)continue;
    const radius=.20+random()*.61;
    place(x,z,radius,radius*(.42+random()*.50));
  }
  let lowerSeed=19229;
  const lower=()=>(lowerSeed=(Math.imul(lowerSeed,1664525)+1013904223)>>>0)/4294967296;
  for(let patch=0;patch<32;patch++) {
    const reach=96+lower()*116,side=lower()>.57?-1:1;
    const width=.90+lower()*.87;
    if(Math.abs(reach-116)<3.3)continue;
    for(let i=0;i<5;i++) {
      const z=reach+(lower()-.5)*5.99;
      const x=riverCenter(z)+side*(riverWidth(z)+.21+(lower()-.58)*width*2.7);
      if(pathDistance(x,z)<1.9)continue;
      const r=width*(.31+lower()*.69);
      place(x,z,r,r*(.36+lower()*.49),false,lower);
      for(let j=0;j<5;j++) {
        const pebble=.08+lower()*.20;
        place(x+(lower()-.5)*2.65,z+(lower()-.5)*4,pebble,pebble*.51,true,lower);
      }
    }
  }
  const colorMap=texture('boulders-color.webp'), normalMap=texture('boulders-normal.webp',false);
  const roughnessMap=texture('boulders-rough.webp',false);
  colorMap.flipY=normalMap.flipY=roughnessMap.flipY=false;
  const rockMaterial=new T.MeshStandardMaterial({map:colorMap,normalMap,roughnessMap,roughness:1,normalScale:new T.Vector2(.88,.88)});
  rockMaterial.onBeforeCompile = shader => {
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float lum=dot(diffuseColor.rgb,vec3(.24,.62,.14));
      float lichen=smoothstep(.02,.13,diffuseColor.g-diffuseColor.b);
      diffuseColor.rgb=mix(vec3(lum)*vec3(.87,.99,1.05),diffuseColor.rgb,.28+.26*lichen);
    `);
  };
  const pebbleMat=new T.MeshStandardMaterial({color:0xb0a594,roughness:.79});
  function batch(geom:T.BufferGeometry,mat:T.Material,stones:Stone[],small=false) {
    const mesh=new T.InstancedMesh(geom,mat,stones.length);
    mesh.name=small?'Gravel bars':'Moss and granite outcrops';
    stones.forEach((s,i)=>{
      dummy.position.set(s.x,s.y,s.z); dummy.scale.set(s.a,s.b,s.c);
      dummy.rotation.set(s.roll,s.turn,s.roll*.7); dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix); mesh.setColorAt(i,s.color);
    });
    mesh.castShadow=!small; mesh.receiveShadow=true; mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  }
  const boulders=specimens.map((stones,i)=>batch(scanGeometry(scans[i]),rockMaterial,stones));
  const gravelMesh=batch(new T.IcosahedronGeometry(1,0),pebbleMat,pebbles,true);
  const footprints = specimens.flat().filter(s => riverDistance(s.x,s.z) > -.35 && s.a > .25)
    .map(s => ({x:s.x,z:s.z,radius:(s.a+s.c)*.5,height:s.b+s.y-heightAt(s.x,s.z)}));
  return {wakes,boulders,gravelMesh,footprints};
}

export function addDeadfall(random:Random,group:T.Group){
  const sections:T.BufferGeometry[]=[];
  const bark=texture('bark.webp');
  bark.wrapS=bark.wrapT=T.RepeatWrapping;
  const mat=new T.MeshStandardMaterial({map:bark,color:0xb4a58c,roughness:.96});
  const axis=new T.Vector3(0,1,0);
  function stem(a:T.Vector3,b:T.Vector3,r1:number,r2:number){
    const d=b.clone().sub(a);
    const geom=new T.CylinderGeometry(r2,r1,d.length(),9,2);
    geom.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis,d.normalize()));
    geom.translate((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5);
    sections.push(geom);
  }
  for(const [x,z,len,angle] of [[-32,-25,4.7,-.6],[riverCenter(8)-riverWidth(8)-1.2,8,4.3,.8],
    [riverCenter(-52)+riverWidth(-52)+1,-52,5.1,1.35],[-39,33,5.6,-.3],[35,-43,3.8,1.9],
    [-31,-51,6.2,.3],[39,46,3.2,.69]]){
    const head=new T.Vector3(x,heightAt(x,z)+.16,z);
    const tail=new T.Vector3(x+Math.cos(angle)*len,0,z+Math.sin(angle)*len);
    tail.y=heightAt(tail.x,tail.z)+.17;
    const middle=head.clone().lerp(tail,.53); middle.y+=.14;
    stem(head,middle,.24,.188);stem(middle,tail,.188,.095);
    for(let j=0;j<5;j++){
      const base=head.clone().lerp(tail,.18+.78*random());
      base.y+=.1;
      const reach=(.28+random()*.7)*(j%2?1:-1);
      const twig=base.clone().add(new T.Vector3(Math.cos(angle)*.52+Math.sin(angle)*reach,.14+random()*.42,Math.sin(angle)*.52-Math.cos(angle)*reach));
      stem(base,twig,.084,.028);
      if (j%2) {
        const tip=twig.clone().add(new T.Vector3(reach*.31,.18+random()*.17,.25));
        stem(twig,tip,.029,.009);
      }
    }
  }
  const combined=mergeGeometries(sections);
  sections.forEach(g=>g.dispose());
  if(combined){
    const mesh=new T.Mesh(combined,mat);
    mesh.name='Fallen spruce limbs';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  }
}

// Water crosses a buried band of bedrock. Three resistant ribs reach its surface.
function addSill(group:T.Group, map:T.Texture) {
  const pos:number[]=[], uv:number[]=[], indices:number[]=[];
  const ribs=[[-.79,.48,.41],[.36,.27,.25],[-.13,.14,.12]];
  const rows=27, cols=11;
  for(const [center,width,relief] of ribs){
    const base=pos.length/3;
    for(let i=0;i<=rows;i++){
      const along=i/rows, z=-35.6+along*8.15;
      const shape=Math.pow(Math.max(0,Math.sin(along*Math.PI)),.58);
      for(let j=0;j<=cols;j++){
        const across=j/cols*2-1;
        const shelf=.78+.25*Math.sin(z*1.96+center*8)+.13*Math.sin(z*3.1);
        const offset=center+.12*Math.sin(z*.87+center*3)+across*width*shelf;
        const x=riverCenter(z)+offset*riverWidth(z);
        const rock=(1-T.MathUtils.smoothstep(Math.abs(across),.47,1))*Math.min(1,shape*1.6);
        const bed=heightAt(x,z)-.18;
        const strata=.23*Math.sin(z*2.6+x*.56)+.07*Math.sin(x*5.2+z);
        const top=waterHeight(z+.25*Math.sin(x*1.5))-.31+relief+.45*strata+.19*Math.floor(strata*5.1);
        const y=bed+rock*Math.max(0,top-bed);
        pos.push(x,y,z);uv.push(x*.44,(z-y*.82)*.44);
        if(i && j){
          const d=base+i*(cols+1)+j, c=d-1,b=d-cols-1,a=b-1;
          indices.push(a,c,b,b,c,d);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map,color:0x778383,bumpMap:map,bumpScale:.036,roughness:.67,flatShading:true});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float lum=dot(diffuseColor.rgb,vec3(.24,.62,.14));
      diffuseColor.rgb=mix(vec3(lum)*vec3(.86,.95,1.),diffuseColor.rgb,.08);`);
  };
  const sill=new T.Mesh(geo,mat);sill.name='Striated granite sill';sill.receiveShadow=true;sill.castShadow=true;group.add(sill);
  return sill;
}

function addWaymark(group:T.Group, map:T.Texture) {
  const mark=new T.Group();
  mark.name='The lost survey stone';
  mark.position.set(-29,heightAt(-29,-20)-.08,-20);
  mark.rotation.set(.059,-.96,-.099);
  const stone=new T.MeshStandardMaterial({map,color:0xcac1ab,roughness:.94,bumpMap:map,bumpScale:.042});
  const cap=new T.MeshStandardMaterial({map,color:0xa8ada3,roughness:.88});
  for(const surface of [cap,stone]){
    surface.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float luma=dot(diffuseColor.rgb,vec3(.24,.62,.14));
        diffuseColor.rgb=mix(vec3(luma)*vec3(.92,.97,.94),diffuseColor.rgb,.21);`);
    };
  }
  const slate=new T.MeshStandardMaterial({color:0x393e38,roughness:.86});
  const bronze=new T.MeshStandardMaterial({color:0xb39763,metalness:.27,roughness:.76});
  const strata=new Map<T.Material,T.BufferGeometry[]>();
  function add(geom:T.BufferGeometry,mat:T.Material,position:T.Vector3){
    geom.translate(position.x,position.y,position.z);
    const list=strata.get(mat) ?? [];
    list.push(geom.index ? geom.toNonIndexed():geom);
    if(geom.index) geom.dispose();
    strata.set(mat,list);
  }
  function block(w:number,h:number,d:number,y:number,mat:T.Material,bevel=.045){
    const outline=new T.Shape();
    const points=[[-w/2,-d/2+bevel],[-w/2+bevel,-d/2],[w/2-bevel,-d/2],[w/2,-d/2+bevel],
      [w/2,d/2-bevel],[w/2-bevel,d/2],[-w/2+bevel,d/2],[-w/2,d/2-bevel]];
    points.forEach(([x,z],i)=>i ? outline.lineTo(x,z):outline.moveTo(x,z));
    outline.closePath();
    const geom=new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:true,bevelThickness:bevel*.45,bevelSize:bevel*.45,bevelSegments:1});
    geom.rotateX(-Math.PI/2);
    add(geom,mat,new T.Vector3(0,y,0));
  }
  block(1.04,.18,.77,-.03,cap,.17);block(.87,.23,.61,.12,stone,.11);
  const upright=new T.Shape();
  upright.moveTo(-.45,0); upright.lineTo(.41,0); upright.lineTo(.37,1.48);
  upright.lineTo(.30,1.67); upright.lineTo(-.29,1.70); upright.lineTo(-.39,1.51); upright.closePath();
  add(new T.ExtrudeGeometry(upright,{depth:.42,bevelEnabled:true,bevelSize:.045,bevelThickness:.045,bevelSegments:1}),stone,new T.Vector3(0,.27,-.23));
  const top=new T.Shape();
  top.moveTo(-.45,0);top.lineTo(.45,0);top.lineTo(.43,.48);top.lineTo(.02,.85);top.lineTo(-.43,.5);top.closePath();
  add(new T.ExtrudeGeometry(top,{depth:.47,bevelEnabled:true,bevelSize:.038,bevelThickness:.028,bevelSegments:1}),stone,new T.Vector3(0,1.96,-.24));
  function disk(radius:number,height:number,z:number,mat:T.Material){
    add(new T.CircleGeometry(radius,24),mat,new T.Vector3(0,height,z));
  }
  disk(.235,2.295,.262,slate);
  const ring=new T.TorusGeometry(.20,.012,4,36);
  add(ring,bronze,new T.Vector3(0,2.295,.267));
  for(let i=0;i<8;i++){
    const needle=new T.Shape();
    needle.moveTo(-.021,.025);needle.lineTo(0,i%2 ? .112:.171);needle.lineTo(.026,.028);needle.closePath();
    const geom=new T.ShapeGeometry(needle);geom.rotateZ(i*Math.PI/4);
    add(geom,bronze,new T.Vector3(0,2.295,.274));
  }
  disk(.032,2.295,.277,bronze);
  strata.forEach((geoms,material)=>{
    const merged=mergeGeometries(geoms);
    geoms.forEach(g=>g.dispose());
    if(!merged) return;
    const mesh=new T.Mesh(merged,material);
    mesh.castShadow=true;mesh.receiveShadow=true;mark.add(mesh);
  });
  group.add(mark);
}

export function addStoneLandmarks(group:T.Group) {
  const granite=texture('chipped-granite.webp');
  granite.wrapS=granite.wrapT=T.RepeatWrapping;
  addWaymark(group,granite);
  return addSill(group,granite);
}
