import * as T from 'three';
import {C,random} from '../loft';
import {stoneSurface} from '../blockout/rock-surface';
import {sediment,type Detail,type SurfaceHit,type SurfaceType} from './terrain-sediment';

type Knot=readonly [number,number];
const {sin,cos,max,min,PI}=Math,{lerp,smoothstep,clamp}=T.MathUtils;
export const REACH_STAGE={
  lookout:[-33,10.5,.20],strike:[-21,15.2,.079987679365477],
  wing:[10.5,3.9,.20],fish:[18,-6.6,.20],
} as const; // X/Z/Y
export const REACH_SUN=[-.72,.35,.67] as const;
export const REACH_SPAN={width:220,depth:194,skyRadius:180} as const;

const SOUTH:Knot[]=[
  [-104,11.2],[-75,13.3],[-56,14.0],[-46,13.5],[-41,12.6],[-37.2,11.1],[-34.1,10.25],
  [-32.1,10.75],[-29.5,10.55],[-27.8,11.65],[-25.4,15.6],[-23.4,19.4],[-21,21.28],
  [-17.3,21.05],[-14,19.3],[-11,17.16],[-6.8,15.2],[-.8,15.62],
  [3.8,14.6],[7.1,12.8],[9.6,11.72],[11.3,10.9],[13.4,10.82],[16.3,11.6],
  [20.4,13.09],[23.65,14.08],[26.3,17.41],[28.11,18.41],[31.8,16.84],
  [34.35,17.33],[43.1,18.24],[50.7,21.8],
  [65,25.3],[81,25.8],[103,35.3],
];
const NORTH:Knot[]=[
  [-104,-15.5],[-82,-14.5],[-64,-16],[-51,-17.1],[-37,-17.4],[-26.3,-16.3],
  [-18.5,-15.7],[-12,-14.96],[-5.3,-13.45],[1.8,-14.45],[7.6,-11.7],
  [10.2,-9.72],[12.55,-8.66],[14.2,-8.54],[15.72,-8.42],[16.65,-9.19],
  [17.7,-9.6],[19.2,-9.51],[20.14,-8.58],[21.54,-8.11],[23,-8.26],[26.3,-8.74],
  [29.4,-9.34],[32,-9.90],[34.8,-10.05],[36.7,-10.61],[38.65,-12.08],
  [41.45,-18.6],[44.2,-23.25],[51,-27.15],[61.4,-28.4],[79.8,-33.8],[104,-40.6],
];
const lerpKnots=(xs:Knot[],x:number)=>{
  let i=0;while(i<xs.length-2&&x>xs[i+1][0])i++;
  const a=xs[i],b=xs[i+1],before=xs[max(0,i-1)],after=xs[min(xs.length-1,i+2)];
  const d=b[0]-a[0],t=clamp((x-a[0])/d,0,1);
  const m=(b[1]-before[1])/max(d,b[0]-before[0]),n=(after[1]-a[1])/max(d,after[0]-a[0]);
  return lerp(a[1],b[1],t*t*(3-2*t))+d*(t*(1-t)*(1-t)*m+t*t*(t-1)*n);
};
export const bankAt=(south:boolean,x:number)=>lerpKnots(south?SOUTH:NORTH,x)
  +.043*sin(2.81*x+.4)+.023*sin(6.77*x+1.1);
