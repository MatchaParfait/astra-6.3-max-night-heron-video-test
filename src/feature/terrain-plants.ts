import * as T from 'three';
import {willowSkin,thinLeaf} from './terrain-surface';
import {C,V,random} from '../loft';
import {reedWind,type Blade} from '../blockout/reed-wind';

const {PI,cos,sin}=Math,{lerp}=T.MathUtils;
class Patch {
  points:number[]=[];tones:number[]=[];faces:number[]=[];
  sap:number[]=[];
  get length(){return this.points.length/3;}
  push(p:T.Vector3,c:T.Color){
    this.points.push(p.x,p.y,p.z);this.tones.push(c.r,c.g,c.b);
  }
  mesh(name:string,shadow=true){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.tones,3));
    g.setIndex(this.faces);g.computeVertexNormals();
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name=name;mesh.receiveShadow=mesh.castShadow=shadow;return mesh;
  }
}
// Branch cross-sections turn with the tangent, rather than piling up primitives.
function bough(patch:Patch,controls:T.Vector3[],root:number,end:number,base:T.Color){
  const path=new T.CatmullRomCurve3(controls),steps=controls.length*(root>.07?5:3),n=root>.08?15:7;
  const arc=path.getLength(),offset=controls[0].x*.24+controls[0].z*.61;
  const frame=path.computeFrenetFrames(steps,false);
  for(let j=0;j<=steps;j++){
    const u=j/steps,c=path.getPointAt(u),rad=lerp(root,end,u**.78);
    for(let k=0;k<n;k++){
      const a=k*2*PI/n,r=rad*(1+.115*sin(3*a+u*.9)+.092*cos(a*5-1.2*u));
      const p=c.clone().addScaledVector(frame.normals[j],r*cos(a)).addScaledVector(frame.binormals[j],r*sin(a));
      patch.sap.push(cos(a)*root,arc*u+offset,sin(a)*root);
      const i=patch.length,next=i-k+(k+1)%n;
      patch.push(p,base.clone().multiplyScalar((.76+.13*sin(k*7.4)+.14*sin(a*4.5))*(.71+.29*Math.min(1,j))));
      if(j)patch.faces.push(i-n,next-n,i,i,next-n,next);
    }
  }
  return path;
}

