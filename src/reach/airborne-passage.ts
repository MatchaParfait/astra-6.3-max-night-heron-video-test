import * as T from 'three';
import {createAirborneRig} from './airborne-rig';

// Source seconds on the uninterrupted, unretimed 281 s reach. The first
// and last sections are clear handles, NOT a second route for the camera.
export const AIRBORNE_SHOT = [67,75] as const;
export const AIRBORNE_EXPOSURE = [68.12,73.48] as const;

/** A shallow, oblique crossing from the west-bank crown to the far willow.
 * Positions are in river space. No camera-relative translation, per-frame
 * integration, scale change or opacity gate; both cutoffs are out of view.
 */
export function createAirbornePassage(scene:T.Scene) {
 const {root,update} = createAirborneRig();
 root.visible = false;
 scene.add(root);

 // A shorter cut can still keep wing frequency in real seconds by passing
 // its own elapsed time since the cut crossed AIRBORNE_EXPOSURE[0].
 function pose(t:number,enabled=true,wingSeconds=t-AIRBORNE_EXPOSURE[0]) {
  const [inPoint,outPoint] = AIRBORNE_EXPOSURE;
  root.visible = enabled && t>=inPoint && t<=outPoint;
  if (!root.visible) return;
  const s = t-70.55;
  // Ease into a very slight turn away from the bank, continuing well past
  // the edge. Point the sternum along the tangent, not along the screen.
  const bend = .20*s*s+.065*Math.sin(1.33*s);
  const drift = .40*s+.065*1.33*Math.cos(1.33*s);
  const dx = 14.30+.82*drift, dz = 14.92-.57*drift;
  const dy = -.125-.068*s;
  root.position.set(
   22.72+14.30*s+.82*bend,
   10.36-.125*s-.034*s*s,
   -13.02+14.92*s-.57*bend,
  );
  root.rotation.set(
   -.045+.028*Math.sin(1.51*s-.60),
   -Math.atan2(dz,dx),
   Math.atan2(dy,Math.hypot(dx,dz)),
   'YZX',
  );
  update(wingSeconds);
 }
 return {root,pose};
}