const channel=(x:number)=>-10.61-.164*(x-23)+.105*sin(.84*x+.43);
const activeCreek=(x:number)=>smoothstep(x,20.64,23.59)*(1-smoothstep(x,38.9,41.32));
const west=(x:number)=>1-smoothstep(x,-32.7,-25.4);
const wash=(x:number)=>Math.exp(-Math.pow((x-27.27)/3.93,2));
// Real dry contour on the back of the bank, well apart from the adult's
// lower mud lane. The narrow saddle has separate exits to the cove and
// gravel shoulder, and doesn't fill the visible main runnel.
const backbank=[
  [11.78,-15.1,.720],[11.85,-14.66,.680],[12.06,-12.76,.517],[12.38,-11.30,.327],
  [13.42,-10.13,.175],[14.73,-9.17,.124],[15.13,-8.98,.123],[17.38,-9.28,.124],
  [19.92,-9.93,.130],[20.73,-10.53,.147],[21.56,-12.77,.181],[22.14,-16.09,.237],
  [23.99,-18.57,.439],[25.36,-18.17,.438],[26.66,-16.72,.312],[28.90,-13.62,.133],
  [31.77,-13.78,.127],[33.34,-14.67,.128],[34.52,-16.61,.203],[36.04,-19.31,.386],
  [39.23,-20.05,.373],[41.51,-20.01,.358],
] as const;
function backLedge(x:number,z:number,height:number){
  if(x<11.2||x>42.65||z>-7.68||z<-21.25)return height;
  let near=Infinity,y=0;
  for(let i=1;i<backbank.length;i++){
    const [a,b,ay]=backbank[i-1],[c,d,by]=backbank[i];
    const dx=c-a,dz=d-b,u=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    const dist=Math.hypot(x-a-u*dx,z-b-u*dz);
    if(dist<near){near=dist;y=lerp(ay,by,u);}
  }
  const sheltered=Math.max(
    smoothstep(x,21.3,22.3)*(1-smoothstep(x,27.6,28.8))*(1-smoothstep(z,-16.0,-14.2)),
    smoothstep(x,34.7,35.55)*(1-smoothstep(z,-18.3,-16.8)));
  const flank=1-smoothstep(near+.043*sin(x*1.49-z),.66+.35*sheltered,1.42+.26*sheltered);
  return lerp(height,y+.012*sin(x*3.78+z*1.96)+.014*cos(x*.69-z*1.41),flank);
}

function bankY(south:boolean,x:number,z:number,d:number){
  const a=west(x),b=smoothstep(x,19,22)*(1-smoothstep(x,38,43));
  const humps=.50+.27*sin(.83*x+.53*z)+.13*cos(1.97*z+.41*x)+.08*cos(4.7*x-.41*z);
  const rip=.033*sin(2*x+.9*z)+.011*sin(5.17*x+3.21*z);
  const toe=d<0?(south?.23:.27)*d-.031:-.031+.131*smoothstep(d,0,.64);
  const rise=1.04+1.76*(south?a:.22+.44*sin(x*.15+.21));
  const hill=(.21+humps*.58)*smoothstep(d,.37,1.32)*smoothstep(d,.55,3.65)*rise;
  const shelves=.72*sin(.34*x+.16*z)+.84*cos(.21*z-.37*x)+.23*sin(.56*x+z*.35);
  const upland=(1.11+.52*cos(.12*z+x*.13)+.35*cos(.31*x)+shelves*.46)*smoothstep(d,3.8,11.8);
  let y=toe+hill+upland+(.15+.85*smoothstep(d,.24,1.7))*rip;
  if(south&&x>19&&x<36){
    // Across the mud shots is a low flood fan with a recessed shore, not a
    // continuous uphill wall. The deeper shelf stays dry on the far terrace.
    y-=(hill*.63+upland*.23)*wash(x)*(1-smoothstep(d,5.15,12.8));
  }
  if(south&&a>.05){
    const neck=.52*sin((x+38)*2.05+.31*z),gully=1-smoothstep(Math.abs(neck),.18,.63);
    y-=a*.345*gully*smoothstep(d,.24,1.48)*(1-smoothstep(d,2.3,5.9));
    if(Math.hypot((x+33)/1.43,(z-10.5)/1.1)<1.15)y=min(y,.129);
  }
  if(!south&&activeCreek(x)>.001){
    const sluice=Math.abs(z-channel(x)),basin=1-smoothstep(sluice,.34,.73);
    const plateau=.063+.038*humps+.017*sin(.62*x+1.41*z)+.012*sin(7*x-2.74*z);
    y=lerp(y,plateau,b*smoothstep(d,.21,.61)*(1-smoothstep(d,5.95,8.83)));
    y=lerp(y,-.227-.10*sin(.63*x)+.01*cos(5*x+z),basin*activeCreek(x));
    const mound=1-smoothstep(Math.hypot((x-34.59)/.84,(z+11.36)/.79),.46,1.03);
    // Only the real raised foothold uses the fill. A zero-valued mound used
    // to lift the whole offshore ribbon to -.12, exposing its straight trim.
    if(mound>0)y=max(y,mound*(.209+.014*sin(2*x-6*z))-.12);
  }
  return south?y:backLedge(x,z,y);
}

