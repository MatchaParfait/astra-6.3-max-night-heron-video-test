import * as T from 'three';
import {CREST_GROUP} from '../crests-final';
import {beat,clamp,ease,type Pose} from '../pose';
import {adultLegSolver,airborne,blendXZ,footMark,offset,sides,standingAt,
  type AdultMotion,type AdultRig,type Footing,type FootMark,type Side,type XZ} from './adult-foot-contact';

export type DanceOptions={
  /** Film time at the start of the quiet lead-in, NOT the takeoff. */
  at:number,center:XZ,heading:number,side?:Side,withBlur?:boolean,
  /** Free-roam may use the same timing and a shorter step on a narrow shore. */
  reach?:number,
  /** Optional measured final stance from the same bird's preceding walk. */
  entry?:AdultMotion,
};
export const FEATURE_ADULT_DANCE={at:254.90,center:[34.5,-11.1],heading:1.72,side:1} as const satisfies DanceOptions;
const still:Pose={upright:.218,body:-.048,neck:.142,pitch:.151};
const move={
  toePrepare:[.88,1.083],
  launch:1.195,land:1.488,
  lead:[1.176,1.461],trail:[1.210,1.556],
  catchToe:[1.596,1.808],
} as const;
const duration=3.34;
const neutral=new T.Quaternion();
const mix=T.MathUtils.lerp;
type Pair=[FootMark,FootMark];
type Wing={pivot:T.Group,parts:T.Mesh[],side:Side};

function wingsOf(rig:AdultRig) {
  const wings:Wing[]=[];
  rig.head.parent!.traverse(p=>{
    if(p instanceof T.Group&&p.children.length===3&&p.children.every(c=>c instanceof T.Mesh)
       &&p.children[0].morphTargetInfluences?.length===1&&p.children[1].morphTargetInfluences?.length===1){
      wings.push({pivot:p,parts:p.children,side:p.parent!.scale.x<0?-1:1});
    }
  });
  if(wings.length!==2)throw new Error('The side-step needs the approved adult two-wing rig');
  return wings;
}

// Only copy the outer reaches of the nearer coverts to two fractional-
// shutter samples. Current face, chest, legs, and the rest of the set
// are rendered exactly once. Vertex alpha softens the masked inner edge.
function makeTipTap(source:T.Mesh,holder:T.Object3D){
  const rest=source.geometry.getAttribute('position'),normal=source.geometry.getAttribute('normal');
  const spread=source.geometry.morphAttributes.position?.[0],spreadNormal=source.geometry.morphAttributes.normal?.[0];
  if(!spread||!spreadNormal)throw new Error('The wing-tip samples require the original wing morph');
  const pigment=source.geometry.getAttribute('color'),index=source.geometry.index!;
  const outIndices:number[]=[],sourceIndices:number[]=[];
  const used=new Map<number,number>();
  for(let i=0;i<index.count;i+=3){
    const id=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    if(id.every(k=>-rest.getZ(k)<.59))continue;
    for(const k of id){
      if(!used.has(k)){used.set(k,sourceIndices.length);sourceIndices.push(k);}
      outIndices.push(used.get(k)!);
    }
  }
  const n=sourceIndices.length,geo=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
  const norm=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
  const tint=new T.BufferAttribute(new Float32Array(n*4),4);
  sourceIndices.forEach((k,i)=>tint.setXYZW(i,
    pigment.getX(k),pigment.getY(k),pigment.getZ(k),ease(-rest.getZ(k),.59,.94)));
  geo.setIndex(outIndices);geo.setAttribute('position',pos);geo.setAttribute('normal',norm);geo.setAttribute('color',tint);
  const mat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.86,side:T.DoubleSide,
    transparent:true,depthWrite:false,depthTest:true,opacity:0});
  const copy=new T.Mesh(geo,mat);
  copy.matrixAutoUpdate=false;copy.frustumCulled=false;copy.visible=false;
  copy.name='Sub-frame wingtip only';copy.renderOrder=4;holder.add(copy);
  return {
    show(weight:number){
      const f=source.morphTargetInfluences![0];
      for(let i=0;i<n;i++){
        const k=sourceIndices[i];
        pos.setXYZ(i,mix(rest.getX(k),spread.getX(k),f),mix(rest.getY(k),spread.getY(k),f),mix(rest.getZ(k),spread.getZ(k),f));
        norm.setXYZ(i,mix(normal.getX(k),spreadNormal.getX(k),f),mix(normal.getY(k),spreadNormal.getY(k),f),
          mix(normal.getZ(k),spreadNormal.getZ(k),f));
      }
      source.updateWorldMatrix(true,false);holder.updateWorldMatrix(true,false);
      copy.matrix.copy(holder.matrixWorld).invert().multiply(source.matrixWorld);copy.matrixWorldNeedsUpdate=true;
      pos.needsUpdate=norm.needsUpdate=true;
      mat.opacity=weight;copy.visible=true;
    },
    hide(){copy.visible=false;},
    dispose(){copy.removeFromParent();geo.dispose();mat.dispose();},
  };
}

