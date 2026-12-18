import * as T from 'three';
import {beat,clamp} from '../pose';
import type {WaterDisturbance} from '../blockout/sky';

export const PLATE=[195,202] as const;
export const REFERENCE=198.64;
// Guard band for the future cut. The screen edges, not this flag, carry the
// entrance and exit. Timeline seconds: R3.3's bridge retime has ended by now.
export const AMBIENT=[185,206.4] as const;
const power=(f:number)=>{const u=clamp(f);return u*u*u*(10+u*(6*u-15));};
const kicks=[184.2,185.12,186.03,187.17,188.2,189.05,190.12,191.17,192.31,
  193.43,194.23,194.94,195.65,196.29,197.02,197.69,198.54,199.27,200.01,
  200.89,201.55,202.16,202.82,203.63,204.36,205.15,206.04,206.91,207.79]
  .map((t,i)=>({t,side:i%2?1:-1,dist:(i<9?.067:.119)+.017*Math.sin(i*4.74+.1),
    stroke:.531+.036*Math.cos(i*3.03-.7)}));
const advance=(t:number)=>{
  // Integral of the ease-in to the open channel. Drift remains positive
  // between paddle strokes. No pose, water or path state accumulates.
  const u=clamp((t-192.5)/3);
  return (t-REFERENCE)*.132+.274*(3*u*u*u*(1-u*.5)+Math.max(t-195.5,0))
    +kicks.reduce((x,k)=>x+k.dist*power((t-k.t)/k.stroke),0);
};
const mark=advance(REFERENCE),curve=.021;
function point(t:number){
  const d=advance(t)-mark;
  return {x:32.08+d,z:1.76-.28*d+curve*d*d,slope:-.28+2*curve*d};
}
const taps=kicks.map(k=>{
  const t=k.t+.236,{x,z,slope}=point(t),c=1/Math.hypot(1,slope);
  return {t,x:x+c*(-.40+k.side*.192*slope),z:z+c*(-.40*slope-k.side*.192),w:k.dist*8.4};
});
export function shelduckPose(t:number){
  const p=point(t);
  let bank=0,press=0,rise=0;
  const paddles=[{back:0,open:0,fold:0},{back:0,open:0,fold:0}];
  for(const k of kicks){
    const u=(t-k.t)/k.stroke;
    if(u<-.41||u>1.93)continue;
    const f=paddles[k.side>0?1:0],pressure=beat(u,.01,.406,.486,.983);
    f.open+=beat(u,-.12,.18,.59,.9);
    f.fold+=beat(u,.55,.82,1.05,1.65);
    f.back+=beat(u,-.16,.76,.85,1.56);
    bank+=k.side*(beat(u,.056,.64,.734,1.39)-.17*beat(u,1.03,1.46,1.54,1.9));
    rise+=beat(u,.07,.43,.51,.88)-.65*beat(u,.49,.93,1.06,1.62);
    press+=pressure;
  }
  const s=t-REFERENCE,slow=Math.sin(s*2.33-.51);
  const roll=.0131*bank+.0075*Math.sin(s*1.903+.45);
  const pitch=.009*Math.sin(s*2.73-.25)-.0092*rise;
  const yaw=Math.atan2(1,p.slope)+.009*bank+.006*slow;
  // A single look toward the bank. The eye returns ahead of the bill; the
  // head actively levels itself while each submerged foot transfers load.
  const scan=beat(t,196.85,197.65,198.02,198.86);
  const settle=beat(t,198.82,199.41,199.64,200.42);
  const raise=beat(t,196.64,197.54,197.93,198.74);
  return {...p,t,roll,pitch,yaw,paddles,press,heave:.0088*slow+.0032*Math.sin(4.74*s)+.0041*rise,
    gaze:.28*scan-.093*settle+.026*Math.sin(s*2.10+.31)-.010*bank,
    bob:.038*raise-.016*settle+.0032*rise,
    nod:.073*settle-.042*scan+.007*Math.sin(s*2.83+.16)-.83*pitch,
    tilt:-.81*roll-.038*scan,reach:.021*settle-.020*raise+.006*rise,
    eye:beat(t,196.75,197.08,198.01,198.50)-.45*beat(t,198.62,199.14,199.38,200.10),
    blink:Math.max(beat(t,195.79,195.85,195.87,195.945),beat(t,199.81,199.875,199.90,199.99))};
}
export type ShelduckPose=ReturnType<typeof shelduckPose>;

