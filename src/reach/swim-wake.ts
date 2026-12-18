import * as T from 'three';
import type {WaterDisturbance} from '../blockout/sky';
import {BEND,paddles,type SwimMotion} from './swim-path';

// A local perturbation to the existing planar reflector. No second sheet,
// screen-space strokes, repeated expanding decals or independent clock.
export function makeSwimWake(){
 const track=new T.Vector4(),load=new T.Vector4();
 const taps=Array.from({length:4},()=>new T.Vector4());
 function apply(p?:SwimMotion){
  load.x=p?1:0;
  if(!p)return;
  track.set(p.x,p.z,p.slope,BEND);
  load.y=p.drive;
  load.z=.97+.55*(p.pose.neck??0);
  load.w=.70*p.roll;
  let i=0;
  for(const tap of paddles){
   const age=p.time-tap.at;
   if(age>=0&&age<1.92)taps[i++].set(tap.x,tap.z,age,tap.strength);
  }
  while(i<taps.length)taps[i++].set(0,0,0,0);
 }
 const effect:WaterDisturbance={
  uniforms:{swimLine:{value:track},swimLoad:{value:load},swimTaps:{value:taps}},
  declarations:`
   uniform vec4 swimLine;
   uniform vec4 swimLoad;
   uniform vec4 swimTaps[4];
   float bell(float x){return exp(-x*x);}`,
  slope:`
   float disturbed=0.,sheltered=0.;
   vec2 rel=xz-swimLine.xy;
   float blur=min(.070,.30*length(fwidth(xz)));
   if(swimLoad.x>.5&&dot(rel,rel)<21.){
     vec2 fore=normalize(vec2(1.,swimLine.z)),side=vec2(-fore.y,fore.x);
     float u=dot(rel,fore),v=dot(rel,side)-swimLine.w*rel.x*rel.x*fore.x;
     float sideOfHull=sign(v),aft=swimLoad.z+.034-u;
     // Short bow wave leading into a pair of spreading crests. The wake
     // bends with the actual travelled path and loses coherence downstream.
     float aft0=max(0.,aft);
     float opening=.348*(1.-exp(-6.*aft0))+.278*aft0;
     float chops=n(xz*vec2(4.6,9.4)-vec2(.22,.46)*t);
     float windBreak=(bend-.5)*(.037+.031*aft0)+.014*sin(8.*aft+4.*v-.83*t)
       +(.020+.015*aft0)*(chops-.5);
     float qWake=abs(v)-opening+windBreak;
     float width=.019+.009*aft0+blur*.80;
     float life=smoothstep(.025,.24,aft)*(1.-smoothstep(1.22,4.19,aft));
     float crest=bell(qWake/width);
     float hollow=bell((qWake+.090+.031*aft0)/(width*1.72));
     float second=bell((qWake+.159+.067*aft0)/(width*1.29));
     float energy=life*(.26+.40*wind+.55*chops+.20*swimLoad.y*(1.-smoothstep(.36,1.4,aft)));
     vec2 outward=side*sideOfHull+.292*fore;
     slope+=outward*energy*(.043*crest-.025*hollow+.019*second);
     disturbed+=energy*(crest-.18*hollow+.31*second);
     // Contact around the wet lower breast and the shoulder of the wave.
     // Surveyed waterline of the existing adult mesh at this trim:
     // stern u≈−.90, broadest folded wing at +.24 (half-width .51),
     // narrower breast under the throat near +1.02. Follow bank and reach.
     float taper=.521-.141*smoothstep(.54,.78,u)-.074*(1.-smoothstep(-.62,-.21,u));
     vec2 hull=vec2((u-.062)/(.968+(swimLoad.z-1.03)*smoothstep(.45,.95,u)),(v-swimLoad.w)/taper);
     float waterline=length(hull)+.020*(bend-.5);
     sheltered=1.-smoothstep(.95,1.24,waterline);
     float seam=bell((waterline-1.047)/(.037+blur));
     disturbed+=seam*(.24+.86*chops+.22*bend);
     slope+=side*sideOfHull*seam*.033;
     // Four most recent, alternating pressure events spread from stationary
     // world positions. Only the broken outer arcs catch the low light.
     for(int i=0;i<4;i++){
       vec4 impulse=swimTaps[i];
       vec2 off=xz-impulse.xy;
       float age=impulse.z,r=length(off);
       float wave=r-(.083+.414*age);
       float amp=impulse.w*smoothstep(.02,.27,age)*(1.-smoothstep(.35,1.92,age));
       amp*=1.-smoothstep(.015,.27,dot(off,fore));
       float arc=bell((wave+windBreak*.67)/(.036+.020*age+blur));
       float trough=bell((wave+.131)/(.060+.027*age+blur));
       slope+=off/max(.04,r)*amp*(.038*arc-.028*trough);
       disturbed+=amp*(.65*arc-.13*trough);
     }
   }`,
  shade:`
   if(swimLoad.x>.5){
     col*=1.-.29*sheltered;
     col+=vec3(.061,.080,.078)*disturbed*(.57+.64*bend);
   }`,
 };
 return {effect,apply};
}
