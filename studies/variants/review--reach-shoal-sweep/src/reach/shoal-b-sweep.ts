import * as T from 'three';
import type {makeHeron} from '../bird';
import type {WaterDisturbance} from '../blockout/sky';
import {beat,ease,type Pose} from '../pose';
import type {ShoalAccent} from './shoal-accent';

type Tap=Parameters<ShoalAccent>[2];
type Bird=ReturnType<typeof makeHeron>;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y_IN=52.05, Y_OUT=54.68;

/** One search, not a string of pecks. Relative to the calibrated anchor:
 * let the leg spring absorb the load, push then draw the neck back whilst
 * turning, and clear the surface before collecting the shoulders. */
function search(t:number,tap:Tap):Pose {
 const f=(a:number,b:number)=>ease(t,a,b);
 const push=f(52.10,52.38),across=f(52.23,52.91),back=f(52.89,53.20);
 const draw=f(53.29,53.83),collect=f(53.55,54.35);
 return {
  neck:tap.neck+.084*push-.165*f(52.26,52.89)+.062*back-.42*draw-.306*collect,
  pitch:tap.pitch+.053*f(Y_IN,52.29)+.071*across-.046*back-.56*f(53.17,53.66)-.34*f(53.51,54.21),
  body:tap.body-.016*f(52.14,52.54)+.023*f(52.93,53.59)+.005*f(53.50,54.10),
  upright:tap.upright+.114*f(53.33,53.84)+.326*f(53.66,54.45),
  yaw:-.34*f(52.14,52.91)+.124*back+.195*f(53.29,53.83)+.240*f(53.79,54.32),
  tilt:-.051*beat(t,52.34,52.91,53.10,53.69)+.024*beat(t,53.63,53.97,54.12,54.61),
  blink:.62*beat(t,52.080,52.139,52.164,52.224)+.95*beat(t,53.55,53.615,53.657,53.76),
  pupil:-.46*beat(t,52.12,52.47,52.74,53.10)+.33*beat(t,53.05,53.26,53.59,54.18),
  puff:.018*Math.sin(t*1.42)-.018*beat(t,52.11,52.53,53.14,53.72),
 };
}

function sweepPose(t:number,old:Pose,tap:Tap):Pose {
 if(t<=Y_IN||t>=Y_OUT)return old;
 const p=search(t,tap);
 // Retain the incoming original arc, not the flat calibrated tip pose.
 if(t<52.10)return {...old,pitch:(old.pitch??tap.pitch)+(p.pitch!-tap.pitch),blink:p.blink};
 if(t<54.10)return p;
 const w=ease(t,54.10,Y_OUT);
 for(const key of Object.keys(p) as (keyof Pose)[]){
  const to=old[key]??0;
  p[key]=T.MathUtils.lerp(p[key]!,to,w);
 }
 return p;
}

// The occlusal midline of the actual closed mandibles from features.ts.
// Use the live surface crossing, not xz of the lower tip or a screen decal.
function crossing(bird:Bird){
 const tip=bird.billWorld();
 let p=tip.clone();
 for(const [y,z] of [[-.134,.669],[-.110,.598],[-.080,.507],[-.057,.407]]){
  const next=bird.head.localToWorld(v(0,y,z));
  if(next.y>=0){
   const point=p.lerp(next,T.MathUtils.clamp(-p.y/(next.y-p.y),0,1));
   return {tip,point};
  }
  p=next;
 }
 return {tip,point:p};
}

/** Install on the original river's single reflector. Each spreading wave
 * retains its point of emission; only the pressure lip tracks the bill. */
