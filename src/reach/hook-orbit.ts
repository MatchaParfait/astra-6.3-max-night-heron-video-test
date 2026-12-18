import type {makeHeron} from '../bird';
import {beat,clamp,type Pose} from '../pose';

type Bird=ReturnType<typeof makeHeron>;
export const COVE_LOOK=[150.10,151.25] as const;

/** One discrete look at the close water line, not a follow of the camera
 * or a second body accent. The eye commits before the bill dips, then the
 * head relaxes without a second bob.
 */
export function orbitLook(p:Pose,t:number):Pose {
  if(t<=COVE_LOOK[0]||t>=COVE_LOOK[1])return p;
  const eye=beat(t,150.10,150.22,151.02,151.25);
  const bow=beat(t,150.24,150.57,150.73,151.19);
  const aim=beat(t,150.31,150.61,150.76,151.15);
  return {
    ...p,
    pupil:clamp((p.pupil??0)-.86*eye,-1,1),
    pitch:(p.pitch??0)+.138*bow,
    yaw:(p.yaw??0)-.061*aim,
    tilt:(p.tilt??0)+.023*aim,
  };
}

/** Only a caller-selected copy of #5 receives the addition; apply it
 * upstream, so applyAct5 retains its two solved soles and original mouth
 * / fish contact, and the neck loft follows the head without a seam.
 * No replacement rig and no extra pose in the main player.
 */
export function installOrbitLook(bird:Bird,enabled:()=>boolean) {
  if(bird.root.name!=='5 回钩')throw new Error('Cove look only belongs to #5.');
  const original=bird.pose;
  bird.pose=(p,t)=>original(enabled()?orbitLook(p,t):p,t);
}
