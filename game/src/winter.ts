import * as T from 'three';
import type { DayNight } from './daynight';
import type { World } from './world';
import { winterMusic } from './music';
import { sfx } from './sound';
import { getLang,onLanguageChange } from './i18n';

const key='cubemoor.winter.1';
let enabled=false;
try {enabled=localStorage.getItem(key)==='1'}catch{}
export const winterOn=()=>enabled;
let applyExt:((on:boolean,animate:boolean)=>void)|null=null;
export function mountWinter(){
  const button=document.getElementById('ny-switch')!, veil=document.getElementById('ny-veil')!;
  function sync(){
    const ru=getLang()==='ru';
    document.body.classList.toggle('winter',enabled);
    button.setAttribute('aria-pressed',String(enabled));
    document.getElementById('ny-label')!.textContent=ru?'Новый год':'New Year';
    document.getElementById('ny-hint')!.textContent=enabled?(ru?'ВЫКЛЮЧИТЬ':'TURN OFF'):(ru?'ЖМИ!':'TAP!');
    document.querySelector('#title .moor-edition b')!.textContent=enabled?'FROST':'DAWN';
    winterMusic(enabled);
  }
  sync();onLanguageChange(sync);
  const flip=(target:boolean,animate:boolean)=>{
    if(target===enabled)return;
    if(!animate){enabled=target;try{localStorage.setItem(key,enabled?'1':'0')}catch{}sync();if(enabled)sfx('sleigh');return}
    if(!veil.hidden)return;
    const ru=getLang()==='ru';
    veil.querySelector('strong')!.textContent=enabled?(ru?'Возвращаем рассвет…':'Restoring dawn…'):(ru?'Загружаем зиму…':'Loading winter…');
    // Request playback within the user gesture (mobile Safari).
    winterMusic(target);
    veil.hidden=false;document.getElementById('title')!.inert=true;
    setTimeout(()=>{
      enabled=target;try{localStorage.setItem(key,enabled?'1':'0')}catch{}
      sync();if(enabled)sfx('sleigh');
    },390);
    setTimeout(()=>{veil.hidden=true;document.getElementById('title')!.inert=false},1910);
  };
  button.onclick=()=>flip(!enabled,true);
  applyExt=flip;
}
/** 1.7.0: the owner switches the New Year mode for everybody (see aw.ts settings); animate = with the "loading winter" curtain (title screen only) */
export function setWinter(on:boolean,animate:boolean){
  if(applyExt)applyExt(on,animate);
  else{enabled=on;try{localStorage.setItem(key,on?'1':'0')}catch{}}
}

// Single draw per hat, vertex colours survive the mob lighting pass.
export function winterHat(villager:boolean){
  const xyz:number[]=[],rgb:number[]=[];
  function block(x:number,y:number,w:number,h:number,d:number,hex:number){
    const b=new T.BoxGeometry(w,h,d);b.translate(x,y,0);
    const p=b.attributes.position,n=b.attributes.normal,c=new T.Color(hex);
    for(let i=0;i<b.index!.count;i++){
      const j=b.index!.getX(i),l=0.84+0.16*n.getY(j)-0.13*Math.abs(n.getX(j));
      xyz.push(p.getX(j),p.getY(j),p.getZ(j));rgb.push(c.r*l,c.g*l,c.b*l);
    }b.dispose();
  }
  block(0,0,9.6,2.1,9.6,0xfffbea);block(0,2,8.7,2.1,8.7,0xe32138);
  block(.6,3.85,7,1.8,6.8,0xe32138);block(2,5.5,5,1.6,5,0xfc3543);
  block(4.6,5.1,2,2,3,0xd51d32);block(5.8,3.75,2.65,2.6,2.65,0xfffbea);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true}));mesh.name='winter-hat';mesh.position.y=villager?9.45:7.7;return mesh;
}

