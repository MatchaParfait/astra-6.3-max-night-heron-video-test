import type {Pose} from '../pose';
import {beat} from '../pose';
export function act2(t:number):Pose {
 const b=(a:number,c:number,d:number,e:number)=>beat(t,a,c,d,e);
 const focus=b(3.34,3.67,4.36,4.49),wind=b(4.06,4.35,4.47,4.61);
 const jab=b(4.47,4.60,4.94,5.15),recoil=b(4.97,5.16,5.18,5.35),bounce=b(5.15,5.31,5.33,5.55),emb=b(5.48,5.66,6.13,6.51);
 return {neck:.06+.10*focus-.055*wind+.94*jab+.14*bounce,pitch:.09+.19*focus-.17*wind+.67*jab-.32*recoil+.10*bounce,
 yaw:.07*focus-.33*emb,tilt:-.08*focus+.09*recoil+.15*emb,body:-.023*wind-.012*jab+.018*recoil,puff:.035*wind-.07*jab+.12*recoil,
 pupil:.68*focus+.23*jab-.9*emb,blink:b(5.05,5.10,5.16,5.24),gape:.65*b(4.46,4.55,4.60,4.66),wings:.09*recoil,fish:0};
}
