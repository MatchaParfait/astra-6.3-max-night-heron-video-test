import * as T from 'three';
import {bakeRiverBed,riverBed} from '../blockout/shallows';
import type {WaterDisturbance} from '../blockout/sky';

// R3.3's finite near-bed atlas stops at x=50, before the last gravel
// eyot. Reuse the actual underwater triangles in a small second chart.
// Neither the main atlas nor the camera-space reflector is resampled.
export function gravelShoal(flight=false){
 const chart=new T.Uniform<T.DataTexture|null>(null),toes=new T.Uniform(new T.Vector4());
 const level=new T.Uniform(0),contact=new T.Uniform(1);
 const effect:WaterDisturbance={
  uniforms:{egBed:chart,egToes:toes,egActive:level,...(flight?{egContact:contact}:{})},
  declarations:'uniform sampler2D egBed; uniform vec4 egToes; uniform float egActive;'+(flight?'uniform float egContact;':''),
  slope:`
    float egLine=0.,egFoot=0.;
    if(egActive>.5 && distance(xz,egToes.xy)<2.1) {
     for(int i=0;i<2;++i){
      vec2 delta=xz-(i==0?egToes.xy:egToes.zw);
      float r=length(delta);
      float eddy=.5+.5*cos(1.72*t+float(i)*.68);
      float phase=r+.034*(bend-.5)-eddy*.052;
      float bank=exp(-pow(abs(phase-.29)*14.,2.));
      float tip=exp(-pow(abs(phase-.523)*11.,2.));
      float facing=smoothstep(-.18,.074,delta.y+.97*delta.x);
      float weight=(.24+.55*(1.-facing)+.17*bend)*(.71+.29*eddy);
      slope+=delta/max(r,.03)*.027*weight*(bank-.63*tip)${flight?'*egContact':''};
      egLine+=weight*(bank-.41*tip);
      egFoot+=exp(-r*r*24.);
     }
    }
    ${flight?'egLine*=egContact; egFoot*=egContact;':''}`,
  shade:`
    if(egActive>.5 && xz.x>49. && xz.x<70. && xz.y> -6. && xz.y<5.){
     vec2 chartUV=(xz-vec2(49.,-6.))/vec2(21.,11.);
     vec2 shelf=texture2D(egBed,chartUV).rg;
     float nearShore=(1.-smoothstep(.19,.41,.82*shelf.r))*
       (1.-smoothstep(1.37,2.35,2.1*shelf.g));
     float sand=n(xz*3.77+.81*slope);
     vec3 gravel=vec3(.112,.118,.093)*(.73+.36*sand+.13*bend);
     col=mix(col,gravel,nearShore*(.17+.105*sand));
     col*=1.-.36*egFoot;
     col+=vec3(.078,.078,.060)*egLine;
    }`,
 };
 function register(solids:T.Mesh[],feet:number[][]){
  const fan=solids.find(o=>o.name.startsWith('Distant gravel eyot'));
  if(!fan)throw Error('No waterline for the final gravel bank');
  const local=new T.Scene();
  bakeRiverBed(local,[fan],{width:420,height:220,x:49,z:-6,spanX:21,spanZ:11});
  chart.value=riverBed(local).depth;
  toes.value.set(feet[0][0],feet[0][2],feet[1][0],feet[1][2]);
 }
 return {effect,register,sync:(visible:boolean,strength=1)=>{level.value=visible?1:0;contact.value=strength;}};
}