export type WillowSpec=readonly [x:number,z:number,height:number,radius:number,near?:boolean,gate?:boolean];
export function trees(group:T.Group,sites?:readonly WillowSpec[],ground?:(x:number,z:number)=>number){
  const seed=random(12537),r=(min:number,max:number)=>lerp(min,max,seed());
  const wood=new Patch(),leaves=new Patch();
  const sprays:{first:number,last:number,phase:number,delay:number,weights:number[]}[]=[];
  const bark=C(0x554735);
  // Every branchlet has an anchored stem, pointed alternating leaves and its
  // own length and compliance. Shadows, reflection and main pass share bends.
  function tassel(a:T.Vector3,length:number,direction:number,base:T.Color,close:boolean){
    const first=leaves.length,weights:number[]=[],segments=close?11:7;
    const lean=r(.22,.54),dir=V(sin(direction),0,cos(direction));
    const side=V(-dir.z,0,dir.x);
    function vertex(p:T.Vector3,tone:T.Color,flex:number){
      leaves.push(p,tone);weights.push(flex);
    }
    let previous=first;
    for(let j=0;j<=segments;j++){
      const t=j/segments;
      const c=a.clone().addScaledVector(dir,lean*(t-.55*t*t)*length)
        .addScaledVector(side,.038*sin(3*t*PI)*t);c.y-=length*t;
      const k=leaves.length,w=.006*(1-.87*t),flex=length*t*t;
      const tone=base.clone().multiplyScalar(.64+.38*t);
      vertex(c.clone().addScaledVector(side,-w),tone,flex);
      vertex(c.clone().addScaledVector(side,w),tone,flex);
      if(j)leaves.faces.push(previous,previous+1,k,k,previous+1,k+1);
      previous=k;
      if(j===segments)break;
      const sign=j%2?-1:1,span=r(.16,.31)*Math.sqrt(length),cant=r(-.85,.85);
      const mid=c.clone().addScaledVector(side,sign*.41*span).addScaledVector(dir,cant*.47*span);
      mid.y-=.31*span;
      const tip=c.clone().addScaledVector(side,sign*.66*span).addScaledVector(dir,cant*.91*span);
      tip.y-=span*r(.69,1.22);
      const fresh=base.clone().multiplyScalar(r(.74,1.32));
      const broad=close?span*.080:span*.096;
      vertex(mid.clone().addScaledVector(dir,-broad),fresh,flex+.035);
      vertex(mid.clone().addScaledVector(dir,broad),fresh.clone().multiplyScalar(.85),flex+.035);
      if(close){
        // A curving lanceolate leaf with a lighter midrib. Neighbouring leaves
        // catch light differently; the viewer can be within a metre of these.
        const q=mid.clone().lerp(tip,.55);q.y+=.024;
        vertex(q.clone().addScaledVector(dir,-broad*.64),fresh,flex+.058);
        vertex(q.clone().addScaledVector(dir,broad*.64),fresh.clone().multiplyScalar(.78),flex+.058);
        vertex(tip,fresh.clone().lerp(C(0xb5ad5f),.20),flex+.081);
        vertex(mid.clone().add(V(0,.018,0)),fresh.clone().multiplyScalar(1.18),flex+.036);
        leaves.faces.push(k,k+2,k+7,k,k+7,k+3,k+2,k+4,k+7,k+7,k+4,k+5,
          k+7,k+5,k+3,k+4,k+6,k+5);
      }else{
        vertex(tip,fresh.clone().lerp(C(0xb5ad5f),.16),flex+.081);
        leaves.faces.push(k,k+2,k+3,k+2,k+4,k+3);
      }
    }
    sprays.push({first,last:leaves.length,phase:direction,delay:.56*a.x+.25*a.z,weights});
  }

  function willow(x:number,z:number,height:number,radius:number,near=false,gate=false){
    const gy=ground?.(x,z)??0;
    const start=V(x,gy-.16,z);
    const fork=V(x+radius*.53,gy+height*.34,z-radius*.55);
    const crotch=V(x-radius*.63,gy+height*.17,z+radius*.15);
    bough(wood,[start,crotch,fork],radius*1.29,radius*.67,bark);
    for(let i=0;i<6;i++){
      const a=i*PI/3+r(-.19,.19);
      const aX=x+radius*1.83*sin(a),aZ=z+radius*1.7*cos(a),bX=x+3.6*radius*sin(a),bZ=z+3.3*radius*cos(a);
      bough(wood,[crotch,V(aX,(ground?.(aX,aZ)??0)+.24,aZ),
        V(bX,(ground?.(bX,bZ)??0)-.14,bZ)],radius*.54,.029,bark);
    }
    for(let j=0;j<(near?7:5);j++){
      let a=j*2.399+r(-.16,.16);
      // Offset each crown away from the diagonal camera gap at the entrance.
      const out=V(sin(a),0,cos(a));
      if(gate){out.x=-Math.abs(out.x);out.z=-Math.abs(out.z)*.85;}
      if(near&&!gate&&out.z>0)out.z*=.46;
      const aside=V(-out.z,0,out.x),span=height*r(.215,.46);
      const shoulder=fork.clone().addScaledVector(out,span*.46);shoulder.y=gy+height*r(.53,.66);
      const elbow=shoulder.clone().addScaledVector(aside,r(-.46,.47));elbow.y+=height*.131;
      const end=fork.clone().addScaledVector(out,span);end.y=gy+height*r(.78,1.02);
      if(gate){end.x=Math.min(end.x,x-.64);end.z=Math.min(end.z,z-.77);}
      const main=bough(wood,[fork,shoulder,elbow,end],radius*r(.23,.47),.018,bark);
      for(let k=0;k<(near?6:4);k++){
        const p=main.getPoint(1-r(.09,.89)/3);
        const q=p.clone().addScaledVector(aside,r(-.68,.68)).addScaledVector(out,r(.36,.95));
        q.y+=r(-.08,.38);
        const apex=p.clone().lerp(q,.53);apex.y+=r(.11,.34);
        const spur=bough(wood,[p,apex,q],.039,.006,bark);
        const tone=C(0x4b5634).lerp(C(0x97934d),r(.06,.87));
        for(let i=0;i<(near?7:4);i++){
          const origin=spur.getPoint(1-r(.02,.96)*.5);
          const a=origin.clone().add(V(r(-.17,.17),-.026,r(-.2,.2)));
          // Every tassel is supported by a fine branchlet, including in the
          // entrance close-up. Keep these short spans out of the camera lane.
          if(near)bough(wood,[origin,a],.008,.004,bark);
          else a.copy(origin);
          const length=Math.min(r(.56,near?2.45:1.95),Math.max(.31,a.y-.47));
          tassel(a,length,r(-PI,PI),tone,near);
        }
      }
    }
  }
  if(sites){for(const s of sites)willow(...s);}
  else{
  willow(-9.30,0,5.45,.31,true);
  willow(-11.58,3.10,4.77,.23,true,true);
  for(const [x,z,h,rad] of [
    [-12.3,-1.14,6.44,.35],[-14.01,-2.44,7.2,.47],[-16.76,2.94,7.65,.43],
    [-11.1,-4.25,5.34,.32],[-9.20,-5.94,4.41,.22],[-13,-7.22,6.71,.41],
    [-15.9,-5.53,6.82,.39],[-8.2,-3,4.83,.25],[-7.01,-.70,3.08,.17],
    [-2.28,-10.05,4.14,.31],[-.55,-11.45,4.63,.34],[1.43,-12.44,3.23,.25],
    [3.77,-13.13,3.89,.27],[5.2,-13.35,3.63,.24],[8.26,-13.64,3.54,.25],
  ])willow(x,z,h,rad);
  }
  const limbs=wood.mesh('Willow grove · rooted timber');
  const crowns=leaves.mesh('Willow grove · suspended leaves');
  limbs.geometry.setAttribute('sap',new T.Float32BufferAttribute(wood.sap,3));
  willowSkin(limbs.material);thinLeaf(crowns.material);
  group.add(limbs,crowns);
  const pos=crowns.geometry.getAttribute('position') as T.BufferAttribute;
  pos.setUsage(T.DynamicDrawUsage);
  const rest=pos.array.slice();
  crowns.geometry.computeBoundingSphere();crowns.geometry.boundingSphere!.radius+=.21;
  return (time:number)=>{
    for(const s of sprays){
      const t=time-s.delay;
      const dx=.032*sin(1.64*t)+.025*sin(.78*t+.39*sin(.41*t))+.009*sin(3.1*t+s.phase);
      const dz=.32*dx+.012*cos(2.02*t+s.phase);
      for(let j=s.first;j<s.last;j++){
        const v=s.weights[j-s.first],i=3*j;
        pos.array[i]=rest[i]+v*dx;
        pos.array[i+2]=rest[i+2]+v*dz;
      }
    }
    pos.needsUpdate=true;
  };
}