class Panel {
  p:number[]=[];c:number[]=[];f:number[]=[];frames:number[]=[];
  get size(){return this.p.length/3;}
  v(x:number,y:number,z:number,c:T.Color){
    const i=this.size;this.p.push(x,y,z);this.c.push(c.r,c.g,c.b);return i;
  }
  face(a:number,b:number,c:number){this.f.push(a,b,c);}
  mesh(name:string,material:T.Material,type:SurfaceType,cast=true){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    if(this.frames.length)g.setAttribute('strataFrame',new T.Float32BufferAttribute(this.frames,4));
    g.setIndex(this.f);g.computeVertexNormals();
    const m=new T.Mesh(g,material);m.name=name;
    m.userData.reachType=type;m.userData.bedRock=type==='rock';
    m.castShadow=cast;m.receiveShadow=true;return m;
  }
}
const deep=[-4.3,-3.2,-2.45,-1.82,-1.24,-.84,-.54,-.34,-.20,-.095,0];
const dense=Array.from({length:31},(_,i)=>(i+1)*.205);
const upper=[6.83,7.25,7.95,8.79,10,11.4,13.5,16.3,20,25,32,44,57,73];
function ribbon(south:boolean,x0:number,x1:number,detail:Detail){
  const isSilt=!south&&x0>=8.0,isGravel=south&&x0>=-26,type=isSilt?'silt':isGravel?'gravel':'grass';
  const p=new Panel(),ups=isSilt?[...Array.from({length:23},(_,i)=>6.62+i*.24),...upper.filter(d=>d>12)]:upper;
  const us=[...deep,...dense,...ups],segs=Math.ceil((x1-x0)/(x0<-50||x0>50?.43:.205));
  for(let i=0;i<=segs;i++){
    const x=lerp(x0,x1,i/segs),coast=bankAt(south,x);
    for(let j=0;j<us.length;j++){
      const d=us[j],z=coast+(south?d:-d),y=bankY(south,x,z,d),inland=smoothstep(d,.025,2.45);
      const col=south?
         C(0x4d4136).lerp(C(0x5c6063),1-west(x))
         .lerp(C(0x4b533b).lerp(C(0x99906f),.60*(1-west(x))),inland):
         C(isSilt?0x34383a:0x354042).lerp(C(isSilt?0x565042:0x5a6547),inland);
      const patch=.61+.23*sin(.78*x+.44*z)**2+.26*cos(.21*x-1.75*z)**2;
      col.multiplyScalar(patch+.08*cos(12.3*x+4.1*z));
      if(south&&x>19&&x<36){
        const bare=wash(x)*smoothstep(d,-.22,.52)*(1-smoothstep(d,2.05,7.2));
        col.lerp(C(0x6b6251).multiplyScalar(.77+.26*patch),bare*.71);
      }
      if(detail==='block')col.lerp(C(south?0x8d7153:isSilt?0x5a745d:0x5d8171),.48);
      const k=p.v(x,y,z,col);
      if(i&&j){
        const q=k-us.length;
        if(south){p.face(q-1,k,k-1);p.face(q-1,q,k);}
        else{p.face(q-1,k-1,k);p.face(q-1,k,q);}
      }
    }
  }
  // An open height surface should receive the moving shadow of the bird
  // and reeds, but not write a near-coplanar second copy into their map.
  const m=p.mesh(south?'South bank · root bluff and broken sand shelves':
    isSilt?'North bank · dark silt spine and tide runnel':'Opposite bank · layered rising ground',sediment(type,detail),type,!isSilt);
  return m;
}

