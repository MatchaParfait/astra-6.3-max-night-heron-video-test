import * as T from 'three';
import type {Triplet} from '../feature/route';
import {MACRO_START,SOURCE_END} from './shoal-macro-camera';
import {liftCamera,liftScreen,liftSource,LIFT_MATCH,type LiftMark} from './shoal-lift-camera';

const {clamp,lerp}=T.MathUtils;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const E=(t:number,a:number,b:number)=>{
 const x=clamp((t-a)/(b-a),0,1);
 return x*x*x*(10+x*(-15+6*x));
};
const as3=(v:T.Vector3)=>v.toArray() as Triplet;

// These are world speeds, not camera speeds. All scalars integrate in the
// same approved 46.8–56.8s source interval, including the unchanged swallow.
export const LONG_SPEED=[
 [5.674,1],[5.810,.055],[6.520,.025],[7.130,.0165],
 [10.480,.0165],[11.400,.038],[12.400,.112],[12.870,1],
] as const;
const prefix=LONG_SPEED.map(([s],i)=>{
 let t=MACRO_START+LONG_SPEED[0][0];
 for(let k=1;k<=i;k++)t+=(LONG_SPEED[k][0]-LONG_SPEED[k-1][0])*(LONG_SPEED[k][1]+LONG_SPEED[k-1][1])*.5;
 return {s,t};
});
const final=prefix[prefix.length-1];
export const LONG_DURATION=final.s+(SOURCE_END-final.t);
export const LONG_VIEW={raise:5.659,drops:6.52,pass:8.84,face:12.98};
export function longSource(s:number){
 s=clamp(s,0,LONG_DURATION);
 if(s<=LONG_SPEED[0][0])return MACRO_START+s;
 if(s>=final.s)return Math.min(SOURCE_END,final.t+s-final.s);
 for(let i=1;i<LONG_SPEED.length;i++){
  const [b,v1]=LONG_SPEED[i], [a,v0]=LONG_SPEED[i-1];
  if(s<=b){
   const w=(s-a)/(b-a);
   return prefix[i-1].t+(b-a)*(v0*w+(v1-v0)*w*w*w*(1-.5*w));
  }
 }
 return SOURCE_END;
}
export function longScreen(t:number){
 if(t<=MACRO_START)return 0;if(t>=SOURCE_END)return LONG_DURATION;
 let a=0,b=LONG_DURATION;
 for(let n=0;n<43;n++){
  const m=(a+b)*.5;
  if(longSource(m)<t)a=m;else b=m;
 }
 return b;
}
export const LONG_MATCH=longScreen(liftSource(LIFT_MATCH));
// The phase controller is distinct from the world retime. Keep the first
// dolly decisive, track up and across slightly as the water stirs, and let
// the face settle once the faster action clock has already started to return.
const guides=[
 [5.674,5.674,1],[6.270,6.145,.26],[7.400,6.290,.14],[8.800,6.490,.16],
 [10.330,6.700,.16],[11.160,6.887,.24],[12.410,7.240,.32],
 [13.230,liftScreen(longSource(13.230)),1],
] as const;
export function lensGuide(s:number){
 if(s<=guides[0][0])return s;
 for(let k=1;k<guides.length;k++){
  const [b,bv,bs]=guides[k], [a,av,as]=guides[k-1];
  if(s<=b){
   const dt=b-a,x=(s-a)/dt,x2=x*x,x3=x2*x;
   return (2*x3-3*x2+1)*av+(x3-2*x2+x)*dt*as+(-2*x3+3*x2)*bv+(x3-x2)*dt*bs;
  }
 }
 return liftScreen(longSource(s));
}

type DropMark={id:string,point:ReadonlyArray<number>};
export function longCamera(s:number,mark:LiftMark,spray:readonly DropMark[]){
 const t=longSource(s),cue=lensGuide(s);
 const base=liftCamera(cue,mark,t),eye=V(...base.eye),aim=V(...base.aim);
 if(s<=5.674||cue>=LIFT_MATCH)return {...base,cue,slide:0,flight:base.flight};

 // A few centimetres of true parallax in the photographed world, not a
 // second yaw/orbit. The close water on the right clears the sightline,
 // then the midlayer travels across the juvenile's shaded silhouette.
 const track=(E(s,6.29,10.05)-.38*E(s,5.792,6.29))*(1-E(s,11.25,13.01));
 const slide=.061*track,heel=.011*E(s,8.91,10.53)-.008*E(s,6.23,7.43);
 const across=V(Math.cos(base.viewAz),0,-Math.sin(base.viewAz));
 const delta=across.multiplyScalar(slide);
 delta.y=heel*E(s,5.8,6.48)*(1-E(s,11.26,13.07));
 eye.add(delta);aim.add(delta);
 const ray=aim.clone().sub(eye).normalize();
 const focusOf=(name:string)=>{
  const d=spray.find(o=>o.id===name);
  return d?Math.max(.051,V(d.point[0],d.point[1],d.point[2]).sub(eye).dot(ray)):base.focus;
 };
 const forwardBeat=E(s,6.31,7.02)*(1-E(s,7.51,8.61));
 const centerBeat=E(s,7.52,8.63)*(1-E(s,10.37,11.43));
 const focus=lerp(lerp(base.focus,focusOf('deep-flank'),.76*forwardBeat),
   focusOf('bill-blade'),.91*centerBeat);
 return {...base,eye:as3(eye),aim:as3(aim),focus,cue,slide};
}