// Geographical clusters, not a repeated ribbon. Both water lanes and the
// camera channel are cut out at planting time, never hidden in a frame callback.
const patches:RushSpec[]=[
  [-12.03,3.74,.97,.69,11],[-10.94,2.87,.78,.46,13],[-9.98,1.81,1.13,.38,11],
  [-8.81,-.36,.91,.86,15],[-7.31,-.36,.76,.74,11],[-5.87,.49,.47,.51,9],
  [-4.46,.49,.53,.34,8],[-4.07,-1.52,.68,.61,8],[-2.11,.05,.71,.57,12],
  [-1.82,2.92,.38,.19,4],[.76,-1.41,.51,.7,9],[1.21,.17,.43,.24,4],
  [2.66,-1.22,.83,.68,10],[3.82,-1.17,.63,.39,7],
  [4.50,2.42,.39,.13,4],[4.65,2.46,.44,.08,3],
  [5.95,-1.36,.87,.51,11],[6.72,-.91,.75,.33,7],[7.35,-1.19,.43,.21,5],
  [6.59,-3.84,1.33,.26,12],[6.79,-3.99,1.07,.24,8],[6.94,-4.03,.68,.17,5],
  [1.74,-1.51,.68,.33,7],[.35,-1.58,.53,.34,5],[-.93,-1.51,.86,.63,12],
  [-2.77,-1.64,.57,.45,9],[-3.38,-2.19,.91,.52,11],[-4.44,-2.95,1,.52,14],
  [-5.68,-3.38,.89,.63,12],[-6.67,-4.72,1.47,.31,10],[-6.82,-6.43,1.26,.47,14],
  [-6.42,-7.54,.76,.24,11],[-6.81,-7.77,1.13,.43,12],[-7.74,-8.12,1.52,.38,14],
  [-3.32,-8.63,1.29,.48,15],[-3.77,-9.26,.84,.31,13],[-4.13,-10.41,1.27,.23,11],
  [-2.31,-8.38,1.11,.48,12],[-1.03,-8.74,.92,.68,10],[.31,-9.76,.89,.42,11],
  // The cove fish remains behind real reeds until the lens crosses the sill.
  [2.73,-1.36,1.51,.32,14],[3.08,-1.28,1.68,.31,17],[3.38,-1.44,1.78,.30,19],
  [3.74,-1.32,1.75,.34,16],[4.03,-1.32,1.62,.35,15],[4.41,-1.39,1.48,.26,9],
  [2.49,-1.45,1.63,.29,11],[2.78,-1.51,1.74,.33,15],[3.42,-1.50,1.72,.35,10],
];