export function createBillSearch(){
 const enabled={value:true},lip=new T.Vector4(),clock=new T.Uniform(-1);
 const events=Array.from({length:7},()=>new T.Vector4());
 const effect:WaterDisturbance={
  uniforms:{probeLip:{value:lip},probeClock:clock,probeSources:{value:events}},
  declarations:`
   uniform vec4 probeLip;
   uniform float probeClock;
   uniform vec4 probeSources[7];
   float shoalBell(float x){return exp(-x*x);}
  `,
  slope:`
   float searchSheen=0.;
   float probeFootprint=length(fwidth(xz));
   if(probeClock>=0. && distance(xz,probeSources[0].xy)<1.65){
    for(int i=0;i<7;++i){
     vec4 src=probeSources[i];
     float elapsed=probeClock-src.z;
     if(elapsed<0.0 || elapsed>1.38)continue;
     vec2 delta=xz-src.xy-vec2(.018,-.006)*elapsed;
     float radius=length(delta);
     float width=.013+.014*elapsed+min(.040,.44*probeFootprint);
     float qBill=radius-(.028+.635*elapsed)+(.022*elapsed+.004)*(bend-.5);
     float amp=src.w*smoothstep(0.,.068,elapsed)*(1.-smoothstep(.075,1.38,elapsed));
     float edgeBill=shoalBell(qBill/width);
     float under=shoalBell((qBill+.046+.043*elapsed)/(1.65*width));
     float swing=amp*(edgeBill-.53*under)*(.77+.38*wind);
     slope+=delta/max(.032,radius)*(.057*swing);
     searchSheen+=swing;
    }
    vec2 offBill=xz-probeLip.xy;
    float distBill=length(offBill);
    float bow=probeLip.z*shoalBell((distBill-.045)/(.018+.4*probeFootprint));
    slope+=.075*bow*offBill/max(.025,distBill);
    searchSheen+=bow*.79;
   }`,
  shade:`
   if(probeClock>=0.){
    col+=vec3(.067,.080,.086)*searchSheen*(.81+.34*bend);
    col*=1.-.28*probeLip.z*shoalBell(distance(xz,probeLip.xy)/.038);
   }`,
 };
 function combine(base:WaterDisturbance):WaterDisturbance{
  return {uniforms:{...base.uniforms,...effect.uniforms},declarations:base.declarations+effect.declarations,
   slope:base.slope+effect.slope,shade:base.shade+effect.shade};
 }
 function prepare(scene:T.Scene,bird:Bird,tap:Tap){
  const at=(t:number)=>{bird.pose(search(t,tap),t);return crossing(bird);};
  // First impulse, two weaker ones along the travelling arc, turn, exit.
  for(const [k,[time,strength]] of [[52.106,.91],[52.39,.49],[52.636,.37],[52.886,.52],[53.259,.86]].entries()){
   const {point}=at(time);
   events[k].set(point.x,point.z,time,strength);
  }
  const drops=[{release:53.349,r:.0145,dx:.23,dy:.41,dz:.22,energy:.40},
   {release:53.448,r:.0097,dx:.085,dy:.15,dz:-.055,energy:.25}].map((d,i)=>{
   const {tip}=at(d.release);
   const mat=new T.MeshStandardMaterial({color:0xabcbcc,roughness:.14,metalness:.18,
    emissive:0x5c797a,emissiveIntensity:.25,transparent:true,opacity:.87,depthWrite:false});
   const bead=new T.Mesh(new T.SphereGeometry(1,12,9),mat);
   bead.name='Shallows · single shed bead '+i;
   bead.visible=false;scene.add(bead);
   const grav=12.8;
   const flight=(d.dy+Math.sqrt(d.dy*d.dy+4*grav*(tip.y-.65*d.r)))/(2*grav);
   events[i+5].set(tip.x+d.dx*flight,tip.z+d.dz*flight,d.release+flight,d.energy);
   return {d,tip,bead,flight,grav};
  });
  function sync(t:number){
   const active=enabled.value&&t>=52.095&&t<events[6].z+1.38;
   clock.value=active?t:-1;
   lip.set(0,0,0,0);
   for(const {bead} of drops)bead.visible=false;
   if(!active)return;
   const {tip,point}=crossing(bird);
   lip.set(point.x,point.z,ease(-tip.y,0,.052),0);
   for(const [i,{d,bead,tip:origin,flight,grav}] of drops.entries()){
    const dt=t-d.release,birth=i?53.354:53.278;
    if(t<birth||dt>flight)continue;
    const size=d.r*ease(t,birth,d.release-.010)*(1-ease(dt,flight-.013,flight));
    bead.visible=size>0;
    if(dt<0)bead.position.copy(tip);
    else bead.position.copy(origin).add(v(dt*d.dx,dt*(d.dy-grav*dt),dt*d.dz));
    bead.position.y-=.65*d.r;
    bead.scale.set(size,size*(1.4-.36*ease(dt,0,.057)),size);
   }
  }
  return {sync,inspect:()=>({lip:lip.toArray(),time:clock.value,
   droplets:drops.filter(o=>o.bead.visible).map(o=>o.bead.position.toArray()),events:events.map(p=>p.toArray())})};
 }
 return {enabled,combine,prepare,pose:(t:number,p:Pose,tap:Tap)=>enabled.value?sweepPose(t,p,tap):p};
}
export type BillSearch=ReturnType<typeof createBillSearch>;
