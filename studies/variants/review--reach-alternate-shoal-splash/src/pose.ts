export interface Pose {
 upright?:number; neck?:number; pitch?:number; yaw?:number; tilt?:number; body?:number; hop?:number; wings?:number;
 gular?:number; headLift?:number; blink?:number; pupil?:number; puff?:number; step?:number; gape?:number; fish?:number; travel?:number;
}
export const clamp=(n:number,min=0,max=1)=>Math.min(max,Math.max(min,n));
export const ease=(t:number,a:number,b:number)=>{const x=clamp((t-a)/(b-a)); return x*x*(3-2*x);};
export const beat=(t:number,a:number,b:number,c:number,d:number)=>ease(t,a,b)-ease(t,c,d);
