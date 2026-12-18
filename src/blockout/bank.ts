import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {random,V,C} from '../loft';
import type {Stage,XZ} from './layout';
import {bakeRiverBed} from './shallows';
import {stoneSurface} from './rock-surface';
import {reedWind,type Blade} from './reed-wind';

const {sin,cos,PI}=Math;
const {lerp,smoothstep}=T.MathUtils;
type Stone=[x:number,z:number,top:number,rx:number,rz:number];
type Bed=[x:number,z:number,height:number,spread:number,plants:number];
export const screen:Stone=[5.96,.53,1.61,.95,.48];
const shelves:Stone[]=[
  [-8.91,-.31,.69,1.41,.89],[-7.52,.53,.355,.74,.62],[-7.87,.88,.159,.49,.32],
  [-5.52,-.52,.167,.97,.73],[-4.74,.01,.135,.62,.48],[-4.29,.41,.076,.32,.24],
  [-1.29,-.50,.139,.51,.44],[.73,.05,.184,.65,.53],[1.26,.38,.12,.53,.39],
  [2.14,.32,.124,.74,.6],[4.11,.64,.128,.90,.53],[4.61,.04,.187,.77,.72],
  [5.26,.83,.46,.82,.58],[5.67,1.14,.77,.62,.51],screen,[6.12,1.00,.95,.89,.58],[6.93,1.11,.47,.51,.42],
  [6.56,1.37,.145,.45,.29],[7.22,1.37,.096,.309,.232],
  [8.60,-.95,.238,1.10,.79],[9.71,-.78,.229,1.42,.87],[10.71,-.04,.276,.78,.67],
  [11.2,-.95,.45,1.42,.89],
];
// The narrow spit is continuous, with a second reach of water behind it.
const coast=[[-24,.07],[-10,.24],[-7.13,.20],[-6.20,-.03],[-4.95,-.10],[-3.22,-.19],
  [-2.36,-.47],[-1.44,-.55],[-.05,-.25],[.97,.07],[2.59,.12],[3.51,.23],
  [4.96,.27],[5.79,.07],[6.58,-.67],[7.64,-.84],[9.66,-.51],[11.17,-.014],[17,.09],[24,.11]];
