import * as T from 'three';
import {C,V,random} from '../loft';
import {thinLeaf} from '../feature/terrain-surface';

type Vertex=(p:T.Vector3,c:T.Color)=>number;
type Faces=number[];
type Crown={
  hub:T.Vector3; width:number; height:number; angle:number;
  leaves:T.Color; timber:T.Color; low?:boolean; support?:T.Vector3;
};
const {sin,cos,PI}=Math,{lerp,clamp}=T.MathUtils;
const lightOlive=C(0x818459),dryEdge=C(0x92875e);

export type ReachTreeForm='upright'|'fan'|'scrub';
export type ReachTreeTier='islet'|'bank'|'distant'|'survey';
export type ReachTree={
  x:number; z:number; ground:(x:number,z:number)=>number;
  height:number; wet:boolean; tier:ReachTreeTier;
  form?:ReachTreeForm; exposure?:number;
};

const budget={
  islet:{sides:8,arms:7,train:4,blades:7},
  bank:{sides:6,arms:5,train:3,blades:6},
  distant:{sides:5,arms:4,train:2,blades:4},
  survey:{sides:4,arms:3,train:2,blades:3},
} as const;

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
  // A continuous bole with irregular section and interpolated normals at
  // the bends. The projected root-to-tip should never resemble two pipes.
  function pipe(points:T.Vector3[],widths:number[],sides:number,tone:T.Color,a:number){
    let previous=-1;
    const chord=points[points.length-1].clone().sub(points[0]).normalize();
    const pole=Math.abs(chord.y)>.82?V(1,0,0):V(0,1,0);
    for(let i=0;i<points.length;i++){
      const p=points[i],w=widths[i];
      const axis=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      const u=pole.clone().cross(axis).normalize();
      const v=axis.clone().cross(u);
      let start=-1;
      for(let j=0;j<sides;j++){
        const t=2*PI*j/sides,rr=w*(1+.090*cos(3*t+a)+.074*sin(5*t+a+.65*i));
        const k=wood(p.clone().addScaledVector(u,rr*cos(t)).addScaledVector(v,rr*sin(t)),
          tone.clone().multiplyScalar((.84+.104*sin(2*t+a)+.076*cos(5*t-a))*(i===0?.74:1)));
        if(j===0)start=k;
      }
      if(previous>=0)for(let j=0;j<sides;j++){
        const k=(j+1)%sides;
        woodFaces.push(previous+j,previous+k,start+j,previous+k,start+k,start+j);
      }
      previous=start;
    }
  }

  // Full trees use the same attached timber/folded blade palette as the
  // accepted crowns. Budget is fixed by planting geography, not lens time:
  // nothing is swapped, removed, or re-positioned in the reflection pass.
  function addTree(tree:ReachTree){
    const {x,z,height:h,ground,wet,tier}=tree,d=budget[tier];
    const y=ground(x,z);
    const seed=(Math.imul(Math.round(x*3899),109687)^Math.imul(Math.round(z*6917),147793))>>>0;
    const rng=random(seed),r=(a:number,b:number)=>lerp(a,b,rng());
    const rank=r(0,1),form=tree.form??(h<2.6||rank<.13?'scrub':rank<.49?'upright':'fan');
    const scrub=form==='scrub',upright=form==='upright';
    const facing=tree.exposure??r(-PI,PI);
    const effort=tree.exposure!==undefined?r(.11,.172):r(.018,.106);
    const lean=V(sin(facing),0,cos(facing));
    const across=V(-lean.z,0,lean.x);
    const thickness=h*r(upright?.026:.038,upright?.041:.058)*(scrub?.78:1);
    const bankBark=C(wet?0x4f5142:0x574b37).lerp(C(wet?0x6b6954:0x75624a),r(.03,.48));
    const foliage=C(wet?0x405b48:0x4f603b).lerp(C(wet?0x7b8a67:0x878358),
      r(.10,.66)+(scrub?.11:0));
    const base=V(x,y-.13,z),first=V(x,y+h*.14,z).addScaledVector(across,h*r(-.031,.038));
    const second=V(x,y+h*(scrub?.29:.39),z).addScaledVector(lean,h*effort*.41)
      .addScaledVector(across,h*r(-.047,.052));
    const fork=V(x,y+h*(scrub?.55:.64),z).addScaledVector(lean,h*effort*.69)
      .addScaledVector(across,h*r(-.055,.047));
    const head=V(x,y+h*(upright?.91:scrub?.73:.83),z).addScaledVector(lean,h*effort)
      .addScaledVector(across,h*r(-.067,.071));
    pipe([base,first,second,fork,head],[thickness*1.32,thickness*.82,thickness*.62,thickness*.37,thickness*.075],
      d.sides,bankBark,facing);
    // Flare into the actual sloping surface rather than balancing onto it.
    // Far and survey omit tiny exposed root details below their screen scale.
    if(tier==='islet'||tier==='bank'){
      for(let i=0;i<(tier==='islet'?4:3);i++){
        const angle=facing+i*2.376+r(-.30,.38),reach=thickness*r(2.7,4.65);
        const sx=sin(angle),sz=cos(angle),x1=x+reach*sx*.47,z1=z+reach*sz*.47,x2=x+reach*sx,z2=z+reach*sz;
        if(ground(x2,z2)<.08)continue;
        pipe([V(x,y+thickness*.81,z),V(x1,ground(x1,z1)+thickness*.27,z1),V(x2,ground(x2,z2)-.036,z2)],
          [thickness*.61,thickness*.31,thickness*.079],5,bankBark,angle);
      }
    }
    const number=d.arms+(tier==='bank'&&r(0,1)<.26?1:0);
    for(let i=0;i<number;i++){
      const a=facing+i*2.388+r(-.24,.29),reach=V(sin(a),0,cos(a));
      const cross=V(-reach.z,0,reach.x);
      const u=i/(number-1),start=u<.56?second.clone().lerp(fork,u/.56):fork.clone().lerp(head,(u-.56)/.44*.87);
      const span=h*r(upright?.136:.215,upright?.245:scrub?.346:.382)*(1-u*.37);
      const lightLift=h*r(upright?.09:.013,upright?.18:.133)*(1-u*.84);
      const elbow=start.clone().addScaledVector(reach,span*.39)
        .addScaledVector(cross,span*r(-.14,.19)).addScaledVector(lean,h*effort*.19);
      elbow.y+=lightLift*.72+h*r(.024,.074);
      const end=start.clone().addScaledVector(reach,span)
        .addScaledVector(cross,span*r(-.24,.23)).addScaledVector(lean,h*effort*.45);
      end.y+=lightLift+h*r(-.044,.065);
      const branchW=thickness*lerp(.51,.27,u)*r(.82,1.11);
      pipe([start,elbow,end],[branchW,branchW*.58,branchW*.15],d.sides-1,bankBark,a);
      const boughAt=(t:number)=>t<.39?start.clone().lerp(elbow,t/.39):elbow.clone().lerp(end,(t-.39)/.61);
      // Small, offset fans on real twigs. Different angles and open gaps,
      // rather than a shell with arbitrarily rotated triangles on top.
      for(let j=0;j<d.train;j++){
        const q=boughAt(.34+j*.54/(d.train-1)+r(-.050,.061));
        const side=(i+j)%2===0?1:-1;
        const dir=reach.clone().multiplyScalar(r(.31,.79)).addScaledVector(cross,side*r(.49,.84))
          .addScaledVector(lean,effort*1.62).normalize();
        dir.y=r(scrub?-.14:-.21,upright?.63:.47);
        const length=span*r(.37,.74)*(1-j*.067);
        const knuckle=q.clone().addScaledVector(dir,length*.44).addScaledVector(cross,side*length*.055);
        const tip=q.clone().addScaledVector(dir,length).addScaledVector(V(0,1,0),-length*r(.025,.13));
        segment(q,knuckle,branchW*.35,branchW*.20,bankBark);
        segment(knuckle,tip,branchW*.20,branchW*.061,bankBark);
        const flank=V(-dir.z,0,dir.x).normalize();
        const bound=tier==='islet'?.69:tier==='distant'?.84:tier==='survey'?.76:.66;
        const along=(v:number)=>v<.44?q.clone().lerp(knuckle,v/.44):knuckle.clone().lerp(tip,(v-.44)/.56);
        const bladeAt=(root:T.Vector3,axis:T.Vector3,sideAxis:T.Vector3,s:number,v:number,relative=1)=>{
          const bend=axis.clone().multiplyScalar(r(.43,.85)).addScaledVector(sideAxis,s*r(.60,1.03));
          bend.y+=r(-.43,.28);
          const len=clamp(h*r(.083,.168),.14,bound)*(1-.22*v)*relative;
          const half=len*(upright?r(.20,.34):r(.26,.40))*(tier==='distant'?1.12:1);
          leaf(root,bend,s*r(.14,1.13),len,half,r(.067,.19),foliage.clone().multiplyScalar(r(.78,1.17)));
        };
        for(let k=0;k<d.blades;k++){
          const v=.20+.73*k/(d.blades-1)+r(-.034,.032),s=k%2?-side:side;
          bladeAt(along(v),dir,flank,s,v);
        }
        leaf(tip,dir,r(-.39,.36),clamp(h*.091,.13,.51),clamp(h*.027,.043,.147),.14,
          foliage.clone().lerp(lightOlive,.33));
        // A slimmer reverse-facing fork occupies part of the gap between
        // fans. Its alternate leaves add depth to the silhouette, rather
        // than filling each crown with a round centre or screen-facing card.
        if(tier==='islet'||tier==='bank'||(tier==='distant'&&j===0)){
          const attach=along(r(.45,.63));
          const inward=dir.clone().multiplyScalar(.56).addScaledVector(flank,-side*r(.51,.84));
          inward.y+=r(-.23,.50);
          const other=attach.clone().addScaledVector(inward,length*r(.48,.74));
          segment(attach,other,branchW*.154,branchW*.041,bankBark);
          const twin=V(-inward.z,0,inward.x).normalize(),count=tier==='islet'?5:3;
          for(let k=0;k<count;k++){
            const v=.27+.72*k/count;
            bladeAt(attach.clone().lerp(other,v),inward,twin,k%2===0?side:-side,v,.88);
          }
        }
      }
      for(const t of [.57,.84]){
        const baseLeaf=boughAt(t),out=reach.clone().addScaledVector(cross,r(-.88,.84));
        out.y=r(-.44,-.10);
        leaf(baseLeaf,out,r(-.35,.40),clamp(h*r(.059,.094),.14,.55),clamp(h*.025,.035,.15),.18,
          foliage.clone().multiplyScalar(r(.69,.92)));
      }
    }
    // Living leader sprays are narrow; they break up the tip without capping
    // the tree with a dense flat disc or an unconnected crown sphere.
    for(let i=0;i<3;i++){
      const u=.85+i*.075,a=facing+i*2.44,attach=fork.clone().lerp(head,u);
      const axis=V(sin(a),r(.47,.94),cos(a)),tip=attach.clone().addScaledVector(axis,h*r(.056,.108));
      segment(attach,tip,thickness*.144,thickness*.049,bankBark);
      leaf(attach.clone().lerp(tip,.54),axis,r(-.63,.63),clamp(h*.087,.12,.44),
        clamp(h*.020,.04,.112),.138,foliage.clone().lerp(lightOlive,.27));
      leaf(tip,axis,r(-.76,.59),clamp(h*.061,.09,.38),clamp(h*.015,.03,.083),.109,foliage);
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
  return {addCrown,addTree,finish};
}
