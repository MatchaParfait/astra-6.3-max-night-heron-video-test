import type {makeHeron} from '../bird';
import {track,type TrackKnot} from '../feature/route';
import {beat,type Pose} from '../pose';

export const MID_SHOT=[170,182] as const;
// Times on the original 281s clock, not physical slow-motion time.
// pitch / reach / yaw / ear cant / compensating head lift. The side eye
// catches #5 still in the gap; its fish goes behind reeds before the
// juvenile turns towards the stone, not towards the orbiting camera.
const look:readonly TrackKnot[]=[
 [170,   .140,.080, .000, .000,.000],
 [170.70,.188,.157, .008, .009,.002],
 [171.14,.178,.116, .000, .006,.019],
 [171.34,.096,.202,-.238, .021,.027],
 [171.66,.018,.230,-.493, .064,.007],
 [172.05,.012,.175,-.522, .068,.003],
 [172.70,.034,.149,-.491, .038,.004],
 [173.25,.078,.126,-.285,-.008,.015],
 [173.84,.091,.163,-.175,-.017,.016],
 [174.37,.111,.126,-.154,-.006,.022],
 [174.74,.202,.118, .038,-.054,.017],
 [175.13,.341,.228, .279,-.066,.004],
 [175.46,.359,.256, .297,-.040,.003],
 [175.98,.356,.180, .263,-.016,.012],
 [176.67,.329,.130, .211, .005,.021],
 [177.49,.275,.194, .114, .029,.016],
 [178.35,.247,.181, .055, .018,.022],
 [179.04,.228,.102, .042, .002,.014],
 [179.54,.132,.176,-.042,-.030,.009],
 [180.33,.118,.130,-.074,-.017,.006],
 [181.14,.136,.105,-.027, .013,.004],
 [182,   .140,.080, .000, .000,.000],
];
// The shoulder line comes after the look. Measured toe exchanges at
// 170.8 / 171.6 / 172.4 / 173.3 / 174.3 / 175.6 / 177.2 / 179.2 /
// 181.1; carry through the transfers, never pause the pelvis per foot.
// Upright and vertical offset only; the existing path and sole solve own
// every world translation. The old .014 body undercurrent is retained.
const carry:readonly TrackKnot[]=[
 [170,.540,0],[170.9,.394,.008],[171.59,.378,.012],
 [172.17,.436,.004],[172.68,.453,.003],[173.41,.406,.012],
 [174.06,.427,.013],[174.55,.422,.004],[175.24,.352,.018],
 [175.76,.316,.011],[176.56,.339,.020],[177.33,.324,.009],
 [178.44,.378,.011],[179.23,.369,.004],[180.39,.427,.012],
 [181.12,.445,.002],[182,.540,0],
];
export function midJuvenile(t:number,p:Pose):Pose{
 if(t<=MID_SHOT[0]||t>=MID_SHOT[1])return p;
 const [pitch,neck,yaw,tilt,headLift]=track(look,t);
 const [upright,shift]=track(carry,t);
 const pupil=-.79*beat(t,170.96,171.13,171.44,172.89)
    +.77*beat(t,174.18,174.37,174.79,176.37)
    -.28*beat(t,179.01,179.25,179.52,180.18);
 return {...p,pitch,neck,yaw,tilt,headLift,upright,pupil,body:(p.body??0)+shift,
  blink:Math.max(p.blink??0,beat(t,174.60,174.67,174.72,174.82)),
  puff:(p.puff??0)+.015*beat(t,171.90,172.51,172.82,173.90)};
}

// Attach only to this film's brown juvenile. Work upstream of mantle,
// folded wings and foot contacts. No local offsets persist after a seek.
export function installMidJuvenile(bird:ReturnType<typeof makeHeron>,enabled=()=>true){
 if(!bird.root.name.startsWith('褐羽（'))throw Error('Expected the reach juvenile.');
 const pose=bird.pose;
 bird.pose=(p,t)=>pose(enabled()?midJuvenile(t,p):p,t);
}