export type RushSpec=readonly [x:number,z:number,height:number,radius:number,count:number];
export function rushes(group:T.Group,groundY:(x:number,z:number)=>number,sites:readonly RushSpec[]=patches,solidStems=false){
  const seed=random(814),r=(a:number,b:number)=>lerp(a,b,seed()),blades:Blade[]=[],patch=new Patch();
  const catkin=(c:T.Vector3)=>{
    for(let b=0;b<=5;b++)for(let s=0;s<6;s++){
      const angle=s*PI/3,w=b===0||b===5?.005:.014;
      const point=c.clone().add(V(cos(angle)*w+.002*b,.026*b,sin(angle)*w));
      const m=patch.length,nxt=m-s+(s+1)%6;
      patch.push(point,C(0x9c6638).lerp(C(0xcfa661),b*.116));
      if(b)patch.faces.push(m-6,m,nxt,m-6,nxt,nxt-6);
    }
  };
  for(const [x,z,h,rad,count] of sites){
    for(let i=0;i<count;i++){
      const base=V(x+r(-rad,rad),0,z+r(-rad,rad)*.56);
      base.y=groundY(base.x,base.z)-.047;
      const tone=C(0x455133).lerp(C(0x9d874b),r(.06,.83));
      for(let j=0;j<5;j++){
        const dir=r(-PI,PI),stem=j===4&&i%2===0;
        // Only the near bridge and shallows stands need this silhouette.
        // World-space selection also stays put in the mirror and on a seek.
        const curved=solidStems&&!stem&&h>.49&&((x>6.5&&x<10.58&&z>2.78&&z<5.86)||
          (x>-22.86&&x<-18.89&&(z>12.84&&z<14.34||z>20.6&&z<22.52)));
        const n=stem?6:curved?12:8,height=h*r(.56,1.12)*(stem?1.11:.92);
        const lean=height*(stem?.10:r(.14,.52));
        if(stem&&solidStems){
          // A single flat, nearly edge-on ribbon disappears against the sky.
          // The seed head is attached to a tapered stem that has a solid
          // profile from every angle and shares its tip wind sample.
          const sides=5,first=patch.length,tip=first+sides*n;
          blades.push({first,tip,root:base,dir,stem});
          for(let k=0;k<=n;k++){
            const t=k/n,travel=lean*(t*.24+t*t*.76);
            const c=V(base.x+travel*sin(dir),base.y+height*t,base.z+travel*cos(dir));
            const radius=lerp(.018,.010,t)*Math.sqrt(h);
            for(let a=0;a<sides;a++){
              const l=patch.length,next=l-a+(a+1)%sides,ang=a*2*PI/sides+dir;
              patch.push(c.clone().add(V(radius*cos(ang),0,radius*sin(ang))),tone.clone().multiplyScalar(.54+t*.62));
              if(k)patch.faces.push(l-sides,l,next-sides,l,next,next-sides);
            }
            if(k===n)catkin(c);
          }
          continue;
        }
        const rows=curved?3:2,first=patch.length,tip=first+rows*n;
        blades.push({first,tip,root:base,dir,stem});
        for(let k=0;k<=n;k++){
          const t=k/n,travel=lean*(t*.24+t*t*.76);
          const y=base.y+height*(t-(stem?0:.194*t**4));
          const c=V(base.x+travel*sin(dir),y,base.z+travel*cos(dir));
          const width=(stem?.006:.021)*Math.sqrt(h)*(stem?1:.79+.31*sin(PI*t)-t**3*.769);
          const turn=dir+.68*t,edge=V(width*cos(turn),0,-width*sin(turn));
          const a=tone.clone().multiplyScalar(.50+.81*t).lerp(C(0xd7b473),t**5*.12);
          const l=patch.length;
          patch.push(c.clone().sub(edge),a);patch.push(c.clone().add(edge),a.clone().multiplyScalar(.74));
          if(curved){
            // A slight cross-section instead of a flat card. The same
            // outer edges, falloff, material and position-only wind remain.
            const rib=width*.18*sin(PI*t);
            patch.push(c.clone().add(V(rib*sin(turn),0,rib*cos(turn))),a.clone().multiplyScalar(.87));
            if(k)patch.faces.push(l-3,l-1,l,l,l-1,l+2,l-1,l-2,l+2,l+2,l-2,l+1);
          }else if(k){
            patch.faces.push(l-2,l-1,l,l,l-1,l+1);
          }
          if(k===n&&stem)catkin(c);
        }
      }
    }
  }
  const mesh=patch.mesh('Wind rooted at the bank · rushes');
  thinLeaf(mesh.material);group.add(mesh);return reedWind(mesh.geometry,blades);
}

