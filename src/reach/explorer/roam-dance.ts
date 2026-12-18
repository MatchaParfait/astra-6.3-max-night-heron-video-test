import type * as T from 'three';
import {createAdultDance,FEATURE_ADULT_DANCE} from '../../feature/adult-dance';
import type {AdultMotion,AdultRig,Footing,Side} from '../../feature/adult-foot-contact';

const factors=[1,.82,.66,.50,.35,.23,.12,.035] as const;
const aimOffsets=[0,.25,-.25,.53,-.53,.81,-.81,1.21,-1.21] as const;

/** Use the same takeoff and landing rhythm at the viewer's current animal.
 * At a narrow shoal, switch sides or shorten the step before considering a
 * small turn. Never move the starting root to another rehearsed station. */
export function groundedDance(rig:AdultRig,floor:Footing,root:T.Vector3,yaw:number,stance?:AdultMotion){
 const y=floor(root.x,root.z);
 if(!Number.isFinite(y))return null;
 const entry=stance&&stance.feet.every(f=>f.planted)&&
   Math.hypot(stance.root.x-root.x,stance.root.y-y,stance.root.z-root.z)<.0059?stance:undefined;
 for(const offset of aimOffsets)for(const reach of factors)for(const side of [1,-1] as const satisfies readonly Side[]){
  try{
   const motion=createAdultDance(rig,floor,{
    ...FEATURE_ADULT_DANCE,center:[root.x,root.z],heading:yaw+offset,side,reach,entry,
   });
   return {motion,reach,side,turn:offset};
  }catch(err){
   // No supporting terrain for one of the actual proposed contacts.
   // A rig error is not a terrain fallback and should remain visible.
   if(!(err instanceof RangeError)||!err.message.startsWith('Adult action: no footing'))throw err;
  }
 }
 return null;
}