type Bar={name:string,x:number,z:number,rx:number,rz:number,y:number,angle:number,tint:number,type:'gravel'|'silt',seed:number};
function bars(o:Bar,detail:Detail){
  const p=new Panel(),r=random(o.seed),w=86,cross=[0,.08,.16,.23,.32,.42,.52,.61,.69,.77,.84,.90,.96,1,1.095,1.22,1.39,1.60,1.82];
  const col=C(o.tint);
  for(let j=0;j<cross.length;j++){
    const s=cross[j];
    for(let k=0;k<=w;k++){
      const a=k%w*2*PI/w,n=1+.10*sin(3*a+.89)+.061*cos(5*a-1.2)+.035*cos(7*a);
      const dx=o.rx*s*n*cos(a),dz=o.rz*s*(n+.13*cos(2*a))*sin(a);
      const x=o.x+dx*cos(o.angle)-dz*sin(o.angle),z=o.z+dz*cos(o.angle)+dx*sin(o.angle);
      const end=1-smoothstep(s,.73,1.17),wave=sin(1.16*x-2.78*z+.94*sin(3.12*a));
      const y=o.y*end+.036*s*sin(6.4*a)+.041*s*wave*end-.36*max(0,s-.87)-.04*max(0,s-1.17);
      const shade=.83+.13*cos(1.54*x-2.2*z)+.10*r();
      const i=p.v(x,y,z,col.clone().multiplyScalar(shade*(.61+.39*end)));
      if(j&&k){const q=i-w-1;p.face(q-1,q,i-1);p.face(q,i,i-1);}
    }
  }
  return p.mesh(o.name,sediment(o.type,detail),o.type);
}

