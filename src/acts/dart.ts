import type {Pose} from '../pose';
import {beat, ease} from '../pose';

/** Same calibrated contact shape used by stageBirds() for station 2. */
export const ACT2_CONTACT_ACTION_TIME = 4.61;
export const ACT2_CONTACT_POSE = {neck:1, pitch:.825, body:-.012} as const;

/** Input is the performance clock, not the camera clock or film seconds.
 * Board cue 18.18 s maps to ~4.6 here; hold just long enough that the 24 fps
 * frame following the cue captures both the closed bill-tip contact and ripple.
 * Omit step, travel and hop so the platform remains the rig's toe anchor.
 */
export function act2(t:number):Pose {
  const watch=beat(t,3.36,3.95,4.30,4.505);
  const drawBack=beat(t,4.055,4.31,4.385,4.51);
  const extension=ease(t,4.435,4.600);
  const recover=ease(t,4.635,4.965);
  const dart=extension-recover;
  const accept=1-dart;
  const check=beat(t,5.075,5.33,5.65,6.22);
  const recoil=beat(t,4.675,4.82,4.92,5.15);
  const settle=beat(t,4.92,5.065,5.13,5.31);
  const neck=.102+.128*watch-.089*drawBack-.083*recoil+.031*settle;
  const pitch=.176+.256*watch-.073*drawBack-.31*recoil+.052*settle;
  const body=-.034*drawBack+.025*recoil-.012*settle;
  return {
    neck:accept*neck+dart*ACT2_CONTACT_POSE.neck,
    pitch:accept*pitch+dart*ACT2_CONTACT_POSE.pitch,
    body:accept*body+dart*ACT2_CONTACT_POSE.body,
    yaw:accept*(-.37*check),
    tilt:accept*(.117*check-.031*recoil),
    pupil:.83*watch+.42*dart-.91*check,
    blink:beat(t,4.852,4.884,4.904,4.97),
    puff:accept*(.047*drawBack+.056*settle),
    // Snap closed before the tip touches the surface. The lower bill must
    // not penetrate while billWorld() still indicates a dry upper bill.
    gape:.42*beat(t,4.43,4.476,4.491,4.568),
  };
}
