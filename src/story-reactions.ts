import {beat, clamp, type Pose} from './pose';

// Secondary beats are on the film clock. They are additive to the
// existing performance so the water contact, takeoff, and walk keep
// their original action-clock timing. Indices match stageBirds.
export function storyReaction(index: number, pose: Pose, filmTime: number): Pose {
  if (!Number.isFinite(filmTime)) return pose;
  const t = filmTime;

  if (index === 0) {
    // First ripple (1.15s): a small down-glance, before the camera track.
    const notice = beat(t, 1.19, 1.46, 2.31, 3.22);
    if (!notice) return pose;
    return {
      ...pose,
      pitch: (pose.pitch ?? 0) + .045 * notice,
      pupil: clamp((pose.pupil ?? 0) - .59 * notice, -1, 1),
    };
  }

  if (index === 2) {
    // Pick up #2's 24.20s splash while still in the background. This
    // is only a glance: no extra extension before the featured peek.
    const notice = beat(t, 24.30, 24.56, 25.31, 27.48);
    if (!notice) return pose;
    return {
      ...pose,
      yaw: (pose.yaw ?? 0) + .115 * notice,
      pitch: (pose.pitch ?? 0) + .067 * notice,
      pupil: clamp((pose.pupil ?? 0) - .65 * notice, -1, 1),
    };
  }

  if (index === 3) {
    // A late eye flick gives the coming beat an eyeline without
    // starting the compression or wings before the 58.40s sound.
    const notice = beat(t, 57.52, 57.83, 58.07, 58.40);
    if (!notice) return pose;
    return {
      ...pose,
      pupil: clamp((pose.pupil ?? 0) + .37 * notice, -1, 1),
    };
  }

  return pose;
}