// Two uneven vegetated headlands form the distant shoreline. The irregular
// canopy runs across the slope and back down to water on the reverse side;
// high angles must not see a hollow rim or repeated crenellations.
function farShore(group:T.Group){
  const seed=random(81343),patch=new Patch();
  // Periodic, eased stands of different widths instead of a repeating row of
  // pointed crowns. The distant bank and its reflection share this contour.
  function stands(n:number){
    const samples=Array.from({length:n},()=>seed()-.5);
    return (u:number)=>{
      const i=Math.floor(u*n),f=u*n-i;
      return lerp(samples[i%n],samples[(i+1)%n],f*f*(3-2*f));
    };
  }
  for(let l=0;l<2;l++){
    const offset=patch.length,steps=1056;
    const grove=stands(43),crown=stands(143),brush=stands(311);
    for(let i=0;i<=steps;i++){
      const u=(i%steps)/steps,a=u*2*PI;
      const dist=28.7+6.75*l+1.32*cos(5*a)+2.72*sin(3*a+.21)+.48*cos(17*a+.84*l)+.15*grove(u);
      const growth=.54+.20*sin(7*a+l*3.6)+.36*grove(u);
      const edge=.28+l*.66+.91*growth+.19*crown(u)+.075*brush(u);
      const h=[-.36,.03,.19,.21+.51*edge,edge,edge*.81,.11,-.32];
      for(let j=0;j<h.length;j++){
        const d=dist+[-.8,0,.44,.69,1.24,1.97,3.15,3.38][j]+.06*brush(u);
        const p=V(d*cos(a),h[j],d*sin(a));
        const color=C(0x434f58).lerp(C(0x61695e),growth*.31+.25*(j===4?1:0))
          .multiplyScalar(.78+.13*crown(u)+.09*(j===4?1:0));
        patch.push(p,color);
        const k=offset+i*8+j;
        if(i&&j)patch.faces.push(k-9,k,k-1,k-9,k-8,k);
      }
    }
  }
  group.add(patch.mesh('Far bank · fixed horizon',false));
}

