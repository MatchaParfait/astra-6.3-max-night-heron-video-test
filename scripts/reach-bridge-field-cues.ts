import {WING_CUE as BASE,type Triplet} from '../src/feature/route';
import {CLOSE_BEATS,closeBridgePhysics} from '../src/feature/wing-close';
import {reachCameraAt,REACH_MARK,WING_CUE} from '../src/reach/route';
const clock=(t:number)=>closeBridgePhysics(BASE+t-WING_CUE);
function film(p:number){
 if(p<=0)return WING_CUE+p;
 let a=WING_CUE,b=WING_CUE+5.5;
 for(let i=0;i<46;i++){const m=(a+b)*.5;if(clock(m)<p)a=m;else b=m;}
 return (a+b)*.5;
}
function emit(id:string,p:number,xyz:Triplet){
 const time=film(p),{eye,aim}=reachCameraAt(time);
 const x=xyz[0]-eye[0],z=xyz[2]-eye[2],angle=Math.atan2(aim[0]-eye[0],eye[2]-aim[2]);
 const horizontal=Math.cos(angle)*x+Math.sin(angle)*z;
 const depth=Math.sin(angle)*x-Math.cos(angle)*z;
 return {id,p,time,xyz,pan:Math.max(-.47,Math.min(.47,2*horizontal/Math.max(.7,depth)))};
}
export const FIELD={
 origin:123.10,end:130.20,
 confirms:{tap:film(0),mainWingSilent:film(CLOSE_BEATS.downstroke),foot:film(CLOSE_BEATS.land)},
 cue:[
  emit('wet-fibre-wood-proxy',0,[9.45,.455,4.79]),
  emit('first-water',.045,[9.46,.61,4.72]),
  emit('second-water',.169,[9.51,.67,4.55]),
  emit('foot-on-stone',CLOSE_BEATS.land,[REACH_MARK.bridgeWing[0],.217,REACH_MARK.bridgeWing[2]]),
 ],
};
