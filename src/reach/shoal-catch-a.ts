import * as T from 'three';
import {beat,clamp,ease,type Pose} from '../pose';
import type {makeYoungHeron} from '../young-heron';
import type {WaterDisturbance} from '../blockout/sky';
import {finishCaughtFish} from '../feature/fish-finish';
import {V} from '../loft';

type Rig=ReturnType<typeof makeYoungHeron>;
type Tap=Required<Pick<Pose,'pitch'|'neck'|'upright'|'body'>>;
const {sin,cos,PI,sqrt}=Math;
const f=(t:number,a:number,b:number)=>ease(t,a,b);
const mix=T.MathUtils.lerp;
const catchAt=52.21,release=52.255;
const b=(t:number,a:number,c:number,d:number,e:number)=>beat(t,a,c,d,e);
const scale=.935;
const hinge=V(0,-.035,.107),side=V(1,0,0),up=V(0,1,0);
const Q=()=>new T.Quaternion();
const key=V(.035,-.035,0);
const pitchAt=(tap:Tap)=>tap.pitch+.048;
// Follow the two real surfaces (the jaw rotates about this local hinge,
// not the world origin). The tip of the closed bill is not a grip.
function grip(gape:number){
 const top=V(0,-.1174,.62);
 const bottom=top.clone().sub(hinge).applyAxisAngle(side,gape*.38).add(hinge);
 return top.lerp(bottom,.5);
}
const lowerTip=(gape:number)=>V(0,-.149,.706).sub(hinge).applyAxisAngle(side,.38*gape).add(hinge);
function jaw(t:number){
 return .615*f(t,51.91,52.116)-.209*f(t,52.13,catchAt)
   +.056*b(t,53.33,53.43,53.47,53.58)+.194*b(t,53.67,53.86,54.04,54.25)
   -.406*f(t,54.04,54.28);
}

// Keep the approved observation, then separate the eye, lunge, recovery
// and swallow. No foot travel, time warp, hop, global look or body teleport.
function fishingPoseA2(t:number,p:Pose,tap:Tap):Pose{
 if(t<=49||t>=55)return p;
 const strike=f(t,51.64,51.87),g=strike*(1-f(t,54.4,55));
 const set=b(t,49.18,49.79,50.25,51.86),watch=b(t,50.31,50.62,51.56,51.94);
 const tilt=b(t,53.55,53.905,54.125,54.47),swallow=b(t,54.035,54.238,54.31,54.74);
 const pull=f(t,release,52.739),check=b(t,52.57,52.798,52.844,53.154);
 const twitch=b(t,53.247,53.388,53.461,53.681);
 const mixin=(k:keyof Pose,q:number)=>mix(p[k]??0,q,g);
 return {...p,
  upright:mixin('upright',.111+(.01-.111)*f(t,51.80,52.13)+.235*f(t,52.34,53.081)+.095*f(t,53.50,54.08)+.106*f(t,54.11,54.47)),
  body:mixin('body',-.025+.013*f(t,51.76,52.19)+.020*f(t,52.39,52.859)-.011*twitch-.008*f(t,53.36,53.87)),
  pitch:mixin('pitch',.502+(pitchAt(tap)-.502)*f(t,51.904,52.20)
    -(pitchAt(tap)-.273)*f(t,52.242,52.677)-.043*check+.034*twitch-.435*tilt-.128*f(t,53.52,54.45)+.057*swallow),
  neck:mixin('neck',.546+.414*f(t,51.764,52.15)-.585*pull-.028*check+.012*twitch-.073*f(t,53.42,54.35)+.027*tilt-.161*swallow),
  yaw:.079*set-.021*watch+mixin('yaw',-.161*b(t,52.39,52.91,53.18,53.75)+.109*f(t,54.07,54.64)),
  tilt:-.038*watch+mixin('tilt',-.062*check+.063*twitch-.034*tilt),
  puff:mixin('puff',.017*check+.031*swallow+.011*twitch),
  blink:mixin('blink',.89*b(t,52.07,52.12,52.165,52.224)+.91*b(t,54.12,54.184,54.212,54.316)),
  pupil:clamp((p.pupil??0)*(1-strike)+.20*set+.19*watch-.23*check+.39*twitch+.16*swallow,-1,1),
  gape:jaw(t),
 };
}


