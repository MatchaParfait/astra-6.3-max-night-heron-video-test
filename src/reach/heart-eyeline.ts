import {beat,clamp,ease,type Pose} from '../pose';
import type {ReachLeadFocus} from './sequence-cast';

export const EYELINE=[198.64,203.44] as const;
export const isEyeline=(t:number)=>t>EYELINE[0]&&t<EYELINE[1];

/** See the brown bird which has already moved on the trail. Solve a
 * head-only orientation in actor space, not a screen-left gesture or an
 * aim at the traveling camera. The front foot and the torso are owned
 * by the existing stalk rig's waiting state. */
export function followJuvenile(t:number,p:Pose,{head,target,heading,scale}:ReachLeadFocus):Pose{
 const eye=beat(t,198.64,198.93,200.83,202.05);
 const turn=beat(t,198.91,199.95,201.25,202.75);
 const lift=beat(t,198.96,199.65,201.24,202.70);
 const settle=beat(t,201.92,202.63,202.84,203.44);
 const c=Math.cos(heading),s=Math.sin(heading);
 const dx=target.x-head.x,dz=target.z-head.z;
 let localX=c*dx-s*dz,localZ=s*dx+c*dz;
 const baseYaw=p.yaw??0,basePitch=p.pitch??0;
 const offset=(.15+.42*(p.neck??.03))*scale;
 // The long beak swivels about a head that itself moves across the
 // collar. Correct the target ray for that shift before solving yaw.
 const first=Math.atan2(localX,localZ);
 localX-=offset*(Math.sin(first)-Math.sin(baseYaw));
 const yawGoal=clamp(Math.atan2(localX,localZ),-2.13,2.13);
 const elevation=Math.atan2(target.y-head.y-.065*lift*scale,Math.hypot(localX,localZ));
 const pitchGoal=clamp(.097*(p.upright??0)-Math.atan2(.149,.706)-elevation*.82,-.157,.095);
 const yaw=baseYaw+(yawGoal-baseYaw)*turn;
 return {...p,yaw,pitch:basePitch+(pitchGoal-basePitch)*turn+.059*settle,
   pupil:clamp((p.pupil??0)+Math.sign(yawGoal)*eye*(.90-.73*turn)-.24*settle,-1,1),
   tilt:(p.tilt??0)-Math.sign(yawGoal)*.058*turn,
   headLift:.069*lift-.011*settle};
}
