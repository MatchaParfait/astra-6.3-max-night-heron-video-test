export interface Pose {
 upright?:number; neck?:number; pitch?:number; yaw?:number; tilt?:number; body?:number; hop?:number; wings?:number;
 // Local compensation before the throat is skinned. No new motion on the
 // rest of the cast; absent on every pose except the late bank comparison.
 headSway?:number; headReach?:number;
 // Local thorax, centred at the hip axis; independently articulated from
 // head and the ground-locked pads in the late juvenile bank walk.
 thoraxTip?:number; thoraxCarry?:number; thoraxDrop?:number; gazeFollowsThorax?:number;
 gular?:number; headLift?:number; blink?:number; pupil?:number; puff?:number; step?:number; gape?:number; fish?:number; travel?:number;
}
export const clamp=(n:number,min=0,max=1)=>Math.min(max,Math.max(min,n));
export const ease=(t:number,a:number,b:number)=>{const x=clamp((t-a)/(b-a)); return x*x*(3-2*x);};
export const beat=(t:number,a:number,b:number,c:number,d:number)=>ease(t,a,b)-ease(t,c,d);