type Trial='a2'|'a3';
const oldPose=fishingPoseA2;
// Units are the existing film clock, not a different playback speed. One
// regrip, then the independently delayed front-to-back gular passage.
const turnHead=(t:number)=>b(t,53.46,53.675,53.734,53.93);
const brace=(t:number)=>b(t,53.692,53.832,53.922,54.117);
const liftHead=(t:number)=>b(t,53.835,54.047,54.158,54.546);
const relax=(t:number)=>b(t,54.18,54.382,54.495,54.86);
const reseat=(t:number)=>f(t,53.515,53.798);
const swallowFeed=(t:number)=>.196*reseat(t)+.804*f(t,53.993,54.338);
function gapeAt(t:number,trial:Trial){
 if(trial==='a2'||t<53.36)return jaw(t);
 // Only one regrip: the first opening tips the head in, one short closure
 // steadies it, and the second opening clears the thickest shoulder.
 return .406+.29*b(t,53.36,53.658,53.685,53.878)
    -.159*b(t,53.392,53.535,53.685,53.841)
    +.156*b(t,53.892,54.052,54.213,54.40)-.406*f(t,54.19,54.438);
}
export function fishingPose(t:number,p:Pose,tap:Tap,trial:Trial='a2'):Pose{
 const base=oldPose(t,p,tap);
 if(trial==='a2'||t<53.36||t>=55)return base;
 const re=turnHead(t),st=brace(t),raise=liftHead(t),settle=relax(t);
 const was=b(t,53.55,53.905,54.125,54.47),oldGulp=b(t,54.035,54.238,54.31,54.74);
 const blend=1-f(t,54.64,55);
 return {...base,
  pitch:(base.pitch??0)+blend*(.435*was-.12*re+.036*st-.324*raise-.057*oldGulp+.036*settle),
  yaw:(base.yaw??0)+blend*(.057*re-.041*raise),
  tilt:(base.tilt??0)+blend*(.034*was-.036*re+.015*raise),
  neck:(base.neck??0)+blend*(-.027*was+.161*oldGulp+.041*st+.025*raise-.119*settle),
  upright:(base.upright??0)+blend*(.022*raise-.022*settle),
  puff:(base.puff??0)+blend*(-.031*oldGulp+.011*settle),
  blink:(base.blink??0)+blend*(-.91*b(t,54.12,54.184,54.212,54.316)+.71*b(t,54.22,54.291,54.317,54.43)),
  gular:f(t,54.106,54.685),gape:gapeAt(t,trial),
 };
}


