import type {Pose} from '../pose';
import {beat} from '../pose';
export function act3(t:number):Pose {
 const b=(a:number,c:number,d:number,e:number)=>beat(t,a,c,d,e);
 const crouch=b(5.79,5.98,6.03,6.17),rise=b(6.02,6.31,7.76,8.01),toe=b(6.37,6.68,7.63,7.88),crane=b(6.17,6.55,7.01,7.13);
 const glance=b(7.27,7.36,7.42,7.52),caught=b(7.02,7.15,7.69,7.89),settle=b(7.97,8.06,8.08,8.27);
 return {neck:.48*rise+.29*toe+.09*caught,body:.095*rise+.11*toe-.055*crouch-.024*settle,
 pitch:-.18*rise+.22*crane+.18*caught+.11*settle,yaw:.69*crane-.12*caught+.44*glance,tilt:.26*crane-.14*caught+.08*glance,
 pupil:.9*b(5.87,5.95,6.93,7.02)-.54*caught+.76*glance,blink:b(7.65,7.71,7.77,7.84),puff:-.06*toe+.14*settle,
 wings:.075*toe,gape:.12*b(7.05,7.12,7.27,7.38)};
}