type Rock=readonly [x:number,z:number,y:number,rx:number,rz:number];
const stages:Rock[]=[
  [...REACH_STAGE.lookout,1.1,.90],[...REACH_STAGE.strike,1.03,.89],
  [...REACH_STAGE.wing,1.21,.97],[...REACH_STAGE.fish,1.29,.98],
];
const rockBanks:Rock[][]=[
  [[-34.49,10.27,.27,.75,.54],[-34.03,11.33,.36,1.08,.44],[-33.72,9.22,.124,.84,.52],[-32.3,11.13,.18,.70,.48],
   [-36.01,10.68,.43,1.19,.59],[-36.94,10.39,.132,1.0,.66],[-37.76,11.81,.72,1.13,.49],[-29.26,10.62,.17,1.3,.56]],
  [[-22.18,14.78,.037,.75,.68],[-20.17,14.54,.044,.47,.36],[-19.40,14.19,.067,.76,.44]],
  [[8.90,3.96,.154,.76,.66],[9.91,2.82,.126,1.01,.76],[10.95,2.68,.169,.89,.71],
   [11.12,4.89,.141,.93,.71],[11.73,3.79,.115,.68,.72],[12.11,2.78,.19,1.03,.54],
   [9.45,5.15,.087,.61,.47],[8.18,3.23,.088,.911,.47],[13.05,3.21,.082,.692,.47],
   [11.88,5.73,-.009,.90,.48],[9.86,6.39,-.008,.63,.65]],
  [[16.71,-6.74,.137,.76,.65],[17.14,-7.56,.145,.81,.57],[18.89,-7.02,.167,.93,.72],
   [19.29,-7.66,.13,.86,.60],[20.01,-8.19,.146,.73,.65],[15.88,-7.77,.063,.68,.49],
   [19.18,-5.69,.35,1.0,.66],[18.20,-5.64,.24,.76,.52],[16.48,-8.45,.137,.67,.61],
   [16.00,-9.27,.140,.73,.54],[16.61,-9.57,.17,.76,.73],[18.20,-9.27,.084,.67,.57]],
  [[27.1,-12.07,.117,.59,.38],[28.26,-12.58,.136,.88,.56],[29.39,-12.96,.154,.86,.52],
   [30.48,-13.19,.139,.79,.50],[31.58,-13.37,.156,.72,.46],[32.54,-13.49,.120,.73,.51],
   [33.26,-13.68,.109,.70,.46],[34.05,-13.83,.121,.86,.46],[35.19,-13.96,.161,.83,.50],
   [36.25,-14.01,.123,.86,.54],[37.29,-13.92,.137,.80,.49]],
  [[41.28,-15.96,.064,.93,.54],[42.41,-16.72,.017,.79,.47],[42.79,-17.26,-.031,.52,.38]],
];
function rockfields(group:T.Group,detail:Detail){
  const rnd=random(6197),r=(a:number,b:number)=>lerp(a,b,rnd());
  const mat=detail==='block'?new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}):stoneSurface;
  const blocks=rockBanks.map(()=>new Panel());
  const names=['Root ledges · broken schist','Shallow bar · stage pebbles','Bridge island · exposed terraces',
    'Cove sill · wet schist','Runoff bar · gravel lenses','Outlet lip · drowned shale'];
  const colors=[0x6a685b,0x82796a,0x7c817e,0x586769,0x5f6462,0x555e5d];
  function stone(p:Panel,[x,z,top,rx,rz]:Rock,tint:number,flat:boolean,small=false){
    const n=small?9:26,o=p.size,phase=r(0,2*PI);
    const rings=small?[[.34,.87],[1,.41],[.82,0]]:[[flat?.75:.38,1],[.85,.975],[.92,.88],[1,.55],[.99,.22],[.95,0]];
    const base=C(tint).lerp(C(0x464943),r(0,.36));
    const v=(a:number,y:number,b:number,s:number)=>{
      p.frames.push(x,z,.89*phase,phase/(2*PI));
      return p.v(a,y,b,base.clone().multiplyScalar(s));
    };
    v(x,top,z,.98);
    for(let i=0;i<rings.length;i++)for(let j=0;j<n;j++){
      const [d,h]=rings[i],a=2*PI*j/n;
      const wobble=d*(1+.066*sin(a*3+phase)+.046*cos(a*5)+.035*sin(a*8-phase));
      const lower=1-h,deep=lower*(.83+.12*sin(3*a+phase)+.13*cos(6*a-phase));
      const y=top-(top+.16)*deep-(flat?0:.062*sin(a*5+phase)*top*lower);
      const u=v(x+rx*(cos(a)*wobble+.087*lower*cos(phase)),y,
        z+rz*(sin(a)*wobble+.067*lower*sin(phase)-.08*cos(a)*d),(.58+.47*h)*r(.88,1.10));
      const next=o+1+i*n+(j+1)%n;
      if(!i)p.face(o,next,u);else{p.face(u-n,next-n,u);p.face(u,next-n,next);}
    }
  }
  for(let i=0;i<4;i++)stone(blocks[i],stages[i],colors[i],true);
  for(let k=0;k<blocks.length;k++){
    const p=blocks[k],field=rockBanks[k],tint=colors[k];
    for(const s of field)stone(p,s,tint,k>=3);
    // Surface furniture is the same in block and art, including rough footholds.
    for(let i=0;i<(k===2?207:k===4?98:k===5?18:142);i++){
      const near=field[i%field.length],radius=.031+Math.pow(rnd(),1.48)*.14;
      const x=near[0]+r(-1,1)*near[3]*1.6,z=near[1]+r(-1,1)*near[4]*1.5;
      if(stages.some(([a,b,,rx,rz])=>Math.hypot((x-a)/rx,(z-b)/rz)<1.14))continue;
      if(k===2&&x>10.43&&x<11.15&&z>5.03)continue;
      if(k===3&&x<16.97&&z<-6.51&&z>-7.45)continue;
      stone(p,[x,z,r(-.050,.065)+radius*r(.2,.7),radius*r(.84,1.53),radius*.72],tint,false,true);
    }
  }
  const meshes=blocks.map((p,k)=>p.mesh(names[k],mat,'rock'));
  group.add(...meshes);
  return meshes;
}

