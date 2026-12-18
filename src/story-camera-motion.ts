import type {PerspectiveCamera} from 'three';
import {beat} from './pose';
import {STORY_CUES as cue} from './story-timing';

const rad = Math.PI / 180;
const pulse = (t:number, start:number, peak:number, end:number) =>
  beat(t, start, peak, peak, end);

/** Camera-local angles in radians. Use film seconds, never path time or a frame counter. */
export function storyCameraOffset(t:number) {
  // The operator shifts weight while picking up a new subject. Let the
  // original track alone carry the looks, reed reveal, held foot and coda.
  const carry = beat(t, 4.3, 5.4, 6.9, 8.4)
    + beat(t, 12.12, 12.9, 13.94, 15.45)
    + beat(t, 26.6, 28.2, 30.6, 33.2)
    + beat(t, 46.2, 48.5, 51.3, 54.2)
    + beat(t, 66.5, 68.2, 69.2, 70.5)
    + beat(t, cue.fishRelease, 82.7, 85.9, 89.4);
  const breathe = pulse(t, 16, 19.4, 23.2)
    + pulse(t, 33.2, 36.4, 39.95)
    + pulse(t, 60.1, 63.5, 66.5)
    + pulse(t, 74.8, 76.1, 77.62);
  const hand = carry + .42 * breathe;
  // Sub-degree, low-frequency wandering, not per-frame white noise.
  let pitch = hand * (.053 * Math.sin(1.74*t) + .024 * Math.sin(4.43*t + .6));
  let yaw = hand * (.064 * Math.sin(1.28*t + .7) + .023 * Math.sin(3.82*t));
  let roll = hand * .041 * Math.sin(1.97*t - .8);
  // Give the taller #3 crown breathing room at full extension. This is
  // an aim correction only; the approved route and timing do not move.
  pitch += .39 * beat(t, 34.1, 35.85, 40.65, 42.10);

  // Do not anticipate the hit. Catch up to the water down-right, then
  // correct toward the empty bill as it recoils, not toward a new cut.
  const water = t - cue.strike;
  const dip = pulse(water, .08, .205, .405);
  const catchBill = pulse(water, .31, .49, .88);
  pitch += -.216 * dip + .066 * catchBill;
  yaw += -.102 * dip + .038 * catchBill;
  roll += .058 * pulse(water, .105, .265, .61);

  // The wing flare lifts the camera late. Its weight drops just after
  // the feet touch, then dissipates; the quieter second sound gets no kick.
  const alarm = t - cue.reedsKnock;
  const lift = pulse(alarm, .095, .30, .57);
  const land = pulse(t - cue.landing, -.085, .083, .57);
  pitch += .345 * lift - .102 * land;
  yaw += -.086 * lift + .042 * land;
  roll -= .105 * pulse(alarm, .135, .34, .79);

  return {pitch:pitch*rad, yaw:yaw*rad, roll:roll*rad};
}

/** Call once immediately after setCamera resets the base pose for this sample. */
export function applyStoryCameraMotion(camera:PerspectiveCamera, t:number):void {
  const {pitch, yaw, roll} = storyCameraOffset(t);
  if (!pitch && !yaw && !roll) return;
  camera.rotateY(yaw);
  camera.rotateX(pitch);
  camera.rotateZ(roll);
  camera.updateMatrixWorld();
}