// Short ground cover at the exposed roots breaks up the bare mud of the grove.
function understory(group:T.Group,groundY:(x:number,z:number)=>number){
  const patch=new Patch(),seed=random(206),r=(a:number,b:number)=>lerp(a,b,seed());
  const blades:Blade[]=[];
  for(let i=0;i<1070;i++){
    const inner=i>=770;
    const x=inner?r(-4,9):r(-15,-6.72),z=inner?r(-13.8,-8.52):r(-8.9,2.77);
    const y=groundY(x,z);
    if(y<.05||(!inner&&x>-10&&z>.36)||(!inner&&x>-7.8&&z<-1.13&&z>-3.3))continue;
    const height=r(.085,.36),tone=C(0x42512e).lerp(C(0x8f7e41),r(.09,.72));
    for(let k=0;k<6;k++){
      const a=r(0,PI*2),base=patch.length;
      const head=V(cos(a),0,sin(a)),side=V(-head.z,0,head.x);
      const length=height*r(.53,1.21),lean=r(.28,1.13),w=.017*r(.48,1.13);
      const root=V(x+r(-.023,.023),y-.034,z+r(-.023,.023));
      blades.push({root,dir:a,stem:false,first:base,tip:base+6});
      for(let j=0;j<=3;j++){
        const t=j/3;
        const v=root.clone().addScaledVector(head,length*lean*t*t);v.y+=length*(1.5*t-.65*t**3);
        const c=tone.clone().multiplyScalar(.53+.76*t);
        const width=w*(1-t**3);
        patch.push(v.clone().addScaledVector(side,width),c);
        patch.push(v.clone().addScaledVector(side,-width),c);
        if(j){const b=base+j*2;patch.faces.push(b-2,b-1,b,b,b-1,b+1);}
      }
    }
  }
  const low=patch.mesh('Low grass · dappled bank shade');low.castShadow=false;
  thinLeaf(low.material);group.add(low);
  return reedWind(low.geometry,blades);
}

// A few partially curled pads are anchored in the lee of the outlet. Their
// centres stay in the shallow channel, not in the twig or walking lanes.
function pads(group:T.Group,groundY:(x:number,z:number)=>number){
  const patch=new Patch(),seed=random(461),r=(a:number,b:number)=>lerp(a,b,seed());
  for(const [x,z,count,radius] of [[-6.37,-7.84,8,.47],[-3.98,-8.47,6,.41],[-5.93,-9.55,6,.52],[-4.12,-10.47,4,.38]]){
    for(let i=0;i<count;i++){
      const px=x+r(-radius,radius),pz=z+r(-radius,radius);
      if(groundY(px,pz)>0)continue;
      const rad=r(.056,.147),dir=r(-PI,PI),base=patch.length;
      const c=C(0x495a39).lerp(C(0x9b8735),r(.06,.56)),h=.006+r(0,.007);
      patch.push(V(px,h,pz),c.clone().multiplyScalar(.58));
      for(let k=0;k<=20;k++){
        const a=dir+.16+k*(2*PI-.32)/20,span=rad*(1+.09*cos(a*3+dir));
        const lift=span*(.067+.043*sin(a*5)+.065*cos(a+dir));
        const p=V(px+span*cos(a),h+lift,pz+.81*span*sin(a));
        patch.push(p,c.clone().multiplyScalar(.84+.21*sin(a*7)+.16*cos(a)));
        if(k)patch.faces.push(base,base+k+1,base+k);
      }
    }
  }
  const pads=patch.mesh('Inlet · quiet-water pads');
  group.add(pads);
  return (t:number)=>{
    pads.position.x=.009*sin(.91*t);pads.position.y=.002*sin(1.68*t);
    pads.position.z=.006*cos(.73*t);
  };
}

export function buildFeaturePlants(group:T.Group,groundY:(x:number,z:number)=>number){
  farShore(group);const groundCoverAt=understory(group,groundY);
  const leavesAt=trees(group),grassAt=rushes(group,groundY),padsAt=pads(group,groundY);
  return (t:number)=>{leavesAt(t);grassAt(t);groundCoverAt(t);padsAt(t);};
}