// Frozen solution of the exposed gape between the two actual bill skins.
// No fish scaling, masking, phase shift, or change to the water rig.
const guide=[
 [53.25,0,0,0,0,0],
 [53.39,0.13,0,0.66,-0.005,0.006],
 [53.49,0.13,0.08,0.83,-0.006,0.012],
 [53.6,0.045,0.24,0.95,0,0.013],
 [53.72,0,0.13,1.41,0,0.022],
 [53.82,0,0.12,1.42,0,0.037],
 [53.96,0,0.12,1.38,0,0.045],
 [54.04,0,0.13,1.382,0,0.038],
 [54.08,0,0.15,1.54,0.025,0.055],
 [54.115,-0.15,0.15,1.64,0.049,-0.015],
 [54.15,-0.12,0.08,1.56,0.013,-0.018],
 [54.22,0,0,0,0,0]
] as const;
// Fish centre in head space and the corresponding lower-hinge clearance.
const oralFit=[
 [-0.1843,0.78465],[-0.18372,0.7766],[-0.18358,0.76956],[-0.18339,0.76184],[-0.18327,0.75278],[-0.1831,0.73098],
 [-0.18301,0.72305],[-0.18291,0.71528],[-0.18279,0.7076],[-0.18274,0.70457],[-0.18279,0.7028],[-0.18275,0.70107],
 [-0.18276,0.69953],[-0.18276,0.69618],[-0.18274,0.69534],[-0.18271,0.69531],[-0.1827,0.69512],[-0.18275,0.69551],
 [-0.18285,0.69547],[-0.18298,0.69974],[-0.18314,0.70045],[-0.1833,0.70102],[-0.18344,0.70219],[-0.1836,0.70241],
 [-0.18369,0.70208],[-0.1837,0.70097],[-0.18355,0.69884],[-0.1831,0.69575],[-0.18308,0.70992],[-0.18301,0.70892],
 [-0.18287,0.71765],[-0.18264,0.72008],[-0.18232,0.72739],[-0.18188,0.73056],[-0.18131,0.7364],[-0.18074,0.74801],
 [-0.18018,0.76576],[-0.17936,0.77831],[-0.17824,0.80437],[-0.17694,0.82994],[-0.17552,0.85856],[-0.17386,0.88388],
 [-0.17216,0.90916],[-0.17032,0.98398],[-0.1683,0.96436],[-0.16622,0.94898],[-0.16413,0.92637],[-0.16195,0.88746],
 [-0.15977,0.8475],[-0.15766,0.80989],[-0.15554,0.7767],[-0.15354,0.74875],[-0.15162,0.72684],[-0.14969,0.71207],
 [-0.14775,0.71319],[-0.14575,0.71386],[-0.1437,0.71405],[-0.14176,0.71464],[-0.13977,0.71529],[-0.13774,0.71599],
 [-0.13573,0.71703],[-0.13387,0.71824],[-0.13202,0.71976],[-0.13018,0.73008],[-0.12856,0.74192],[-0.12699,0.7558],
 [-0.12549,0.77067],[-0.12404,0.78381],[-0.1227,0.79553],[-0.12146,0.80551],[-0.12029,0.81286],[-0.11921,0.81847],
 [-0.11836,0.82479],[-0.11809,0.83702],[-0.11782,0.84724],[-0.11758,0.85606],[-0.11744,0.86284],[-0.11739,0.86821],
 [-0.11743,0.87153],[-0.11755,0.87309],[-0.11775,0.8732],[-0.11802,0.87154],[-0.11837,0.86869],[-0.11878,0.86435],
 [-0.11923,0.85976],[-0.11972,0.85587],[-0.12022,0.85334],[-0.12074,0.85187],[-0.12126,0.85018],[-0.12177,0.84828],
 [-0.12226,0.84582],[-0.12273,0.8435],[-0.12315,0.84099],[-0.12353,0.83835],[-0.12385,0.83599],[-0.12411,0.8333],
 [-0.1243,0.83101],[-0.12441,0.82893],[-0.12445,0.82692],[-0.12449,0.82462],[-0.12452,0.82268],[-0.12455,0.82092],
 [-0.12458,0.81927],[-0.12461,0.81801],[-0.12463,0.81676],[-0.12465,0.81578],[-0.12462,0.81535],[-0.12453,0.81507],
 [-0.12436,0.81522],[-0.12413,0.81573],[-0.12383,0.81684],[-0.1235,0.81848],[-0.12316,0.8209],[-0.1228,0.824],
 [-0.12243,0.82769],[-0.12203,0.83159],[-0.12161,0.83652],[-0.12109,0.84638],[-0.12047,0.861],[-0.11975,0.88143],
 [-0.11897,0.90752],[-0.11816,0.94005],[-0.11736,0.97981],[-0.11657,1.02734],[-0.11588,1.08083],[-0.11546,1.1326],
 [-0.11513,1.18527],[-0.1148,1.23255],[-0.11423,1.24266],[-0.11177,1.27835],[-0.11089,1.34466],[-0.10926,1.42941],
 [-0.10605,1.51415],[-0.10236,1.5885],[-0.09904,1.64827],[-0.09165,1.6224],[-0.08655,1.57303],[-0.08126,1.50404],
 [-0.07406,1.31611],[-0.05998,0.93519],[-0.05115,0.6634],[-0.04358,0.5733],[-0.0419,0.5733],[-0.04515,0.66756],
 [-0.05264,0.78978],[-0.06262,0.5733],[-0.10944,0.573],
] as const;
function correction(t:number){
 const w=f(t,53.26,53.34)*(1-f(t,54.178,54.229));
 if(w<=0)return null;
 const n=guide.findIndex(r=>r[0]>=t);
 const k=n<0?guide.length-1:Math.max(0,n);
 const a=guide[Math.max(0,k-1)],b=guide[k];
 const q=a===b?0:f(t,a[0],b[0]);
 const index=T.MathUtils.clamp((t-53.30)/0.006,0,oralFit.length-1);
 const i=Math.floor(index),d=index-i;
 const lo=oralFit[i],hi=oralFit[Math.min(i+1,oralFit.length-1)];
 return {w,turn:mix(a[1],b[1],q),pitch:mix(a[2],b[2],q),roll:mix(a[3],b[3],q),
  x:mix(a[4],b[4],q),z:mix(a[5],b[5],q),y:mix(lo[0],hi[0],d),
  gape:mix(lo[1],hi[1],d)};
}

