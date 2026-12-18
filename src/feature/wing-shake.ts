import {act4} from '../acts/startle';
import {beat,clamp,ease,type Pose} from '../pose';
import type {makeHeron} from '../bird';
import {articulate} from './wing-flex';

type Bird=ReturnType<typeof makeHeron>;
// All times are local to the knock (currently 116.60s), including negative
// pre-roll. Integral of the cubic rate ramp. No accumulated delta-time.
const rampIntegral=(u:number)=>u*u*u*(1-.5*u);
export function wingPhysicalTime(s:number) {
  if(s<=0)return s;
  if(s<.4)return s-.32*rampIntegral(s/.4);
  if(s<2.8)return .24+.2*(s-.4);
  if(s<3.4)return .72+.2*(s-2.8)+.48*rampIntegral((s-2.8)/.6);
  return s-2.32;
}

// The shoulder takes the strain before the wrist. The first beat on the
// return is much broader than the check at the end, not a periodic flap.
function chain(p:number,side:number){
  const t=p-(side>0?.026:0),strength=side<0?1:.952;
  const b=(a:number,c:number,d:number,e:number)=>beat(t,a,c,d,e);
  const main=b(.245,.612,.789,1.15);
  const check=b(.887,1.016,1.046,1.225);
  const billow=b(1.099,1.21,1.24,1.40);
  const opening=.969*main+.205*check+.106*billow+.033*b(1.29,1.366,1.382,1.51);
  const morph=ease(opening,.02,.98);
  const raise=b(.239,.558,.645,.851);
  const drive=b(.698,.872,.884,1.022);
  const pre=b(.183,.258,.271,.328);
  const shoulder=strength*(-.037*pre+.172*raise-.535*drive+.117*check-.054*billow);
  const sweep=.115*b(.25,.422,.446,.61)-.071*b(.563,.685,.72,.93)+.068*drive;
  const elbow=strength*(.213*b(.323,.51,.57,.724)-.214*b(.68,.822,.869,.976)
    +.14*b(.91,1,1.014,1.18)-.092*billow);
  const wrist=strength*(-.335*b(.319,.477,.525,.671)+.197*b(.554,.668,.732,.865)
    -.342*b(.795,.907,.921,1.02)+.175*b(.933,1.072,1.10,1.244));
  const fan=Math.min(1.24*morph,b(.279,.577,.798,1.087)+.076*b(.913,.99,1.005,1.091));
  return {t,side,opening,morph,shoulder,sweep,elbow,wrist,fan:clamp(fan)};
}

export function wingPose(p:number):Pose {
  if(p<=0)return act4(8.57+p);
  if(p>=2)return act4(10.57);
  const b=(a:number,c:number,d:number,e:number)=>beat(p,a,c,d,e);
  const watch=1-ease(8.57+p,8.56,8.65);
  const load=b(.155,.245,.265,.414);
  const turn=b(.098,.251,.335,.564);
  const alarm=b(.271,.581,.726,1.14);
  const brace=b(.974,1.131,1.155,1.333);
  const stand=ease(p,1.16,1.74);
  // Toe pressure and shoulder lead happen on the stone. Do not lift the
  // entire bird for the whole unfurl: only a short arc later in the beat.
  const u=clamp((p-.502)/.578);
  const hop=.214*4*u*(1-u);
  const flutter=b(1.136,1.224,1.229,1.316)-.58*b(1.252,1.324,1.33,1.496);
  const left=chain(p,-1),right=chain(p,1);
  return {
    upright:.28-.14*load-.163*alarm-.115*brace+.34*stand,
    neck:.036+.045*watch+.045*turn+.295*alarm+.033*stand+.022*flutter,
    body:-.081*load+.032*b(.29,.465,.503,.665)-.069*brace+.015*flutter,
    pitch:.115+.07*watch+.05*turn-.224*alarm+.13*brace-.105*stand-.024*flutter,
    yaw:.09*watch-.302*turn-.111*alarm-.066*brace+.11*b(1.26,1.44,1.53,1.94),
    tilt:.035*watch+.061*turn-.078*alarm+.066*brace+.042*flutter,
    blink:b(1.055,1.102,1.116,1.188),
    pupil:.46*watch-.87*b(.058,.108,.244,.577)-.29*b(.462,.61,.82,1.082)
      +.38*b(1.199,1.277,1.399,1.702),
    puff:.093*load-.035*alarm+.097*brace+.067*flutter,
    gape:.158*b(.39,.492,.69,.859),
    hop,wings:Math.max(left.opening,right.opening),
  };
}

/** Call immediately after bird.pose(wingPose(p),p), also on reverse seeks.
 * Any global repositioning of the actor is separate from this local pose. */
export function applyWingShake(bird:Bird,p:number) {
  articulate(bird,p,chain(p,-1),chain(p,1));
}
export type WingChain=ReturnType<typeof chain>;
