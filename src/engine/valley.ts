import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { createLand,heightAt,riverCenter,waterHeight } from '../world/land';
import { createFlora } from '../world/flora';
import { createHurdles } from '../world/hurdles';
import { createRiver } from '../world/river';
import { ValleyCamera } from './camera';
import type {Light,Quality,Settings} from './settings';

export const landmarks = [
  {name:'Millrace Falls', x:riverCenter(-32), z:-32, y:waterHeight(-32)+1.3, kind:'Watercourse', text:'The old mill path follows this shelf of pale stone. Beneath the falls, the current turns in a deep green pool.'},
  {name:'The hay meadow', x:24,z:12, y:heightAt(24,12)+1, kind:'Meadow', text:'A level stretch above the flood line. Someone once cleared these stones by hand. The grass still grows sweeter here.'},
  {name:'The pilgrim’s stone',x:-29,z:-20,y:heightAt(-29,-20)+2, kind:'Waymark',text:'Lichen fills the grooves of an old waymark. Its weathered face points uphill, toward a pass missing from your grandfather’s map.'},
];
const lighting={
  morning:{sun:0xffe0b7,sky:0xd9e4ed,ground:0x958978,fog:0xd2d8cd,pos:[77,42,-39],intensity:2.05,fill:1.04, haze:.0030,env:.33,exposure:1.02},
  day:{sun:0xffefcf,sky:0xd6e8fa,ground:0x94815e,fog:0xc2d5db,pos:[-58,86,39],intensity:2.5,fill:1.05,haze:.00225,env:.38,exposure:.99},
  golden:{sun:0xffb36e,sky:0xf0d4bd,ground:0x807060,fog:0xe6bf9e,pos:[-74,31,-48],intensity:2.45,fill:1.04,haze:.0032,env:.25,exposure:1.03},
};
const budgets={low:{dpr:.82,shadow:1024,radius:53},medium:{dpr:1,shadow:2048,radius:65},ultra:{dpr:1.65,shadow:4096,radius:81}};
export interface ValleyEvents {
  status:(message:string)=>void;
  warning:(message:string)=>void;
  marker:(i:number,x:number,y:number,visible:boolean)=>void;
}

