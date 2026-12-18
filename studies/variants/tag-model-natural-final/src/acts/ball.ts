import type {Pose} from '../pose';
import {ease as E} from '../pose';
export function act1(t:number): Pose {
 const s=(a:number,b:number)=>E(t,a,b);
 const pupil=-.25+1.22*s(.62,.78)-.12*s(.78,.94)-1.77*s(1.26,1.38)+1.02*s(1.84,1.93)+.73*s(2.30,2.57)-.83*s(4.25,4.65);
 return {neck:0,pitch:.075,body:-.045,pupil,blink:s(1.73,1.84)-s(1.96,2.10),puff:.15+.045*(s(1.70,1.95)-s(2.02,2.70))};
}