function waterline(x:number){
  let i=0;
  while(i<coast.length-2 && x>coast[i+1][0])++i;
  const [a,v]=coast[i],[b,w]=coast[i+1];
  return lerp(v,w,smoothstep(x,a,b))+.046*sin(x*7.98)+.021*cos(x*17.21);
}
function back(x:number){
  return -2.5+.31*sin(.95*x)+.104*cos(2.5*x)-.48*smoothstep(x,4,8);
}
const beds:Bed[]=[
  [-8.37,1.38,1.64,.53,19],[-7.70,1.37,.72,.28,7],[-9.23,-1.14,1.38,.85,14],
  [-7.52,-.91,.87,.46,9],[-5.13,-1.76,.47,.52,7],[-4.74,.55,.46,.29,5],
  [-4.25,-1.51,.92,.42,9],[-3.92,-1.49,.56,.51,8],[-1.44,-1.54,.85,.58,8],
  [-1.10,.09,.38,.27,5],[.80,-1.60,.66,.41,7],[1.41,-1.53,1.10,.43,9],
  [1.67,.84,.364,.23,5],[4.02,-1.72,.74,.8,11],[4.70,-1.41,1.16,.59,8],
  [5.22,1.76,1.69,.33,16],[5.71,1.95,2.24,.27,16],[5.99,1.95,2.38,.38,18],
  [6.30,1.93,2.23,.37,20],[6.53,1.96,1.92,.25,16],[6.76,1.96,1.63,.25,13],
  [6.97,1.92,1.08,.21,8],[7.17,1.76,.62,.14,4],[6.2,2.22,.76,.80,19],
  [6.01,-2.04,.74,.46,11],[8.96,-1.91,.79,.51,7],[9.42,-.06,.62,.26,6],
  [10.27,.26,1.28,.46,11],[11.01,-.43,1.67,.72,15],
  [6.19,1.87,2.28,.54,17],[5.54,1.80,1.98,.41,13],
];
const stoneColours=[0x5d6a6a,0x68716a,0x6b6158,0x465861,0x57696a,0x51515c];
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide});
// World-space shale striations persist on the same stones throughout the move.
mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 rockPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n rockPoint=position;');
  shader.fragmentShader=`varying vec3 rockPoint;
    float h(vec2 p){
      vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
    }
    float stoneNoise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.)),f.x),f.y);
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 pt=rockPoint.xz+rockPoint.y*vec2(.22,1.5);
    float n0=stoneNoise(pt*5.);
    float n1=stoneNoise(pt*13.+n0*2.);
    float n2=stoneNoise(pt*48.+n1);
    float n3=stoneNoise(pt*149.);
    float grain=.49*n0+.26*n1+.18*n2+.07*n3;
    float wet=1.-smoothstep(.005,.115,rockPoint.y+.042*(n1-.5));
    float slope=1.-abs(normalize(vNormal).y);
    float seam=abs(fract(rockPoint.y*18.+.46*n0+.20*n1+.11*n2)-.5);
    float mineral=smoothstep(.58,.78,.71*n0+.29*n1);
    float dust=smoothstep(.47,.71,n2*.67+grain*.33);
    float moss=smoothstep(.48,.73,.66*n0+.34*n1)
      *smoothstep(.008,.082,rockPoint.y)*(.70-.46*slope);
    diffuseColor.rgb*=.54+.77*grain+.15*n3;
    diffuseColor.rgb+=vec3(.073,.048,.028)*mineral*(1.-wet*.65);
    diffuseColor.rgb+=vec3(.038,.031,.025)*dust*(1.-wet);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.75+vec3(.028,.040,.014),moss*.78);
    diffuseColor.rgb*=1.-.27*(1.-smoothstep(.012,.082,seam))*slope;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.52,.64,.69),wet*.75);
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.38,wet*.68);
  `);
};
function geometry(vertices:number[],colours:number[],indices:number[]){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));g.setIndex(indices);
  g.computeVertexNormals();return g;
}
export function buildBank(scene:T.Scene,stage:Stage){
  const randomValue=random(2253);
  const rnd=(a=0,b=1)=>lerp(a,b,randomValue());
  const blockers:T.Mesh[]=[];
  const map:{shore:XZ[],rocks:XZ[][],clumps:Bed[]}={shore:[],rocks:[],clumps:beds};
  const emit=(g:T.BufferGeometry,name:string,m:T.Material=mat)=>{
    const mesh=new T.Mesh(g,m);mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=true;
    scene.add(mesh);blockers.push(mesh);return mesh;
  };
  {
    const v:number[]=[],c:number[]=[],f:number[]=[];
    const bank=[0,.035,.089,.25,.47,.67,.87,.95,1];
    const rear:XZ[]=[];
    for(let i=0;i<=360;i++){
      const x=-22+i*44/360,head=waterline(x),end=back(x);
      map.shore.push([x,head]);rear.push([x,end]);
      bank.forEach((u,j)=>{
        const rim=Math.min(u,1-u),z=lerp(head,end,u);
        const y=rim===0?-.08:Math.min(.097,.016+.095*smoothstep(rim,0,.28))+.011*sin(7.23*x+z*3.2)+rnd(-.015,.015);
        v.push(x,y,z);const k=c.length/3;
        const colour=C(0x25343c).lerp(C(0x46563c),smoothstep(rim,.016,.36)).multiplyScalar(rnd(.60,1.01));
        c.push(...colour.toArray());
        if(i&&j)f.push(k-10,k-1,k,k-10,k,k-9);
      });
    }
    map.shore.push(...rear.reverse());
    emit(geometry(v,c,f),'Spit');
  }
  const gravel:T.BufferGeometry[]=[];
  function stone([x,z,top,rx,rz]:Stone,flat=false,detail=true){
    const v:number[]=[x,top,z],f:number[]=[],col:number[]=[];
    const base=C(stoneColours[Math.floor(rnd(0,stoneColours.length))]);
    const outcrop=top===screen[2];
    const count=detail?21:8,seed=rnd(0,6.28),perimeter:XZ[]=[];
    const rings=detail?[[flat?.63:.29,1],[.80,.989],[.91,.88],[.955,.69],[1,.23],[.94,0]]:[[.60,.94],[1,.5],[.86,0]];
    col.push(...base.clone().multiplyScalar(flat?.70:.95).toArray());
    for(let i=0;i<rings.length;i++){
      const [raw,h]=rings[i];
      const radius=outcrop?raw*(1-.32*h):raw;
      for(let j=0;j<count;j++){
        const a=2*PI*j/count,bulge=1+.062*cos(3*a+seed)+.071*sin(5*a-2*seed)+.029*sin(a*7+.61*seed);
        const xx=x+rx*(cos(a)*radius*bulge*(1+.087*sin(2*a))+.07*(1-h)*sin(seed)),
              zz=z+rz*(sin(a)*radius*bulge*(1.08-.088*sin(2*a))+.105*(1-h)*cos(seed));
        const yy=(flat&&i===0)?top:lerp(-.095,top,h-(1-h)*(.082*sin(3*a)+.12*cos(4*a+seed))-.028*(!flat?cos(3*a+seed):0))-(outcrop?.18*radius*(1+cos(a-.13)):0);
        if(i===rings.length-2)perimeter.push([xx,zz]);
        const colour=base.clone().multiplyScalar((.46+.67*h)*(.70+.29*smoothstep(yy,-.02,.113))*(rnd(.84,1.09)+.062*sin(a*3+seed)));
        col.push(...colour.toArray());v.push(xx,yy,zz);
        const k=i*count+j+1,next=i*count+1+(j+1)%count;
        if(i===0)f.push(0,next,k);else f.push(k-count,next-count,k,k,next-count,next);
      }
    }
    if(detail)map.rocks.push(perimeter);
    const geom=geometry(v,col,f);
    const frames=new Float32Array(v.length/3*4);
    const salt=(seed/6.28+.271)%1;
    const orientation=.9*seed;
    for(let i=0;i<frames.length;i+=4) {
      frames[i]=x;frames[i+1]=z;frames[i+2]=orientation;frames[i+3]=salt;
    }
    geom.setAttribute('strataFrame',new T.Float32BufferAttribute(frames,4));
    return geom;
  }
  for(const s of stage.stations){
    emit(stone([s.x,s.z,s.y,...s.radius],true),'Footing '+(s.id+1),stoneSurface);
  }
  for(const rock of shelves)gravel.push(stone(rock));
  for(let i=0;i<254;i++){
    const x=rnd(-10.6,11.5),z=waterline(x)+rnd(-.17,.59);
    if(stage.stations.some(s=>Math.hypot((x-s.x)/s.radius[0],(z-s.z)/s.radius[1])<1.02))continue;
    if(Math.hypot(x-stage.strike.x,z-stage.strike.z)<1.12)continue;
    const r=rnd(.033,.16);
    gravel.push(stone([x,z,r*rnd(.22,.78),r*1.46,r*rnd(.6,1.13)],false,false));
  }
  emit(mergeGeometries(gravel),'Shore rock & reveal sill',stoneSurface);
  bakeRiverBed(scene,blockers);
  // Thin curved ribbon blades gather in groups around a few taller seed spires.
  const v:number[]=[],col:number[]=[],f:number[]=[];
  const blades:Blade[]=[];
  const blade=(a:T.Vector3,dir:number,h:number,lean:number,width:number,colour:T.Color,stem=false)=>{
    const n=stem?5:9;
    blades.push({first:v.length/3,tip:v.length/3+2*n,root:a,dir,stem});
    let end=a;
    for(let k=0;k<=n;k++){
      const t=k/n;
      const r=lean*(.21*t+.79*t*t);
      const y=h*t-(stem?0:h*.20*t*t*t*t);
      const p=V(a.x+sin(dir)*r,a.y+y,a.z+cos(dir)*r);
      const w=width*(stem?(1-.54*t):(.28+.72*sin(.785+t*2.342))*(1-t*t*t));
      const nx=w*cos(dir+.65*t),nz=w*sin(dir+.65*t),base=v.length/3;
      v.push(p.x-nx,p.y,p.z+nz,p.x+nx,p.y,p.z-nz);
      const gradient=(stem?.45:.40)+.96*Math.pow(t,.79);
      const tone=colour.clone().multiplyScalar(gradient)
        .lerp(C(0xffd089),.17*Math.pow(t,5));
      col.push(...tone.toArray(),...tone.multiplyScalar(.73).toArray());
      if(k) f.push(base-2,base-1,base,base,base-1,base+1);end=p;
    }
    return end;
  };
  for(const [x,z,height,r,count] of beds){
    const scrim=x>5&&x<7.25&&z>0;
    for(let i=0;i<count;i++){
      const a=V(x+rnd(-r,r),-.04,z+rnd(-r,r)*.61),h=height*rnd(.63,1.12);
      const dir=rnd(0,PI*2);
      const green=C(0x444e34).lerp(C(0xba9953),rnd(.055,.94));
      for(let j=0;j<4;j++){
        blade(a,dir+j*1.80,h*rnd(.48,1.17),rnd(.10,.36)*h,(scrim?.028:.023)*Math.sqrt(h),green);
      }
      if(i%3===0){
        const end=blade(a,dir,h,rnd(.034,.242)*h,.009,green,true);
        const axis=end.clone().sub(a).normalize(),right=V(axis.y,-axis.x,0).normalize(),other=axis.clone().cross(right);
        const head=C(0x834927).lerp(C(0xdab581),rnd()),span=rnd(.093,.18)*Math.sqrt(h);
        for(let k=0;k<=5;k++){
          const center=end.clone().addScaledVector(axis,(k/5-.16)*span);
          for(let j=0;j<7;j++){
            const angle=2*PI*j/7,w=.016*(k===0||k===5?.044:1);
            const p=center.clone().addScaledVector(right,w*sin(angle)).addScaledVector(other,w*cos(angle));
            const n=v.length/3,m=n-j+(j+1)%7;
            v.push(...p.toArray());col.push(...head.clone().multiplyScalar(.57+.11*k).toArray());
            if(k)f.push(n-7,n,m,n-7,m,m-7);
          }
        }
      }
    }
  }
  const rushes=emit(geometry(v,col,f),'Reeds & seedheads',new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
  rushes.receiveShadow=false;
  return {blockers,map,wind:reedWind(rushes.geometry,blades)};
}