export class Valley {
  readonly renderer:T.WebGLRenderer;
  readonly scene=new T.Scene();
  readonly camera:ValleyCamera;
  readonly flora:ReturnType<typeof createFlora>;
  readonly river:ReturnType<typeof createRiver>;
  readonly sun=new T.DirectionalLight();
  readonly hemi=new T.HemisphereLight();
  private readonly probe=new T.Vector3();
  private readonly observer:ResizeObserver;
  private readonly listeners=new AbortController();
  private sky?:T.Texture;
  private last=0;
  private elapsed=0;
  private followX=Infinity;
  private followZ=Infinity;
  private disposed=false;
  private contextLost=false;
  private loaded=false;
  private loadMs=0;
  private quality:Quality='low';
  private light:Light='day';
  private times=new Float32Array(240);
  private frames=0;
  paused=false;
  markers=false;
  fixedTime:number|undefined;
  constructor(readonly canvas:HTMLCanvasElement,private events:ValleyEvents,settings:Settings,seed:number){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate=false;
    this.camera=new ValleyCamera(canvas);
    this.scene.fog=new T.FogExp2(0xc2d5db,.00225);
    this.sun.castShadow=true;
    Object.assign(this.sun.shadow.camera,{near:1,far:300});
    this.sun.shadow.normalBias=.045;
    this.sun.shadow.bias=-.0002;
    const manager=T.DefaultLoadingManager;
    manager.onError=(url)=>events.warning('A landscape asset could not be loaded. '+url.split('/').pop());
    manager.onLoad=()=>{this.loaded=true;this.loadMs=performance.now();this.renderer.shadowMap.needsUpdate=true;};
    this.flora=createFlora(seed);
    this.river=createRiver(seed);
    this.scene.add(createLand(),this.flora.group,this.river.group,createHurdles(),this.sun,this.sun.target,this.hemi);
    new HDRLoader().load('/assets/sky/day.hdr',texture=>{
      if(this.disposed){texture.dispose();return;}
      texture.mapping=T.EquirectangularReflectionMapping;
      this.sky=texture;
      this.scene.environment=texture;
      this.applyLight(this.light);
    },undefined,()=>events.warning('Sky texture unavailable. The valley is using its daylight fallback.'));
    this.applyQuality(settings.quality);
    this.applyLight(settings.light);
    this.observer=new ResizeObserver(()=>this.resize());
    this.observer.observe(canvas);
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.contextLost=true;this.camera.clear();
      this.events.status('Graphics paused. Waiting for the browser to restore WebGL.');
    },{signal:this.listeners.signal});
    canvas.addEventListener('webglcontextrestored',()=>{
      this.contextLost=false;this.last=0;this.renderer.shadowMap.needsUpdate=true;this.events.status('');
    },{signal:this.listeners.signal});
    this.renderer.setAnimationLoop(this.frame);
  }
  private resize(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h)return;
    const dpr=this.quality==='ultra' ? Math.min(1.65,Math.max(1.25,devicePixelRatio)) : Math.min(devicePixelRatio,1)*budgets[this.quality].dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w,h,false);
    this.camera.lens.aspect=w/h;
    this.camera.lens.updateProjectionMatrix();
  }
  applyQuality(q:Quality) {
    this.quality=q;
    const {shadow,radius}=budgets[q];
    if(this.sun.shadow.mapSize.x!==shadow){
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map=null;
      this.sun.shadow.mapSize.set(shadow,shadow);
    }
    Object.assign(this.sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius});
    this.sun.shadow.camera.updateProjectionMatrix();
    this.flora.setQuality(q);this.river.setQuality(q);
    this.renderer.shadowMap.needsUpdate=true;
    this.resize();
  }
  applyLight(light:Light){
    this.light=light;
    const p=lighting[light];
    this.hemi.color.set(p.sky);this.hemi.groundColor.set(p.ground);this.hemi.intensity=p.fill;
    this.sun.color.set(p.sun);this.sun.intensity=p.intensity;
    const fog=this.scene.fog as T.FogExp2;
    fog.color.set(p.fog);fog.density=p.haze;
    this.scene.background=this.sky??new T.Color(p.fog);
    this.scene.backgroundIntensity=light==='golden'?.49:light==='morning'?.66:.83;
    this.scene.environmentIntensity=p.env;
    this.scene.backgroundRotation.y=light==='day'?1.7:light==='morning'?-.5:2.65;
    this.scene.environmentRotation.copy(this.scene.backgroundRotation);
    this.renderer.toneMappingExposure=p.exposure;
    this.river.setSun?.(this.probe.fromArray(p.pos).normalize(),this.sun.color);
    this.followX=Infinity;
    this.moveShadow();
  }
  private moveShadow(){
    const {x,z}=this.camera.current;
    if(Math.hypot(x-this.followX,z-this.followZ)<9)return;
    this.followX=Math.round(x/4)*4;this.followZ=Math.round(z/4)*4;
    this.sun.target.position.set(this.followX,heightAt(x,z),this.followZ);
    this.sun.position.fromArray(lighting[this.light].pos).add(this.sun.target.position);
    this.renderer.shadowMap.needsUpdate=true;
  }
  private frame=(now:number)=>{
    if(this.disposed||this.contextLost||document.hidden){this.last=0;return;}
    const ms=this.last?now-this.last:16.67;
    this.last=now;
    this.times[this.frames++%this.times.length]=ms;
    const dt=Math.min(.1,ms/1000);
    if(!this.paused)this.elapsed+=dt;
    this.camera.update(dt);
    this.moveShadow();
    const t=this.fixedTime??this.elapsed;
    this.flora.update(t,this.camera.lens);
    this.river.update(t,this.camera.lens);
    if(this.markers)landmarks.forEach((v,i)=>{
      this.probe.set(v.x,v.y,v.z).project(this.camera.lens);
      const {x,y,z}=this.probe;
      this.events.marker(i,(x*.5+.5)*this.canvas.clientWidth,(-y*.5+.5)*this.canvas.clientHeight,z>-1&&z<1&&Math.abs(x)<.96&&Math.abs(y)<.86);
    });
    this.renderer.render(this.scene,this.camera.lens);
  };
  stats(){
    const gl=this.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
    const times=Array.from(this.times.subarray(0,Math.min(this.frames,this.times.length))).sort((a,b)=>a-b);
    const mean=times.reduce((a,b)=>a+b,0)/Math.max(1,times.length);
    const p=(n:number)=>times[Math.min(times.length-1,Math.floor(times.length*n))]??0;
    const info=this.renderer.info;
    return {fps:1000/mean,p50:p(.5),p95:p(.95),p99:p(.99),frames:this.frames,loaded:this.loaded,loadMs:this.loadMs,
      calls:info.render.calls,triangles:info.render.triangles,textures:info.memory.textures,geometries:info.memory.geometries,
      backend:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight],
      quality:this.quality,light:this.light,camera:{...this.camera.current}};
  }
  dispose(){
    this.disposed=true;this.renderer.setAnimationLoop(null);this.listeners.abort();this.observer.disconnect();this.camera.dispose();
    const done=new Set<T.Texture|T.Material|T.BufferGeometry>();
    this.scene.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return;
      done.add(obj.geometry);
      if(obj instanceof T.InstancedMesh)obj.dispose();
      for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){
        done.add(m);
        for(const v of Object.values(m))if(v instanceof T.Texture)done.add(v);
        if(m instanceof T.ShaderMaterial)for(const u of Object.values(m.uniforms))if(u.value instanceof T.Texture)done.add(u.value);
      }
    });
    this.river.dispose();done.forEach(v=>v.dispose());this.sky?.dispose();this.sun.shadow.dispose();this.renderer.dispose();
  }
}
