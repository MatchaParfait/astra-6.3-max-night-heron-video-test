import type {Pose} from '../pose'; import {ease} from '../pose';
export function act5(t:number):Pose {
 const s=(a:number,b:number)=>ease(t,a,b);
 const ramp=(a:number,d:number)=>{const x=Math.max(0,t-a);return x<d?x*x/(2*d):x-d/2;};
 const sneak=(ramp(9.08,.20)-ramp(10.13,.10))*1.25, getaway=(ramp(11.30,.24)-ramp(12.94,.12))*1.78;
 const step=sneak+getaway, phase=step*Math.PI*2;
 const moving=s(9.08,9.28)-s(10.13,10.23)+s(11.30,11.54)-s(12.94,13.06);
 const eyes=s(10.02,10.12)-s(11.02,11.10), stare=s(10.23,10.45)-s(11.10,11.27), innocent=s(11.17,11.32)-s(11.60,12.18);
 const bob=Math.cos(2*phase);
 return {fish:1,gape:.13,step,travel:.44*step,neck:.19+.08*stare+.11*innocent+moving*(.045-.042*bob),body:.022*moving*bob,
 pitch:-.065-.075*stare-.12*innocent+.036*moving*Math.sin(2*phase-.45),yaw:.78*stare-.16*innocent,tilt:-.13*stare+.028*Math.sin(phase),
 pupil:.94*eyes-.65*innocent,blink:s(10.82,10.88)-s(10.94,11.01),puff:.08*innocent};
}
