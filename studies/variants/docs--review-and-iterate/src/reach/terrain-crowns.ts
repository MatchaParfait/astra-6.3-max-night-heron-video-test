import * as T from 'three';
import {C,V,random} from '../loft';
import {thinLeaf} from '../feature/terrain-surface';

type Vertex=(p:T.Vector3,c:T.Color)=>number;
type Faces=number[];
type Crown={
  hub:T.Vector3; width:number; height:number; angle:number;
  leaves:T.Color; timber:T.Color; low?:boolean; support?:T.Vector3;
};
const {sin,cos,PI,pow}=Math,{lerp,clamp}=T.MathUtils;
const lightOlive=C(0x818459),dryEdge=C(0x92875e);

/** Local branchwork and one shaded leaf mesh, shared by the lens and mirror. */
export function makeRiversideCrowns(wood:Vertex,woodFaces:Faces){
  const position:number[]=[],color:number[]=[],faces:number[]=[];
  const add=(v:T.Vector3,c:T.Color)=>{
    const i=position.length/3;
    position.push(v.x,v.y,v.z);color.push(c.r,c.g,c.b);return i;
  };
  function segment(a:T.Vector3,b:T.Vector3,root:number,tip:number,tone:T.Color){
    const axis=b.clone().sub(a).normalize(),east=V(axis.z,.069,-axis.x).normalize();
    const north=axis.clone().cross(east).normalize();
    const first=(p:T.Vector3,r:number)=>{
      let i=0;
      for(let j=0;j<3;j++){
        const t=j*(2*PI/3),q=p.clone().addScaledVector(east,r*cos(t)).addScaledVector(north,r*sin(t));
        const n=wood(q,tone.clone().multiplyScalar(j===1?.88:1));
        if(j===0)i=n;
      }
      return i;
    };
    const x=first(a,root),y=first(b,tip);
    for(let i=0;i<3;i++){const j=(i+1)%3;woodFaces.push(x+i,y+i,x+j,x+j,y+i,y+j);}
  }

  /** The blade begins on the twig itself, not at a random point on an ellipse. */
  function leaf(root:T.Vector3,dir:T.Vector3,yaw:number,l:number,h:number,bend:number,tone:T.Color){
    const f=dir.clone().normalize(),baseSide=V(-f.z,0,f.x).normalize();
    const side=baseSide.applyAxisAngle(f,yaw);
    const up=side.clone().cross(f);
    const mid=root.clone().addScaledVector(f,l*.53);
    const tip=root.clone().addScaledVector(f,l).addScaledVector(up,-bend*l);
    const n=add(root,tone.clone().multiplyScalar(.72)); // petiole and woody joint
    add(mid.clone().addScaledVector(side,-h).addScaledVector(up,.14*h),tone.clone().multiplyScalar(.87));
    add(tip,tone.clone().lerp(dryEdge,.125));
    add(mid.clone().addScaledVector(side,h).addScaledVector(up,-.18*h),tone);
    add(mid.clone().addScaledVector(up,h*.31),tone.clone().multiplyScalar(1.095));
    faces.push(n,n+1,n+4,n+1,n+2,n+4,n+2,n+3,n+4,n+3,n,n+4);
  }
  function addCrown(c:Crown){
    const {hub,width:w,height:h,angle:a,low=false,timber}=c;
    const mix=Math.imul(Math.round(hub.x*6238),854729) ^
      Math.imul(Math.round(hub.z*5171),527623) ^ Math.round(hub.y*15881);
    const rng=random(mix>>>0),r=(a:number,b:number)=>lerp(a,b,rng());
    const base=c.leaves.clone().lerp(lightOlive,.27);
    const weight=clamp(w,.40,1.90),rad=clamp(.025+.021*w,.035,.073);
    if(c.support)segment(c.support,hub,rad*1.26,rad*.67,timber);
    // Four/five asymmetric branch fans make a crown, not a full solid shell.
    // Keep real openings between tiers and a darker attached interior.
    const arms=low?3:w>1.56?5:4,branchTurn=r(-.43,.46);
    for(let i=0;i<arms;i++){
      const phase=a+branchTurn+i*2.379+r(-.22,.29);
      const out=V(sin(phase),0,cos(phase)),side=V(-out.z,0,out.x);
      const reach=w*r(.62,.91),crest=h*(i===0?r(.34,.58):r(-.59,.48));
      const mid=hub.clone().addScaledVector(out,reach*.48).addScaledVector(side,reach*r(-.16,.16));
      mid.y+=.54*crest+h*r(-.13,.16);
      const end=hub.clone().addScaledVector(out,reach).addScaledVector(side,reach*r(-.105,.095));
      end.y+=crest;
      segment(hub,mid,rad,rad*.62,timber);
      segment(mid,end,rad*.62,rad*.255,timber);
      const stemAt=(u:number)=>u<.48?hub.clone().lerp(mid,u/.48):mid.clone().lerp(end,(u-.48)/.52);
      const count=low?2:3;
      for(let j=0;j<count;j++){
        const s=(j+i)%2===0?1:-1;
        const start=stemAt(.29+j*.245+r(-.082,.076));
        const lift=r(-.30,.51),twigDir=out.clone().multiplyScalar(r(.34,.66)).addScaledVector(side,s*r(.56,.9)).normalize();
        twigDir.y=lift;
        const span=w*r(.27,.43)*(1-j*.11),tip=start.clone().addScaledVector(twigDir,span);
        segment(start,tip,rad*.287,rad*.074,timber);
        const across=V(-twigDir.z,0,twigDir.x).normalize();
        const depth=(j+1)/count;
        const tone=base.clone().multiplyScalar(lerp(.81,1.11,depth)*r(.85,1.18));
        // Alternating leaf ranks wrap each slender twig, with a bent centre.
        // Some remain under the branch, some turn their veined face to light.
        for(let k=0;k<5;k++){
          const t=.23+.163*k+r(-.031,.029),sign=(i+j+k)%2===0?1:-1;
          const p=start.clone().lerp(tip,t);
          const axis=twigDir.clone().multiplyScalar(r(.49,.88)).addScaledVector(across,sign*r(.53,.93));
          axis.y+=h/Math.max(w,.38)*r(-.23,.21)-depth*.09;
          const len=clamp(weight*r(.195,.365),.145,.548)*(1-k*.046);
          const half=len*r(.20,.32);
          leaf(p,axis,sign*r(.10,.59)+r(-.25,.21),len,half,r(.055,.19),tone.clone().multiplyScalar(r(.80,1.16)));
        }
        leaf(tip,twigDir,r(-.38,.38),clamp(weight*.22,.14,.39),clamp(weight*.057,.035,.093),.10,tone);
      }
      // Low leaves at the bifurcation are tucked beneath both side sprays.
      for(const u of [.32,.57,.78]){
        const p=stemAt(u),dir=out.clone().addScaledVector(side,r(-.56,.56));
        dir.y=crest/Math.max(reach,.35)*.64+r(-.26,.11);
        leaf(p,dir,r(-.59,.59),clamp(weight*r(.21,.33),.15,.43),
          clamp(weight*r(.047,.079),.04,.103),r(.045,.16),base.clone().multiplyScalar(r(.69,.92)));
      }
    }
  }
  function finish(name='North forest crown · attached branch fans and leaflets'){
    if(!position.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.setIndex(faces);g.computeVertexNormals();
    const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    thinLeaf(m);
    const mesh=new T.Mesh(g,m);
    mesh.name=name;
    return mesh;
  }
  return {addCrown,finish};
}
