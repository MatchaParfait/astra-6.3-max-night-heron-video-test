import type {Pose} from '../pose';
import {beat, ease} from '../pose';

// Station 3 shares the approved upright, tucked rest pose. All values below
// are absolute rig controls; the action clock is supplied by timeline.ts.
export function act3(t: number): Pose {
  const b = (a: number, c: number, d: number, e: number) => beat(t, a, c, d, e);
  const tuck = b(5.84, 6.03, 6.09, 6.31);
  const rise = b(6.12, 6.50, 7.24, 7.87);
  const reach = b(6.33, 6.74, 7.03, 7.24);
  const catchLook = b(7.01, 7.14, 7.38, 7.58);
  const lookAway = b(7.44, 7.58, 7.79, 8.07);
  const settle = b(7.81, 7.96, 8.03, 8.20);

  return {
    upright: .78 - .055 * tuck + .155 * rise,
    body: -.032 * tuck + .077 * rise - .022 * settle,
    neck: .018 + .59 * reach + .078 * catchLook,
    pitch: .138 + .045 * tuck + .145 * reach + .060 * catchLook + .052 * settle,
    yaw: -.10 + .22 * reach + .61 * catchLook - .15 * lookAway,
    tilt: .11 * reach - .16 * catchLook + .06 * lookAway,
    pupil: -.48 * ease(t, 5.89, 6.00) * (1 - ease(t, 7.01, 7.12)) + .77 * catchLook - .46 * lookAway,
    blink: .98 * b(7.52, 7.56, 7.60, 7.66),
    puff: -.045 * rise + .086 * settle,
    // No step, hop or travel: extend above the stone without moving the contact patches.
    wings: .027 * rise,
  };
}
