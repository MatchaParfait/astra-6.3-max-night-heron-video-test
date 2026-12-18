import type {Pose} from '../pose';
import {beat,clamp,ease} from '../pose';
export function act4(t:number):Pose {
 const b=(a:number,c:number,d:number,e:number)=>beat(t,a,c,d,e);
 const peer=b(7.82,8.32,8.56,8.72), crouch=b(8.55,8.64,8.64,8.72), alarm=b(8.62,8.76,9.00,9.21);
 const u=clamp((t-8.65)/.42), hop=4*.335*u*(1-u), squash=b(9.04,9.12,9.125,9.27), rebound=b(9.16,9.29,9.29,9.45), dignity=ease(t,9.28,9.61);
 const flare=b(8.68,8.82,8.85,9.13), flap=b(9.01,9.10,9.11,9.28);
 return {neck:.06+.10*peer+.51*alarm+.12*dignity,pitch:.055+.27*peer-.32*alarm+.25*squash-.12*rebound-.10*dignity,
 yaw:.22*peer-.18*alarm+.35*b(9.24,9.36,9.43,9.62),tilt:.13*peer-.22*alarm+.12*squash,body:-.085*crouch-.12*squash+.041*rebound,hop,
 wings:.92*flare+.28*flap,blink:b(9.045,9.095,9.15,9.22)+b(9.45,9.51,9.56,9.63),
 pupil:.57*peer-.38*alarm+.91*b(9.20,9.27,9.44,9.56),puff:.055+.075*crouch+.13*squash-.05*alarm,gape:.52*b(8.68,8.78,8.91,9.08)};
}
