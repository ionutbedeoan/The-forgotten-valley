import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightAt } from './land';

// Two surviving runs of a split chestnut boundary mark the old hay meadow.
// Each rail follows its own bowed centre line; tapered ends overlap at a stake.
export function createHurdles() {
  const wood:T.BufferGeometry[]=[];
  const withies:T.BufferGeometry[]=[];
  const up=new T.Vector3(0,1,0);
  let state=1942;
  const random=()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296;};
  function pole(parts:T.BufferGeometry[],a:T.Vector3,b:T.Vector3,bottom:number,top:number,sides:number){
    const d=b.clone().sub(a);
    const g=new T.CylinderGeometry(top,bottom,d.length(),sides);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()));
    g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
    parts.push(g);
  }
  for(const [x0,z0,bays,bearing] of [[27,1,4,1.27],[27,14,4,1.36],[29,25,3,-.08]]) {
    let prev:T.Vector3|undefined;
    for(let i=0;i<=bays;i++){
      const x=x0+i*2.35*Math.cos(bearing)+random()*.23;
      const z=z0+i*2.35*Math.sin(bearing)+random()*.28;
      const foot=new T.Vector3(x,heightAt(x,z)-.1,z);
      const head=foot.clone().add(new T.Vector3(random()*.23-.1,1.32+random()*.28,random()*.21));
      pole(wood,foot,head,.085,.062,7);
      pole(wood,head,head.clone().add(new T.Vector3(.025,.14,0)),.064,.012,6);
      if(prev){
        const side=new T.Vector3(-Math.sin(bearing),0,Math.cos(bearing));
        for(let row=0;row<3;row++){
          if(row===2&&random()>.84)continue;
          const a=prev.clone().addScaledVector(side,-.068);
          const b=foot.clone().addScaledVector(side,-.068);
          a.y+=.36+row*.36+random()*.09;b.y+=.37+row*.34+random()*.07;
          const mid=a.clone().lerp(b,.55).addScaledVector(side,random()*.09);
          mid.y-=random()*.07;
          pole(wood,a,mid,.061-row*.004,.055,6);
          pole(wood,mid,b,.055,.04,6);
          for(let twist=0;twist<2;twist++){
            const loop=new T.TorusGeometry(.098,.012,4,9);
            loop.rotateX(1.0);loop.rotateY(bearing);loop.translate(b.x,b.y+twist*.039,b.z);
            withies.push(loop);
          }
        }
      }
      prev=foot;
    }
  }
  const map=new T.TextureLoader().load('/assets/river/bark.webp');
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  const group=new T.Group();
  for(const [parts,material] of [[wood,new T.MeshStandardMaterial({map,color:0xb8a78d,roughness:.98})],[withies,new T.MeshStandardMaterial({color:0x716548,roughness:1})]] as const){
    const mesh=new T.Mesh(mergeGeometries(parts),material);
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    parts.forEach(p=>p.dispose());
  }
  return group;
}
