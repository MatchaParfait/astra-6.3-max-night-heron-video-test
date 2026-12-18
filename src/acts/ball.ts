import type {Pose} from '../pose';
import {ease} from '../pose';

/** #1 双白. t is the action clock (see timeline.ts), not the camera clock. */
export function act1(t:number):Pose {
  const cue=(start:number,end:number)=>ease(t,start,end);

  // Acquire the passing camera on the visible eye's left edge. Hold,
  // then track slightly back across the iris as the camera moves away.
  const pupil=.61
    -1.54*cue(.72,.94)
    -.05*cue(.94,1.22)
    +.34*cue(1.28,1.68)
    +1.25*cue(1.69,1.79);

  // A single quick blink seals the return. No root/neck animation: the
  // fixed chest, bill, and feet sell the tucked bird pretending not to look.
  const blink=cue(1.79,1.865)-cue(1.875,1.975);
  return {neck:0,pitch:.093,body:-.035,pupil,blink};
}
