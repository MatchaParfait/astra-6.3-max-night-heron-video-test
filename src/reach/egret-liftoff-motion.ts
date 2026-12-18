/** All action cues are absolute film times. Nothing advances with a viewer's
 * frame count, shader clock, audio cursor, or preceding pose. */
import {beat,ease,clamp} from '../pose';

export const EGRET_STIR=278.10,EGRET_TOUCH=[278.995,279.035] as const;
type Key=readonly [number,number];
function slope(p:readonly Key[],i:number){
 if(i===0||i===p.length-1)return 0;
 const [t,a]=p[i],b=(a-p[i-1][1])/(t-p[i-1][0]),c=(p[i+1][1]-a)/(p[i+1][0]-t);
 return b*c>0?2*b*c/(b+c):0;
}
export function smoothKeys(p:readonly Key[],t:number){
 if(t<=p[0][0])return p[0][1];
 const i=p.findIndex(q=>q[0]>t);
 if(i<0)return p[p.length-1][1];
 const [a,x]=p[i-1],[b,y]=p[i],d=b-a,u=(t-a)/d,w=u*u,v=w*u;
 return (2*v-3*w+1)*x+(v-2*w+u)*d*slope(p,i-1)+(-2*v+3*w)*y+(v-w)*d*slope(p,i);
}
const flight:Key[]=[[278.35,0],[278.84,.14],[279.02,.30],[279.25,1.09],[279.58,2.86],[280.02,5.69],[280.49,9.4],[281.28,15.85]];
const altitude:Key[]=[[278.35,0],[278.80,-.38],[278.89,-.34],[278.98,-.222],[279.04,-.115],[279.14,.40],[279.25,.85],[279.45,1.29],[279.72,1.73],[279.96,2.04],[280.31,2.50],[280.64,2.90],[281.28,3.51]];
const tip:Key[]=[[278.1,0],[278.38,0],[278.88,.29],[279.07,.32],[279.43,.23],[280.17,.19],[281.28,.21]];
const flaps:Key[]=[[278.35,0],[278.61,.15],[278.87,1.02],[279.02,1.12],[279.25,-.61],[279.51,.94],[279.72,-.66],[279.95,1.08],[280.18,-.58],[280.44,.91],[280.67,-.52],[280.95,.84],[281.21,-.28]];
const neck:Key[]=[[278.1,0],[278.36,.04],[278.81,.83],[278.96,.55],[279.16,.39],[279.42,.76],[279.74,.96],[280.25,1],[281.2,1]];
export function egretMotion(t:number){
 const d=smoothKeys(flight,t),rise=smoothKeys(altitude,t)-.052*ease(t,279.35,279.89)*smoothKeys(flaps,t-.11);
 const deploy=ease(t,278.53,279.025), pitch=smoothKeys(tip,t);
 const fold=smoothKeys(neck,t);
 const wing=(phase:number)=>smoothKeys(flaps,t-phase);
 // Toe roots release independently. Ground contact is exactly static until
 // each T. No procedural strides, trim, disappearance or bill gape.
 const free=EGRET_TOUCH.map(x=>ease(t,x,x+.40));
 const trail=EGRET_TOUCH.map(x=>ease(t,x+.15,x+.72));
 const air=ease(t,279.12,279.78),turn=.30*ease(t,279.25,280.55);
 return {d,rise,deploy,pitch,fold,free,trail,air,turn,wing,bank:.096*beat(t,279.27,279.78,280.14,280.85),
  contact:1-ease(t,EGRET_TOUCH[0]-.04,EGRET_TOUCH[1]+.20),legs:t>=EGRET_STIR,
  phase:clamp(t-EGRET_STIR,0,4)};
}