export function landforms(group:T.Group,detail:Detail){
  const bank=[
    ribbon(true,-106,-26,detail),ribbon(true,-26,105,detail),
    ribbon(false,-105,8.0,detail),ribbon(false,8.0,106,detail),
  ];
  const islands:Bar[]=[
    {name:'Isolated sand bar · shallow fan',x:-21.04,z:14.30,rx:3.28,rz:1.86,y:.043,angle:-.31,tint:0x9b8767,type:'gravel',seed:4117},
    {name:'Bridge island · sloping gravel cusp',x:10.55,z:3.40,rx:2.42,rz:2.45,y:.102,angle:.08,tint:0x777563,type:'gravel',seed:3302},
    {name:'Inlet peninsula · sheltering silt',x:17.87,z:-7.15,rx:2.40,rz:1.36,y:.073,angle:-.66,tint:0x575749,type:'silt',seed:4705},
    {name:'West-facing reed foot · cove lee boundary',x:15.75,z:-5.64,rx:.56,rz:.40,y:.043,angle:-.08,tint:0x545549,type:'silt',seed:22086},
    {name:'Cove root · spit connecting the peninsula',x:19.28,z:-8.62,rx:1.34,rz:1.27,y:.126,angle:.56,tint:0x5e5946,type:'silt',seed:7704},
    {name:'Cove reed bed · rooted pocket below the viewing sill',x:18.31,z:-8.61,rx:1.09,rz:.42,y:.077,angle:.061,tint:0x4b5041,type:'silt',seed:22190},
    {name:'Runnel shoulder · low rootbed between the paths',x:31.63,z:-12.39,rx:.61,rz:.24,y:.017,angle:-.08,tint:0x494940,type:'silt',seed:22890},
    {name:'Downstream scallop · mud emerging in the outflow',x:37.4,z:-11.78,rx:2.37,rz:.76,y:.13,angle:-.40,tint:0x484944,type:'silt',seed:10774},
    {name:'Distant gravel eyot · southern river bend',x:56.7,z:.33,rx:7.8,rz:2.75,y:.90,angle:.23,tint:0x676b60,type:'gravel',seed:2209},
    {name:'Distant wet meadow · behind the crossing',x:-62.6,z:-4.75,rx:10.7,rz:4.80,y:1.24,angle:.43,tint:0x5a6965,type:'silt',seed:9244},
  ].map(o=>({...o,type:o.type as 'silt'|'gravel'}));
  const barsMade=islands.map(o=>bars(o,detail));
  group.add(...bank,...barsMade);
  return [...bank,...barsMade,...rockfields(group,detail)];
}

/** Query the same surfaces that are visible. Deep water is not a fake deck. */
export function survey(surfaces:readonly T.Mesh[]){
  type Tri={x:number;y:number;z:number;ux:number;uz:number;uy:number;vx:number;vz:number;vy:number;inv:number;type:SurfaceType};
  const cells=new Map<number,Tri[]>(),key=(x:number,z:number)=>x+8192*z;
  for(const m of surfaces){
    const p=m.geometry.getAttribute('position'),f=m.geometry.index,type=(m.userData.reachType??'rock') as SurfaceType;
    for(let k=0;k<(f?f.count:p.count);k+=3){
      const a=f?f.getX(k):k,b=f?f.getX(k+1):k+1,c=f?f.getX(k+2):k+2;
      const x=p.getX(a),y=p.getY(a),z=p.getZ(a),ux=p.getX(b)-x,uy=p.getY(b)-y,uz=p.getZ(b)-z,
        vx=p.getX(c)-x,vy=p.getY(c)-y,vz=p.getZ(c)-z,d=ux*vz-uz*vx;
      if(Math.abs(d)<1e-10||max(y,y+uy,y+vy)<-.056)continue;
      const tri={x,y,z,ux,uy,uz,vx,vy,vz,inv:1/d,type};
      const xmin=Math.floor(x+min(0,ux,vx)),xmax=Math.floor(x+max(0,ux,vx)),
        zmin=Math.floor(z+min(0,uz,vz)),zmax=Math.floor(z+max(0,uz,vz));
      for(let i=xmin;i<=xmax;i++)for(let j=zmin;j<=zmax;j++){
        const id=key(i,j);let near=cells.get(id);if(!near){near=[];cells.set(id,near);}
        near.push(tri);
      }
    }
  }
  return (x:number,z:number):SurfaceHit=>{
    let y=-Infinity,type:SurfaceType='water';
    for(const a of cells.get(key(Math.floor(x),Math.floor(z)))??[]){
      const dx=x-a.x,dz=z-a.z,s=(dx*a.vz-dz*a.vx)*a.inv,t=(a.ux*dz-a.uz*dx)*a.inv;
      if(s< -1e-7||t< -1e-7||s+t>1+1e-7)continue;
      const v=a.y+s*a.uy+t*a.vy;if(v>y){y=v;type=a.type;}
    }
    return y>=-.055?{y,type}:{y:-Infinity,type:'water'};
  };
}