/** Use the existing reflector once, perturbing only the local normal and
 * reflected brightness. Y=0 remains the waterline in both inspector and shot. */
export function shelduckWake(){
  const line=new T.Vector4(),load=new T.Vector4();
  const pulses=Array.from({length:4},()=>new T.Vector4());
  function apply(p?:ShelduckPose){
    load.x=p?1:0;if(!p)return;
    line.set(p.x,p.z,p.slope,curve);load.set(1,p.press,p.roll,p.heave);
    let i=0;
    for(const a of taps){
      const age=p.t-a.t;
      if(age>=0&&age<2.21)pulses[i++].set(a.x,a.z,age,a.w);
    }
    while(i<pulses.length)pulses[i++].set(0,0,0,0);
  }
  const effect:WaterDisturbance={
    uniforms:{sdLine:{value:line},sdLoad:{value:load},sdPulse:{value:pulses}},
    declarations:`
      uniform vec4 sdLine, sdLoad, sdPulse[4];
      float sdBell(float q){return exp(-q*q);}`,
    slope:`
      vec2 sdD=xz-sdLine.xy;
      float sdTrace=0.,sdShadow=0.,sdAA=min(.064,.29*length(fwidth(xz)));
      if(sdLoad.x>.5 && dot(sdD,sdD)<21.){
        vec2 f=normalize(vec2(1.,sdLine.z)),l=vec2(-f.y,f.x);
        float u=dot(sdD,f),v=dot(sdD,l)-sdLine.w*sdD.x*sdD.x*f.x;
        float astern=.99-u, aft=max(0.,astern);
        float chop=n(xz*vec2(7.,11.)-vec2(.53,.47)*t);
        float fuzz=(bend-.5)*(.018+.042*aft)+(.014+.009*aft)*(chop-.5);
        float wing=.339*(1.-exp(-5.*aft))+.246*aft;
        float v0=abs(v)-wing+fuzz;
        float w=.019+.011*aft+sdAA;
        float life=smoothstep(.04,.27,astern)*(1.-smoothstep(1.27,4.11,aft));
        float bright=sdBell(v0/w),dip=sdBell((v0+.082+.02*aft)/(1.57*w));
        float foam=sdBell((v0+.18+.026*aft)/(1.31*w));
        float gain=life*(.33+.28*wind+.35*chop+.22*sdLoad.y*(1.-smoothstep(.33,1.18,aft)));
        slope+=(l*sign(v)+.278*f)*gain*(.048*bright-.029*dip+.013*foam);
        sdTrace+=gain*(bright-.20*dip+.27*foam);
        // Waterline of the duck, not the heron's narrow breast. The aft
        // leaves sit above the surface and must not have a second dark rim.
        float hull=length(vec2((u-.131)/(.857-.65*sdLoad.w),
          (v-sdLoad.z*.095)/(.467-.023*smoothstep(.29,.8,u))))+.012*(bend-.5);
        sdShadow=1.-smoothstep(.94,1.23,hull);
        float contact=sdBell((hull-1.023)/(.032+sdAA));
        slope+=contact*.037*(sign(v)*l+f*.51*u);
        sdTrace+=contact*(.26+.78*chop+.21*bend);
        for(int i=0;i<4;i++){
          vec4 tap=sdPulse[i];vec2 q=xz-tap.xy;
          float r=length(q),age=tap.z;
          float h=r-(.068+.39*age)+fuzz*.55;
          float g=tap.w*smoothstep(.065,.34,age)*(1.-smoothstep(.42,2.21,age))*
            (1.-smoothstep(-.04,.29,dot(q,f)));
          float arc=sdBell(h/(.038+.014*age+sdAA));
          float echo=sdBell((h+.133)/(.061+.023*age+sdAA));
          slope+=q/max(.04,r)*g*(.031*arc-.021*echo);
          sdTrace+=g*(.57*arc-.18*echo);
        }
      }`,
    shade:`
      if(sdLoad.x>.5){
        col*=1.-.266*sdShadow;
        col+=vec3(.061,.079,.079)*sdTrace*(.55+.6*bend);
      }`,
  };
  return {effect,apply};
}