type Fall={p:T.Vector3;v:T.Vector3;at:number;life:number;r:number};
const gravity=20.5;
const fall=(p:T.Vector3,v:T.Vector3,at:number,r:number)=>{
 const life=(v.y+sqrt(v.y*v.y+2*gravity*Math.max(0,p.y)))/gravity;
 return {p,v,at,r,life};
};
const where=(drop:Fall,d:number)=>drop.p.clone().addScaledVector(drop.v,d).addScaledVector(up,-.5*gravity*d*d);

// The fish itself is an ordinary lit 3D mesh. The one existing river
// shader adds the shallow submerged silhouette and real impact slopes.
// There is no second plane, animated texture or switching of camera.
export function makeShoalCatch(trial:Trial='a2'){
 const candidate={enabled:true,trial,mouthSafe:false};
 const taps=Array.from({length:10},()=>new T.Vector4());
 const minnow=new T.Vector4(),wet=new T.Vector4();
 const effect:WaterDisturbance={
  uniforms:{aFry:{value:minnow},aWet:{value:wet},aRipples:{value:taps}},
  declarations:'uniform vec4 aFry, aWet, aRipples[10];',
  slope:`
    float aLight=0.,aInk=0.,aGleam=0.;
    if(aWet.w>.5 && distance(xz,vec2(-19.65,16.02))<2.8){
      float fineA=min(.035,.30*length(fwidth(xz)));
      for(int ai=0;ai<10;ai++){
        vec4 hA=aRipples[ai];
        if(hA.w>0.){
          vec2 deltaA=xz-hA.xy;
          float radiusA=length(deltaA),ageA=hA.z;
          float dA=radiusA-(.037+.575*ageA);
          float widthA=.011+.018*ageA+fineA;
          float envA=hA.w*smoothstep(.0,.061,ageA)*(1.-smoothstep(.166,1.18,ageA));
          float aWave=exp(-pow(abs(dA)/widthA,2.))-.57*exp(-pow(abs(dA+.063)/(widthA*1.2),2.));
          float partialA=envA*aWave*(.54+.42*wind+.21*bend);
          slope+=deltaA/max(.021,radiusA)*.103*partialA;
          aLight+=partialA;
        }
      }
      if(aWet.x>0.){
        vec2 dpA=xz-aFry.xy;
        float alongA=dot(dpA,aFry.zw),acrossA=dot(dpA,vec2(-aFry.w,aFry.z));
        float runA=(alongA-.036)/(.157*aWet.z);
        float sideA=acrossA-.009*sin(27.*alongA+13.*t)+.019*(bend-.5);
        float thinA=1.-smoothstep(.8,1.22,length(vec2(runA,sideA/(.051*aWet.z+fineA))));
        aInk=aWet.x*thinA;
        aGleam=aInk*(.11+.83*aWet.y)*exp(-pow(abs(sideA+.019)/(.013+fineA),2.));
        float bowA=abs(acrossA)-.058+.22*min(0.,alongA);
        slope+=vec2(-aFry.w,aFry.z)*.026*sign(acrossA)*exp(-pow(abs(bowA)/(.017+fineA),2.))
           *smoothstep(-.69,-.18,alongA)*(1.-smoothstep(.014,.135,alongA))*aWet.x;
      }
    }`,
  shade:`
    if(aWet.w>.5){
      col=mix(col,vec3(.021,.039,.033),.64*aInk);
      col+=vec3(.29,.29,.22)*aGleam+vec3(.181,.209,.227)*aLight;
    }`,
 };
 function withWater(existing:WaterDisturbance):WaterDisturbance{
  return {uniforms:{...existing.uniforms,...effect.uniforms},declarations:existing.declarations+'\n'+effect.declarations,
   slope:existing.slope+'\n'+effect.slope,shade:existing.shade+'\n'+effect.shade};
 }
 function mount(scene:T.Scene,young:Rig,tap:Tap){
  const original=young.head.children.find(o=>o instanceof T.Group&&o.children.length===5);
  if(!original)throw Error('Missing juvenile fish group');
  const fish=original.clone() as T.Group,holder=new T.Group();
  finishCaughtFish(fish,{silverReturn:2.35});
  // The reed bank and the shaded head hide the silver flank in projection.
  // Use the same five meshes and scale; a cool water bounce is limited to
  // under-lit areas of the exposed flank, leaving the back and eye dark.
  const flank=(fish.children[0] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material;
  const finish=flank.onBeforeCompile.bind(flank);
  flank.customProgramCacheKey=()=>'shoal-minnow-sky-return-v2';
  flank.onBeforeCompile=(shader,renderer)=>{
   finish(shader,renderer);
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float flankWet=(.23+.77*smoothstep(-.3,.95,1.-abs(belly+.12)))*(1.-.94*dorsum);
    float openSky=.62+.38*clamp(dot(normal,normalize(vec3(.22,.31,.92))),0.,1.);
    float darkSide=1.-smoothstep(.11,.39,max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b));
    outgoingLight+=vec3(.148,.203,.221)*flankWet*openSky*darkSide*
      (1.+.24*silverBand+.14*lip-.38*gill-.29*mouth);
    #include <opaque_fragment>`);
  };
  fish.visible=true;fish.position.copy(key).negate();fish.rotation.set(0,0,0);
  holder.add(fish);scene.add(holder);holder.name='Shallows · single minnow';
  holder.visible=false;holder.scale.setScalar(scale);
  const tail=fish.children[2],socket=V(-.051,-.035,0),dentary=young.head.children[1];
  const jawPoint=(t:number)=>young.head.localToWorld(grip(gapeAt(t,candidate.trial)));
  const lower=(t:number)=>young.head.localToWorld(lowerTip(gapeAt(t,candidate.trial)));
  const place=(t:number)=>young.pose(fishingPose(t,{},tap),t);
  const lineUp=(t:number)=>{
   // The beak first grips the side of the fish. The next lift turns
   // the snout in, before the second gape and the short inward draw.
   const flick=.157*b(t,52.351,52.430,52.461,52.56)-.091*b(t,52.56,52.63,52.65,52.741)
      +.12*b(t,53.10,53.168,53.20,53.31);
   const swing=.22+.56*f(t,52.25,52.57)+.09*f(t,52.59,52.73)+flick;
   const cross=Q().setFromEuler(new T.Euler(.24,PI+.34-.93*f(t,52.31,52.59)+.11*b(t,52.97,53.147,53.171,53.324),-swing,'YXZ'));

   const larger=candidate.trial==='a3';
   const axial=larger?Q().setFromEuler(new T.Euler(.028,PI/2-.034,
     .126-.045*b(t,53.44,53.619,53.746,53.884)-.093*f(t,53.93,54.15)-.031*f(t,54.15,54.32),'YXZ')):
     Q().setFromEuler(new T.Euler(.04,PI/2,.319-.169*f(t,53.90,54.09),'YXZ'));
   return young.head.getWorldQuaternion(Q()).multiply(cross.slerp(axial,larger?f(t,53.395,53.656):f(t,53.418,53.822)));
  };
  place(catchAt);const bite=jawPoint(catchAt),closed=lineUp(catchAt);
  const swim=Q().setFromAxisAngle(up,PI-.395);
  function transform(t:number){
   let src:T.Vector3,rot:T.Quaternion;
   if(t<catchAt){
    const stop=f(t,51.84,catchAt),tailBeat=.104*sin(t*14.2)+.041*sin(t*24.8);
    const d=1.30-.82*f(t,49.015,50.63)-.165*f(t,50.387,51.56)-.315*stop;
    const lift=.112*b(t,49.15,49.78,50.276,50.825)+.093*b(t,50.58,50.913,51.226,51.729)+.069*b(t,51.56,51.85,51.95,52.15);
    src=bite.clone().add(V(.923*d,(-.123+lift-bite.y)*(1-stop),.379*d+.067*sin(4.23*t)*(1-stop)));
    rot=swim.clone().multiply(Q().setFromEuler(new T.Euler(.247*sin(t*14),tailBeat,.071*sin(t*10.86),'YXZ'))).slerp(closed,stop);
   }else{
    src=jawPoint(t);rot=lineUp(t);

    if(candidate.trial==='a3'){
     const inward=swallowFeed(t);
     if(inward>0){
      // Keep the snout running down the mandible channel, not shrinking
      // the animal away. Actual tail clearance decides when to hide it.
      const p=grip(gapeAt(t,'a3'));
      p.z=mix(p.z,-.264,inward);
      p.y=mix(p.y,-.076,f(inward,0,.86))-.019*sin(PI*inward);
      // The contact line rises towards the hinge. During regrip only,
      // follow that rise so the lower cutting edge remains beneath the
      // fish while it rotates, without touching the final throat path.
      p.y+=.248*.196*.884*(reseat(t)-f(t,53.689,53.903));
      src=young.head.localToWorld(p);
     }
    }else{
     const inward=f(t,53.826,54.196);
     if(inward>0){
      const p=grip(jaw(t)).lerp(V(0,-.051,-.036),inward);
      p.y+=.015*sin(PI*inward);
      src=young.head.localToWorld(p);
     }
    }
   }
   return {src,rot};
  }
  place(catchAt);
  let lo=52.00,hi=catchAt;
  for(let i=0;i<28;i++){const t=(lo+hi)*.5;place(t);if(lower(t).y>0)lo=t;else hi=t;}
  const entry=(lo+hi)*.5;place(entry);const impact=lower(entry);
  lo=release;hi=52.60;
  for(let i=0;i<28;i++){const t=(lo+hi)*.5;place(t);if(jawPoint(t).y<0)lo=t;else hi=t;}
  const exit=(lo+hi)*.5;place(exit);const lift=jawPoint(exit);
  const impacts:Fall[]=[];
  for(const [at,vx,vy,vz,r] of [[entry+.008,.58,1.73,.32,.0117],[entry+.015,-.683,1.28,.59,.0084],
    [entry+.032,.51,1.35,-.716,.008],[exit,.81,1.78,.51,.013],[exit+.016,-.42,1.43,.481,.0113]]){
    impacts.push(fall((at<exit?impact:lift).clone(),V(vx,vy,vz),at,r));
  }
  for(const [at,vx,vy,vz,r] of [[52.355,.334,.45,.33,.0107],[52.497,-.128,.109,-.053,.0129],[52.66,.22,.05,.14,.0095]]){
   place(at);
   const {src,rot}=transform(at);
   const drop=at<52.4?lower(at):src.addScaledVector(V(.199,-.012,0).applyQuaternion(rot),scale);
   impacts.push(fall(drop,V(vx,vy,vz),at,r));
  }
  const events=[{p:impact,at:entry,a:1.02},{p:lift,at:exit,a:.86},
    ...impacts.map(d=>({p:where(d,d.life),at:d.at+d.life,a:d.r*27}))];
  const unit=new T.SphereGeometry(1,12,8);
  const drops=impacts.map((e,i)=>{
   const mat=new T.MeshStandardMaterial({color:0xacc3ca,transparent:true,opacity:.80,roughness:.146,metalness:.17,
    emissive:0x677983,emissiveIntensity:i%3?.23:.33});
   const m=new T.Mesh(unit,mat);m.visible=false;scene.add(m);return m;
  });
  place(catchAt);young.pose(tap,52.1);
  function apply(t:number,enabled:boolean){
   const live=enabled&&t>49&&t<55;
   wet.w=live?1:0;
   const larger=candidate.trial==='a3';
   wet.z=larger?1.14:1;
   holder.visible=live&&t<(larger?54.348:54.213);
   if(!live){for(const drop of drops)drop.visible=false;return;}
   const {src,rot}=transform(t);
   const fit=larger&&candidate.mouthSafe?correction(t):null;
   if(fit){
    const world=young.head.getWorldQuaternion(Q());
    const p=young.head.worldToLocal(src.clone());
    const tailPass=b(t,54.151,54.164,54.181,54.204);
    p.x+=fit.x*fit.w;p.z+=fit.z*fit.w;
    p.y=mix(p.y,fit.y+.0040*b(t,53.522,53.541,53.579,53.598)+.007*tailPass,fit.w);
    holder.position.copy(young.head.localToWorld(p));
    const normal=Q().setFromEuler(new T.Euler(fit.pitch*fit.w,fit.turn*fit.w,0,'YXZ'));
    const roll=Q().setFromAxisAngle(side,fit.roll*fit.w);
    holder.quaternion.copy(world).multiply(normal).multiply(world.clone().invert()).multiply(rot).multiply(roll);
    // The fish passes the narrower throat on the existing swallowing beat.
    // Only this juvenile's lower hinge gains the exact clearance it needs.
    dentary.rotation.x=mix(dentary.rotation.x,Math.max(dentary.rotation.x,.38*(fit.gape+.315*tailPass)),fit.w);
   }else{
    holder.position.copy(src);holder.quaternion.copy(rot);
   }
   // A single gripped fish; the tail fans about its actual peduncle.
   const struggle=b(t,52.18,52.314,52.57,52.82)+.72*b(t,52.98,53.123,53.26,53.374);
   const wriggle=t<catchAt?.36*(1-f(t,51.98,catchAt)):struggle*.71;
   const tailRot=Q().setFromEuler(new T.Euler(0,wriggle*sin(41*t+.2),wriggle*.51*cos(35*t)));
   tail.position.copy(socket).sub(socket.clone().applyQuaternion(tailRot));tail.quaternion.copy(tailRot);
   if(larger)holder.scale.set(scale*1.14,scale*1.10,scale*1.10);
   else holder.scale.setScalar(scale*(1-.97*f(t,54.118,54.204)));
   const dir=V(1,0,0).applyQuaternion(holder.quaternion);dir.y=0;dir.normalize();
   minnow.set(holder.position.x,holder.position.z,dir.x,dir.z);
   wet.x=(1-f(t,exit-.015,exit+.027))*f(t,49.15,49.76)*(.4+.6*clamp((src.y+.13)*10.));
   wet.y=.91*b(t,49.53,49.94,50.03,50.48)+b(t,50.93,51.17,51.244,51.51)+.45*b(t,51.72,51.99,52.05,52.16);
   events.forEach(({p,at,a},i)=>taps[i].set(p.x,p.z,t-at,t>=at&&t-at<1.18?a:0));
   impacts.forEach((e,i)=>{
    const m=drops[i],d=t-e.at;
    m.visible=d>=0&&d<e.life;if(!m.visible)return;
    m.position.copy(where(e,d));
    const stretch=1+.16*Math.abs(e.v.y-gravity*d);
    m.scale.set(e.r/stretch,e.r*stretch,e.r/stretch);
   });
  }
  return {apply,holder,drops,entry,exit,impact,lift,bite,impacts,events,jawPoint,lower};
 }
 return Object.assign(candidate,{mount,withWater});
}
export type CatchCue=ReturnType<typeof makeShoalCatch>;
