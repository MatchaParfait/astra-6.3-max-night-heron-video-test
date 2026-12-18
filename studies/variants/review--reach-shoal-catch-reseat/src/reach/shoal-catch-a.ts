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
 const candidate={enabled:true,trial};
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
  const tail=fish.children[2],socket=V(-.051,-.035,0);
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
   holder.position.copy(src);holder.quaternion.copy(rot);
   // A single gripped fish; the tail fans about its actual peduncle.
   const struggle=b(t,52.18,52.314,52.57,52.82)+.72*b(t,52.98,53.123,53.26,53.374);
   const wriggle=t<catchAt?.36*(1-f(t,51.98,catchAt)):struggle*.71;
   const tailRot=Q().setFromEuler(new T.Euler(0,wriggle*sin(41*t+.2),wriggle*.51*cos(35*t)));
   tail.position.copy(socket).sub(socket.clone().applyQuaternion(tailRot));tail.quaternion.copy(tailRot);
   if(larger)holder.scale.set(scale*1.14,scale*1.10,scale*1.10);
   else holder.scale.setScalar(scale*(1-.97*f(t,54.118,54.204)));
   const dir=V(1,0,0).applyQuaternion(rot);dir.y=0;dir.normalize();
   minnow.set(src.x,src.z,dir.x,dir.z);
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