const wrap=(v:number,n:number)=>v-n*Math.floor(v/n);
import{perf}from'./perf';
export class WinterScene{
  private flakes?:T.Points<T.BufferGeometry,T.PointsMaterial>;
  private sled?:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>;
  private seeds:Float32Array;
  private tops=new Map<number,number>();
  private wind=0;private flight=0;private rang=false;private age=0;
  private offset=new T.Vector3();private look=new T.Vector3();
  constructor(private scene:T.Scene,private phone:boolean){
    this.seeds=new Float32Array((phone?540:1350)*3);
    for(let i=0;i<this.seeds.length;i++)this.seeds[i]=Math.random();
  }
  private setup(){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.seeds.length),3).setUsage(T.DynamicDrawUsage));
    const f=this.flakes=new T.Points(g,new T.PointsMaterial({size:this.phone ? .095 : .08,opacity:.86,transparent:true,depthWrite:false}));
    f.frustumCulled=false;f.name='winter-snow';this.scene.add(f);
    const map=new T.TextureLoader().load(`${import.meta.env.BASE_URL}sleigh.png`);map.magFilter=map.minFilter=T.NearestFilter;map.colorSpace=T.SRGBColorSpace;
    const s=this.sled=new T.Mesh(new T.PlaneGeometry(65,65/3),new T.MeshBasicMaterial({map,transparent:true,fog:false,depthWrite:false}));
    s.name='winter-sleigh';s.renderOrder=-4;s.frustumCulled=false;this.scene.add(s);
  }
  draw(dt:number,cam:T.PerspectiveCamera,dn:DayNight,w:World|null,menu:boolean,playing:boolean,submerged:boolean){
    if(!enabled){if(this.flakes)this.flakes.visible=false;if(this.sled)this.sled.visible=false;return}
    if(!this.flakes)this.setup();
    const f=this.flakes!,s=this.sled!,c=cam.position;
    f.visible=!menu&&!submerged&&!!w;s.visible=false;
    if(menu||dn.moon.position.y-c.y<28){this.flight=0;this.rang=false}
    else if(!submerged){
      const moon=dn.moon;
      cam.getWorldDirection(this.look);this.offset.copy(moon.position).sub(c).normalize();
      const watching=this.look.dot(this.offset)>.79;
      if(playing && (this.flight>0||watching))this.flight+=dt;
      if(this.flight>72){this.flight=0;this.rang=false}
      if(this.flight>0&&this.flight<15){
        const u=this.flight/15;
        s.visible=true;s.material.opacity=Math.min(1,u*8,(1-u)*8);
        s.position.copy(c).lerp(moon.position,.84).add(this.offset.set((u-.5)*250,Math.sin(u*6.28)*5,0).applyQuaternion(moon.quaternion));
        s.quaternion.copy(moon.quaternion);
        if(playing&&watching&&!this.rang&&u>.34&&u<.68&&!document.hidden&&w&&w.columnTop(Math.floor(c.x),Math.floor(c.z))<c.y){this.rang=true;sfx('sleigh')}
      }
    }
    if(!f.visible||!w)return;
    this.wind+=dt;this.age+=dt;if(this.age>.25){this.age=0;this.tops.clear()}
    const p=f.geometry.attributes.position,a=this.seeds,t=this.wind,r=this.phone?10:14;
    const nF=Math.max(3,Math.floor(a.length/3*perf.snow))*3;f.geometry.setDrawRange(0,nF/3); // 1.3.2: fewer flakes in weak-PC mode
    for(let i=0;i<nF;i+=3){
      const x=c.x-r+wrap(a[i]*r*2+t*.53+Math.sin(t+a[i+1]*23)*.46-c.x+r,r*2);
      const z=c.z-r+wrap(a[i+2]*r*2+t*.16-c.z+r,r*2);
      const y=c.y-8+wrap(a[i+1]*16-t*(1.48+a[i]*1.25)-c.y+8,16);
      const ix=Math.floor(x),iz=Math.floor(z),k=(ix&255)*256+(iz&255);
      let roof=this.tops.get(k);if(roof===undefined){roof=w.columnTop(ix,iz);this.tops.set(k,roof)}
      p.setXYZ(i/3,x,y<roof+1||Math.abs(x-c.x)+Math.abs(z-c.z)<.62?c.y-600:y,z);
    }
    p.needsUpdate=true;
  }
}