export function createAdultDance(rig:AdultRig,floor:Footing,{at,center,heading,side=1,withBlur=true,entry,reach=1}:DanceOptions){
  const size=rig.root.scale.y,legs=adultLegSolver(rig),wingRig=wingsOf(rig);
  const extent=clamp(reach,.01,1),base=standingAt(center,floor),target=offset(center,heading,.387*size*side*extent,.155*size*extent);
  const next=standingAt(target,floor),look=heading+side*.366;
  if(entry&&entry.root.distanceTo(base)>.006)throw new RangeError('Dance and preceding walk must share the same terrain anchor');
  const lead=side===-1?0:1,trail=1-lead,wing=wingRig.find(w=>w.side===side)!;
  const landOn=(at:XZ,yaw:number,s:Side,advance?:number,width?:number)=>
    legs.clear(footMark(at,yaw,s,size,floor,(advance??(.018+.092*s))*extent,extent===1?width:.09+((width??.135)-.09)*extent),s,floor);
  const initial=(entry?.feet??sides.map(s=>landOn(center,heading,s))) as Pair;
  const first=entry?.pose??still;
  const eyes=entry?.heading??heading;
  const prep=landOn(center,heading,side,.082,.188);
  const land=sides.map((s,i)=>landOn(target,look,s,i===lead?.176:-.102,i===lead?.203:.155)) as Pair;
  const checked=landOn(target,look,side,.076,.135);
  const crests=rig.head.getObjectByName(CREST_GROUP)?.children??[];
  const holder=rig.root.parent!;
  let tips:ReturnType<typeof makeTipTap>[]=[];
  const contact=(i:number)=> i===lead?move.lead:move.trail;
  const wingAt=(t:number,s:Side)=>{
    const leadSide=s===side,u=t-(leadSide?0:.046);
    const flare=beat(u,1.092,1.319,1.346,1.584);
    const recoil=beat(u,1.465,1.530,1.58,1.845);
    return (leadSide?.407:.196)*flare+(leadSide?.085:.059)*recoil;
  };
  function sample(time:number):AdultMotion{
    if(!Number.isFinite(time))throw new RangeError('Use a finite film time');
    const t=time-at,b=(a:number,c:number,d:number,e:number)=>beat(t,a,c,d,e);
    const gather=b(1.065,1.181,1.198,1.33);
    const hit=b(1.407,1.512,1.551,1.72);
    const check=b(1.569,1.684,1.74,2.08);
    const birdTurn=ease(t,1.101,1.433)-.36*ease(t,1.449,1.795);
    const bounce=ease(t,1.18,1.47),flight=clamp((t-move.launch)/(move.land-move.launch));
    const pause=ease(t,0,.69);
    const arch=4*flight*(1-flight),breath=(entry?pause:1)*(b(-.40,.29,.48,.99)+.74*b(2.03,2.63,2.77,3.33));
    const preShift=.046*size*side*extent*b(.931,1.112,1.177,1.38);
    const p=offset(blendXZ(center,target,bounce),heading,-preShift,0);
    const root=base.clone().set(p[0],mix(base.y,next.y,bounce),p[1]);
    const yaw=eyes+Math.atan2(Math.sin(heading-eyes),Math.cos(heading-eyes))*ease(t,0,.70)+side*.5719*birdTurn;
    function step(t0:number,t1:number,a:FootMark,c:FootMark,h:number,s:Side){
      if(t<=t0)return a;
      if(t>=t1)return c;
      const f=ease(t,t0,t1),arc=4*f*(1-f);
      return legs.clear(airborne(a,c,f,h*arc*size,arc,.099*arc,floor,size),s,floor);
    }
    const feet=sides.map((s,i)=>{
      const c=contact(i);
      if(t<c[0])return i===lead?step(...move.toePrepare,initial[i],prep,.072,s):initial[i];
      if(t>=move.catchToe[0]&&i===lead)return step(...move.catchToe,land[i],checked,.072,s);
      return step(c[0],c[1],i===lead?prep:initial[i],land[i],i===lead?.133:.150,s);
    }).map(mark=>({...mark,point:mark.point.clone()})) as Pair;
    const fix=b(.653,.762,.966,1.152),flick=b(.920,1.006,1.078,1.215);
    const lookBack=b(1.62,1.735,1.976,2.332),reset=ease(t,1.79,2.42);
    const pose:Pose={
      upright:mix(first.upright??.22,.24,pause)-.155*gather-.092*hit+.041*check,
      body:mix(first.body??-.05,-.05,pause)-.094*gather-.076*hit+.009*breath,
      neck:mix(first.neck??.14,.175,pause)+.128*flick+.242*arch-.126*hit+.028*check,
      pitch:mix(first.pitch??.15,.132,pause)+.188*flick-.14*arch+.185*hit+.116*check,
      yaw:mix(first.yaw??0,0,pause)+side*(.392*flick-.251*arch-.302*lookBack+.102*reset),
      tilt:mix(first.tilt??0,0,pause)+side*(.048*gather-.167*arch+.133*hit-.058*check),
      puff:mix(first.puff??.025,.025,pause)+.023*breath+.057*gather+.081*hit,
      blink:Math.max((first.blink??0)*(1-pause),b(1.507,1.546,1.563,1.642),.72*b(2.12,2.20,2.24,2.37)),
      pupil:clamp(mix(first.pupil??0,0,pause)+side*(.89*fix-.62*lookBack+.38*reset),-1,1),
      hop:.157*arch,wings:Math.max(wingAt(t,-1),wingAt(t,1)),fish:0,
    };
    return {root,heading:yaw,pose,feet};
  }
  function body(q:AdultMotion,t:number){
    const local=t-at;
    rig.anchor.copy(q.root);rig.root.rotation.y=q.heading;rig.pose(q.pose,t);
    const overall=ease(q.pose.wings??0,.02,.98);
    for(const w of wingRig){
      const open=wingAt(local,w.side),m=ease(open,.02,.98),fan=ease(open,.21,.91);
      w.pivot.quaternion.slerp(neutral,overall?1-m/overall:0);
      // Bias the upwind shoulder outward; do not swing the far wing into the breast.
      w.pivot.rotateZ(.084*beat(local-(w.side===side?0:.046),1.119,1.311,1.323,1.498));
      for(let i=0;i<2;i++)w.parts[i].morphTargetInfluences![0]=m;
      w.parts[2].visible=fan>.015;w.parts[2].scale.setScalar(fan);
    }
    crests.forEach((plume,i)=>{
      const d=local-1.371-i*.018;
      const drag=d>0?Math.sin(24*d)*Math.exp(-5.4*d)*ease(d,0,.026)*(1-ease(d,.87,1.15)):0;
      plume.rotation.x+=.108*drag;plume.rotation.y=.036*drag*side;plume.rotation.z=.048*drag;
    });
  }
  function apply(t:number,blur=withBlur){
    const q=sample(t),weight=beat(t-at,1.237,1.277,1.402,1.472);
    if(blur&&weight>.01){
      if(!tips.length)tips=[makeTipTap(wing.parts[1],holder),makeTipTap(wing.parts[1],holder)];
      for(const [i,lag,gain] of [[0,1/90,.31],[1,1/180,.34]]){
        body(sample(t-lag),t-lag);
        tips[i].show(gain*weight);
      }
    }else tips.forEach(t=>t.hide());
    // This is the only pose visible outside the two wing-tip taps.
    body(q,t);legs.pin(q.feet,q.heading);return q;
  }
  const contacts=[
    {at:at+move.toePrepare[1],side,point:prep.point.clone()},
    {at:at+move.lead[1],side,point:land[lead].point.clone()},
    {at:at+move.trail[1],side:sides[trail],point:land[trail].point.clone()},
    {at:at+move.catchToe[1],side,point:checked.point.clone()},
  ];
  return {sample,apply,startAt:at,endAt:at+duration,contacts,takeoff:at+move.launch,
    feet:legs.feet,hideBlur:()=>tips.forEach(t=>t.hide()),dispose(){tips.forEach(t=>t.dispose());tips=[];}};
}
