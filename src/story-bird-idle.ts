import {beat, clamp, ease, type Pose} from './pose';

// Film-second accents, not additional action clocks. The shot is a relay:
// first the eye, then the bill, lastly the weight. A quiet bird is allowed
// to finish an exhale before the next one starts, never a shared sine loop.
type Accent = Pick<Pose,'body'|'puff'|'neck'|'pitch'|'yaw'|'tilt'|'wings'|'pupil'|'blink'>;
function add(base: Pose, accent: Accent): Pose {
  const result = {...base};
  for (const key of Object.keys(accent) as (keyof Accent)[]) {
    const delta = accent[key];
    if (!delta) continue;
    const value = (base[key] ?? (key === 'neck' ? .03 : 0)) + delta;
    if (key === 'pupil') result[key] = clamp(value, -1, 1);
    else if (key === 'blink' || key === 'neck' || key === 'wings') result[key] = clamp(value);
    else result[key] = value;
  }
  return result;
}

/** Apply after storyReaction and the shot's gaze overrides, before rig/foot IK.
 * Indices are zero-based. No state: reverse scrubs and 3× share the same poses. */
export function storyBirdIdle(index: number, base: Pose, t: number): Pose {
  if (!Number.isFinite(t)) return base;
  const b = (a: number, peak: number, hold: number, end: number) => beat(t, a, peak, hold, end);

  if (index === 0 && t < 15) {
    // 双白: hold the tucked silhouette. The eye catches the sound at 11.90
    // in the main shot; let the chest and chin follow it a fraction later.
    const air = b(-.68,.79,1.08,3.58) + .83*b(4.24,5.83,6.07,8.06) + b(8.81,10.68,10.94,12.35);
    const nod = b(4.52,5.51,5.90,7.54);
    const follow = b(12.13,13.19,13.38,15);
    return add(base, {
      puff:.032*air, body:.007*air+.012*follow,
      pitch:.028*nod-.025*follow, yaw:.045*follow,
      pupil:-.32*b(4.11,4.28,5.33,6.29),
      blink:b(4.47,4.60,4.66,4.90)+.24*b(9.25,9.76,10.03,10.47),
    });
  }

  if (index === 1 && t < 32) {
    // 独弯: a small test dip on the edge of the opening two-shot. On the
    // return pan the hunter is already looking down, before the empty snap.
    if (t < 23) {
      const test = b(.38,1.44,2.19,4.46);
      // Even when only a sliver of the back remains beside #1, let it breathe.
      const air = b(2.38,3.31,3.47,5.17)+.78*b(5.04,6.62,6.93,8.73)+b(9.07,10.52,10.76,13.42);
      const load = b(12.90,13.92,14.13,14.68);
      const track = b(16.94,17.56,18.05,19.25);
      const focus = b(20.05,21.48,21.89,23);
      return add(base, {
        neck:.041*test+.046*load+.031*track,
        pitch:.058*test+.066*load+.053*track-.022*focus,
        yaw:-.066*track+.041*focus, body:.008*air-.015*load-.009*track,
        puff:.031*air+.021*focus,
        pupil:.58*b(-.03,.35,1.77,2.62)+.64*b(12.56,13.15,14.11,14.54)
          +.39*b(16.67,16.87,17.66,18.35)-.37*b(20.27,20.49,20.90,21.88),
        blink:b(3.01,3.09,3.13,3.29)+b(16.29,16.37,16.40,16.57),
      });
    }
    // Preserve every input through draw-back, contact at 24.20 and recoil.
    if (t <= 25.24) return base;
    const shake = b(25.24,25.43,25.45,25.69)-.46*b(25.59,25.76,25.79,26.12);
    const search = b(28.37,29.25,30.12,32);
    return add(base, {
      tilt:-.116*shake, pitch:-.045*shake+.091*search,
      neck:.046*search, body:-.012*search, puff:.036*b(26.23,26.95,27.08,28.59),
      pupil:.68*b(27.96,28.22,29.66,31.18), blink:b(30.31,30.39,30.44,30.57),
    });
  }

  if (index === 2 && t > 14 && t < 64.2) {
    // 心形: hear the splash, cock the head as the camera arrives. Only
    // eyes move over the high extension; preserve the faired throat profile.
    if (t < 23.62) {
      const air = b(14,15.66,16.09,18.25)+.71*b(20.14,21.24,21.51,23.62);
      const side = b(18.02,18.79,19.52,21.10);
      return add(base, {
        body:.009*air, puff:.027*air, yaw:.058*side, tilt:-.036*side,
        pupil:-.51*b(17.67,17.94,19.09,20.23), blink:b(21.82,21.94,21.97,22.17),
      });
    }
    if (t < 25.94) return base;
    const listen = b(25.94,26.71,27.43,29.40);
    const lean = b(28.86,29.48,29.81,31.26);
    const pretend = b(46.71,47.38,48.62,50.17);
    const glance = b(49.42,49.89,50.42,52.5);
    // #3's tail still grazes the left edge as #4 jumps. A delayed ruffle
    // answers the landing, without turning this into a second startle.
    const air = b(50.85,52.38,52.59,54.31)+.72*b(54.93,56.23,56.40,58.34)+b(60.34,61.78,62.12,64.2);
    const ruffle = b(59.10,59.39,59.53,60.56);
    return add(base, {
      tilt:.091*listen-.057*glance, neck:.039*lean+.034*glance,
      yaw:-.061*lean-.094*pretend+.082*glance, pitch:.037*lean-.043*pretend,
      puff:.046*b(46.25,47.14,47.42,49.37)+.027*air+.043*ruffle,
      body:.008*air+.013*ruffle,
      pupil:.38*b(28.36,28.56,28.94,29.51)+.67*b(34.72,34.95,35.66,36.19)
        -.25*b(37.27,37.51,38.04,38.63)+.29*b(38.70,38.97,39.30,39.87)
        -.45*b(46.42,46.77,47.83,48.41)
        +.61*b(49.03,49.23,50.11,51.45),
      blink:b(36.53,36.61,36.65,36.79)+b(48.38,48.46,48.50,48.68),
    });
  }

  if (index === 3 && t > 49.58 && t < 72.20) {
    // 三梳: the gaze catches the hand-off. Compress nothing until the
    // existing 58.40 startle. The second sound gets only an eye correction.
    if (t < 57.52) {
      const air = b(50.46,52.07,52.35,55.91)+.42*b(54.79,55.98,56.12,57.52);
      const settle = b(50.02,50.71,51.04,52.96);
      return add(base, {
        body:.008*air, puff:.032*air, pitch:-.029*settle, tilt:.047*settle,
        pupil:-.68*b(49.58,49.86,50.78,51.48), blink:b(52.42,52.55,52.58,52.81),
      });
    }
    if (t <= 61.38) return base;
    if (t >= 70.24) return add(base,{pupil:-.21*b(71.28,71.50,71.71,72.20)});
    const fold = b(61.38,61.79,61.88,62.77);
    const air = b(62.26,63.13,63.29,64.86)+.68*b(66.03,67.35,67.57,70.24);
    const check = b(65.94,66.52,67.25,69.42);
    return add(base, {
      wings:.109*fold, puff:.057*fold+.037*air, body:-.015*fold+.009*air,
      tilt:-.053*fold+.048*check, yaw:-.080*check, pitch:.039*check,
      pupil:-.55*b(62.08,62.30,63.05,63.50)-.45*b(65.54,65.81,66.98,68.14),
      blink:b(64.18,64.28,64.34,64.54),
    });
  }

  if (index === 4 && t > 73.35) {
    // 回钩: do not move the fish into view early, or interrupt the clean
    // reveal and the arrested step. Preserve the actor's own guilty blink.
    if (t < 74) return add(base,{pupil:.51*b(73.35,73.53,73.69,74)});
    if (t <= 74.75 || (t >= 78 && t <= 81)) return base;
    if (t < 78) {
      const step = b(74.89,75.49,75.61,76.42);
      return add(base, {
        body:-.012*step, puff:.036*step, tilt:.034*step,
        pupil:.56*b(74.82,75.06,75.82,76.55)-.31*b(76.81,77.04,77.23,77.65),
      });
    }
    const haste = b(81.19,81.82,82.11,83.21);
    const rest = b(85.17,86.02,86.29,88.65);
    const behind = b(88.42,89.13,90.84,92.79);
    const air = .78*b(88.93,89.83,90.05,91.52)+b(92.17,93.55,93.82,95.27)
      +.66*b(98.52,99.91,100.12,103.12);
    const echo = b(95.33,95.81,96.68,97.81);
    const keep = ease(t,97.46,98.67);
    return add(base, {
      body:.009*haste-.019*rest+.009*air-.016*keep, puff:.034*rest+.025*air+.045*keep,
      neck:-.027*rest-.031*behind+.014*echo-.058*keep,
      pitch:-.034*rest-.027*behind+.050*echo-.048*keep,
      yaw:-.149*behind-.053*keep, tilt:.047*haste-.072*behind,
      pupil:.47*b(81.28,81.49,82.32,83.38)-.30*b(84.08,84.31,84.68,85.49)
        -.89*b(88.04,88.26,90.78,91.72)-.68*b(95.09,95.32,96.77,97.34)
        +.43*ease(t,97.49,98.12),
      blink:b(86.46,86.57,86.60,86.78)+b(90.73,90.80,90.83,90.97)
        +.53*b(99.49,99.70,99.89,100.43),
    });
  }
  return base;
}
