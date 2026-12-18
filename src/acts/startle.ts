import {beat, clamp, ease, type Pose} from '../pose';

// The edit maps its single water cue (38.10 s) here, to action time 8.57.
// Ground contact belongs to the shared stage; do not add travel or a step.
export function act4(t:number):Pose {
  const b=(a:number,c:number,d:number,e:number)=>beat(t,a,c,d,e);
  const watch=b(7.88,8.30,8.56,8.65);
  const load=b(8.57,8.64,8.65,8.76);
  const u=clamp((t-8.65)/.42);
  const hop=.193*4*u*(1-u);
  const alarm=b(8.59,8.77,8.94,9.19);
  const brace=b(8.98,9.074,9.12,9.25);
  const settle=ease(t,9.19,9.60);
  const flare=b(8.66,8.85,8.94,9.17);
  return {
    upright:.28-.16*load-.15*alarm-.085*brace+.34*settle,
    neck:.036+.045*watch+.38*alarm+.033*settle,
    body:-.087*load-.072*brace+.020*b(9.17,9.28,9.31,9.46),
    pitch:.115+.07*watch-.28*alarm+.18*brace-.105*settle,
    yaw:.09*watch-.12*alarm+.07*b(9.27,9.40,9.58,9.84),
    tilt:.035*watch-.10*alarm+.035*brace,
    hop,wings:.725*flare,
    blink:b(9.055,9.092,9.115,9.168),
    pupil:.46*watch-.55*alarm+.24*b(9.17,9.24,9.46,9.66),
    puff:.078*load-.041*alarm+.073*brace,
    gape:.19*b(8.70,8.79,8.87,8.98),
  };
}
