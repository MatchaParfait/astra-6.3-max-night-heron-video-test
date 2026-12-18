// The layout and height query are both generated from this geometry. Y is up.
import * as T from 'three';
import {random,C} from '../loft';
import {bakeRiverBed} from '../blockout/shallows';
import {stoneSurface} from '../blockout/rock-surface';

const {sin,cos,PI}=Math, {lerp,smoothstep}=T.MathUtils;
type Rock=[x:number,z:number,top:number,rx:number,rz:number];
export const footing:Rock[]=[
  [-8.20,1.25,.20,1.05,.87],[-5.55,2.55,.079987679365477,.98,.85],
  [-.92,1.65,.20,.95,.82],[4.91,1.46,.20,1.21,.97],[4.45,-2.35,.20,1.29,.98],
  [1.27,.77,.20,1.05,.86],
];

// Curved stone paths leave separate channels for the twig and for the camera.
// Neighbouring flats overlap; the top few mm are level at foot contact.
const path:Rock[]=[
  [-7.02,1.65,.183,1,.84],[-6.04,1.36,.134,.91,.79],[-5.03,1.46,.114,.91,.78],
  [-4.11,1.61,.132,.95,.79],[-3.12,1.55,.149,.98,.75],[-2.14,1.69,.175,1.02,.81],
  [-1.26,.75,.147,1,.86],[.01,1.33,.157,.99,.78],[.87,1.45,.135,.78,.61],
  [1.96,1.19,.161,.9,.73],[2.77,1.18,.151,.98,.73],[3.61,1.24,.18,1.10,.78],
  [5.96,1.09,.162,1.03,.79],[6.76,1.06,.143,1.08,.87],[7.56,.94,.137,1,.81],
  [8.27,-.42,.116,.84,1.03],[7.53,-1.49,.127,1.01,1.16],[6.86,-2.02,.144,1.04,.92],
  [5.87,-2.32,.17,1.17,.97],[3.31,-2.33,.163,.98,.84],[2.43,-2.55,.147,.86,.71],
  [1.66,-2.32,.134,.81,.74],[.88,-2.42,.103,.79,.69],[.14,-2.49,.093,.78,.62],
  [-.64,-2.45,.118,.82,.75],[-1.57,-2.53,.161,.91,.74],[-2.46,-2.62,.18,.89,.82],
];
const outcroppings:Rock[]=[
  [-12.23,3.89,.34,.92,.52],[-11.44,3.26,.31,1.09,.75],[-10.63,2.73,.15,.68,.59],
  [-10.11,1.72,.57,1.02,.67],[-9.42,1.1,.38,.67,.86],[-9.53,1.98,.245,.43,.35],
  [-9.17,2.46,.092,.54,.32],[-7.84,.21,.31,.85,.55],[-7.08,.32,.16,.54,.42],
  [-6.10,-.94,.26,1.15,.63],[-4.72,-1.49,.36,.82,.53],[-3.95,-.96,.23,.97,.62],
  [-2.8,-.93,.26,.57,.42],[-2.29,.31,.29,.53,.33],[-.48,-1.05,.19,.87,.58],
  [1.44,-1.47,.168,.69,.38],[1.98,-1.39,.187,.78,.42],[3.17,-1.16,.28,.57,.53],
  [3.59,-.99,.36,.68,.48],[4.04,-1.36,.183,.49,.42],[5.56,-1.09,.26,.92,.48],
  [6.1,-1.23,.169,.85,.57],[7.2,-.76,.23,.98,.49],[8.45,.45,.097,.57,.43],
  [8.52,-1.27,.112,.61,.57],[-3.38,-2.24,.13,.83,.52],[-3.72,-2.85,.15,.51,.41],
  [-4.45,-2.97,.28,.72,.55],[-5.27,-2.72,.51,.91,.71],[-6.34,-2.13,.23,.86,.78],
  [-6.91,-3.10,.33,.52,.43],[-6.83,-4.72,.14,.55,.41],[-7.57,-6.23,.27,.71,.68],
  [-6.9,-6.79,.26,.57,.41],[-6.5,-7.21,.12,.39,.26],[-7.71,-8.28,.223,.72,.54],
  [-3.52,-8.85,.21,.73,.56],[-3.96,-9.95,.12,.68,.73],[-2.69,-8.64,.12,.54,.39],
];

// Sample the maximum walkable triangle in a local bin rather than a bounding
// ellipse. Hitting a notch, a sloping edge or bare water must give a real answer.
function survey(surfaces:T.Mesh[]){
  interface Triangle {x:number;y:number;z:number;ux:number;uz:number;uy:number;vx:number;vz:number;vy:number;det:number}
  const bins=new Map<number,Triangle[]>(), key=(i:number,j:number)=>i+4096*j;
  for(const mesh of surfaces){
    const p=mesh.geometry.getAttribute('position'),f=mesh.geometry.index!;
    for(let off=0;off<f.count;off+=3){
      const a=f.getX(off),b=f.getX(off+1),c=f.getX(off+2);
      const x=p.getX(a),y=p.getY(a),z=p.getZ(a),
            ux=p.getX(b)-x,uy=p.getY(b)-y,uz=p.getZ(b)-z,
            vx=p.getX(c)-x,vy=p.getY(c)-y,vz=p.getZ(c)-z;
      const det=ux*vz-uz*vx;
      if(Math.abs(det)<1e-10||Math.max(y,y+uy,y+vy)<-.04)continue;
      const tri={x,y,z,ux,uz,uy,vx,vz,vy,det};
      const i0=Math.floor(3*(x+Math.min(0,ux,vx))),i1=Math.floor(3*(x+Math.max(0,ux,vx)));
      const j0=Math.floor(3*(z+Math.min(0,uz,vz))),j1=Math.floor(3*(z+Math.max(0,uz,vz)));
      for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
        const k=key(i,j);
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k)!.push(tri);
      }
    }
  }
  return (x:number,z:number)=>{
    const list=bins.get(key(Math.floor(3*x),Math.floor(3*z)));
    let top=-Infinity;
    if(list)for(const a of list){
      const dx=x-a.x,dz=z-a.z,s=(dx*a.vz-dz*a.vx)/a.det,t=(dz*a.ux-dx*a.uz)/a.det;
      if(s>=-1e-7&&t>=-1e-7&&s+t<=1+1e-7)top=Math.max(top,a.y+s*a.uy+t*a.vy);
    }
    return top;
  };
}

const bankOutline=[
  [-21,6.5,-12.1],[-16,5.2,-10.8],[-12,4.02,-9.9],[-11,3.38,-8.7],[-10,1.87,-7.9],
  [-8.77,1.08,-7.54],[-7.93,.95,-7.87],[-7.33,.75,-7.06],[-6.63,.72,-4.11],[-5.85,.54,-2.93],
  [-4.43,.83,-2.44],[-3.51,1.08,-2.07],[-2.18,.93,-1.82],[-1.43,.81,-1.35],[-.05,.92,-1.23],
  [1.51,.82,-1.33],[2.53,.73,-1.65],[3.7,.64,-1.72],[5.31,.48,-1.52],[6.19,.26,-1.40],
  [7.2,.08,-1.02],[8,-.18,-.75],[8.29,-.38,-.49],
];
// A second tongue on the opposite side leaves a real inlet in the final frame.
const inletOutline=[
  [-4.7,-11.5,-11.69],[-4.55,-10.79,-12.08],[-4.21,-9.9,-13.64],
  [-3.59,-8.97,-14.8],[-2.14,-8.23,-14.2],[-.74,-8.94,-13.7],[.62,-10.1,-13.9],
  [1.55,-11.21,-13.14],[4.5,-11.52,-14.3],[8.22,-11.99,-14.92],[10.59,-12.06,-12.89],[11,-12.35,-12.51],
];
function shores(outline:number[][],x:number){
  let i=0;
  while(i<outline.length-2&&x>outline[i+1][0])i++;
  const a=outline[i],b=outline[i+1],u=smoothstep(x,a[0],b[0]);
  return [lerp(a[1],b[1],u)+.057*sin(x*7)+.022*sin(x*21),
          lerp(a[2],b[2],u)+.081*sin(x*3.7)+.027*cos(x*12)];
}

function soilMaterial(){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vSilt;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vSilt=position;');
    shader.fragmentShader=`
      varying vec3 vSilt;
      float siltHash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float grit(vec2 p){
        vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
        return mix(mix(siltHash(i),siltHash(i+vec2(1,0)),s.x),
          mix(siltHash(i+vec2(0,1)),siltHash(i+vec2(1)),s.x),s.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 soil=vSilt.xz+vSilt.y*vec2(.12,.56);
      float mound=grit(soil*2.3),moss=grit(soil*7.5+2.3*mound);
      float dust=grit(soil*27.8+1.3*moss);
      float sand=mix(grit(soil*93.2),.5,smoothstep(.006,.017,max(fwidth(soil.x),fwidth(soil.y))));
      float wet=1.-smoothstep(.015,.14,vSilt.y+moss*.033);
      diffuseColor.rgb*=.35+.32*mound+.33*moss+.54*dust+.43*sand;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.74,.77,.95),wet);
      diffuseColor.rgb+=vec3(.049,.027,.016)*smoothstep(.62,.83,dust*.41+sand*.59);
    `);
  };
  return m;
}

export function buildFeatureBank(scene:T.Scene,group:T.Group){
  const randomValue=random(21977),rnd=(a=0,b=1)=>lerp(a,b,randomValue());
  const solids:T.Mesh[]=[];
  const verts:number[]=[],col:number[]=[],idx:number[]=[],frames:number[]=[];
  function emit(name:string,material:T.Material){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);
    if(frames.length)geo.setAttribute('strataFrame',new T.Float32BufferAttribute(frames,4));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,material);mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;solids.push(mesh);group.add(mesh);
    verts.length=col.length=idx.length=frames.length=0;
  }
  for(const outline of [bankOutline,inletOutline]){
    const a=outline[0][0],b=outline[outline.length-1][0],nx=Math.ceil((b-a)/.093);
    const cross=[0,.013,.031,.059,.093,.151,.216,.30,.39,.5,.62,.71,.8,.87,.921,.955,.978,.989,1];
    for(let i=0;i<=nx;i++){
      const x=lerp(a,b,i/nx),[front,rear]=shores(outline,x);
      for(let j=0;j<cross.length;j++){
        const u=cross[j],z=lerp(front,rear,u),edge=Math.min(z-rear,front-z,b-x,x-a);
        const forest=outline===bankOutline?1-smoothstep(x,-12,-6.9):.35;
        const humus=.062+.009*sin(1.91*x+z)+.008*sin(5*z+x)+rnd(-.004,.004);
        const hill=forest*(.39+.17*cos(x*.89+z*1.07)+.035*sin(4*x+z*1.7));
        const y=Math.min(.077,humus)*smoothstep(edge,-.02,.51)+hill*smoothstep(edge,.18,2.23)
              +rnd(-.012,.012)-.09*(1-smoothstep(edge,0,.11));
        const k=verts.length/3;verts.push(x,y,z);
        const tint=C(0x384041).lerp(C(0x5d603c),smoothstep(edge,.07,.57)).multiplyScalar(rnd(.53,1.08));
        col.push(...tint.toArray());
        if(i&&j){const p=k-cross.length;idx.push(p-1,k-1,k,p-1,k,p);}
      }
    }
  }
  emit('Spit',soilMaterial());
  const palette=[0x59605e,0x6b6b62,0x675f51,0x495459,0x555758,0x616960,0x595d55];
  function stone([x,z,top,rx,rz]:Rock,flat:boolean,grit=false){
    const k=verts.length/3,seed=rnd(0,2*PI),base=C(palette[Math.floor(rnd(0,palette.length))]);
    const ring=grit?[[.49,.93],[1,.42],[.9,0]]:[[flat?.71:.34,1],[.84,.977],[.92,.84],[1,.59],[.985,.21],[.97,0]];
    const n=grit?8:23;
    const vertex=(xx:number,yy:number,zz:number,shade:number)=>{
      verts.push(xx,yy,zz);col.push(base.r*shade,base.g*shade,base.b*shade);
      frames.push(x,z,.89*seed,seed/(2*PI));
    };
    vertex(x,top,z,.99);
    for(let i=0;i<ring.length;i++){
      const [r,h]=ring[i];
      for(let j=0;j<n;j++){
        const a=2*PI*j/n,dist=r*(1+.067*sin(5*a+seed)+.052*cos(3*a-seed)+.031*sin(8*a-seed));
        const xx=x+rx*(dist*cos(a)+.08*sin(seed)*(1-h));
        const zz=z+rz*(dist*sin(a)+.081*cos(seed)*(1-h)+.091*dist*cos(a));
        const depth=1-h+(1-h)*(.081*cos(3*a)+.16*sin(a*4+seed));
        const yy=top-(top+.081)*depth-(flat?0:.048*(1+cos(a*3+seed))*top);
        vertex(xx,yy,zz,(.55+.5*h)*rnd(.84,1.11)*(.81+.21*smoothstep(yy,0,.105)));
        const l=k+1+i*n+j,rgt=k+1+i*n+(j+1)%n;
        if(!i)idx.push(k,rgt,l);else idx.push(l-n,rgt-n,l,l,rgt-n,rgt);
      }
    }
  }
  for(const s of [...footing,...path])stone(s,true);
  for(const s of outcroppings)stone(s,false);
  for(const r of [
    [-2.64,1.99,.131,.71,.42],[.24,.86,.156,.77,.49],
    [7.27,1.38,.123,.9,.39],[8.13,.94,.121,.69,.55],[8.56,.46,.117,.555,.73],
    [8.63,-.29,.111,.481,.89],[3.9,1.84,.182,.71,.51],
  ] as Rock[])stone(r,true);
  for(const outline of [bankOutline,inletOutline]){
    for(let i=0;i<(outline===bankOutline?480:110);i++){
      const x=rnd(outline[0][0],outline[outline.length-1][0]),side=i%2,
            z=shores(outline,x)[side]+(side?-1:1)*rnd(-.2,.53);
      if(footing.some(([a,b,,rx,rz])=>Math.hypot((x-a)/rx,(z-b)/rz)<1.13))continue;
      const r=rnd(.031,.155);stone([x,z,r*rnd(.24,.81),r*rnd(.76,1.63),r*rnd(.69,1.2)],false,true);
    }
  }
  // Passing bays on the water side of the adults. The central channels are
  // left open so the floating prop can drift between the routes.
  for(const r of [
    [-3.23,3.36,.117,.602,.406],[-2.26,3.45,.138,.81,.41],[-1.25,3.39,.159,.74,.394],
    [-.18,3.29,.143,.81,.395],[.85,3.10,.133,.73,.38],[1.21,2.91,.127,.50,.34],
    [1.47,2.02,.124,.39,.345],[1.66,1.61,.14,.53,.45],
    [3.25,2.97,.11,.42,.34],[3.72,3.45,.126,.63,.44],[4.68,3.45,.136,.77,.435],
    [5.85,3.23,.141,.83,.43],[6.32,2.93,.125,.61,.45],[6.79,2.65,.13,.53,.40],
    [7.18,2.49,.118,.44,.31],[7.70,1.43,.124,.48,.401],
    [6.34,-2.81,.115,.51,.39],[5.85,-4.021,.121,.64,.407],
    [4.82,-4.25,.139,.82,.43],[4.49,-4.19,.14,.59,.4],[3.74,-4.12,.155,.67,.41],
    [2.91,-4.06,.146,.68,.428],[2.33,-3.95,.131,.54,.47],
    [2.1,-3.37,.144,.48,.48],[1.64,-2.83,.134,.56,.47],
  ] as Rock[])stone(r,true);
  // The narrow channel crosses a walkable shelf five times. Stone below
  // the film of water supports the foot without grounding the drifting twig.
  for(const r of [
    [-7.39,2.11,.181,.57,.439],
    [-4.16,2.18,.087,.47,.48],[-3.43,3.29,.094,.326,.32],
    [-.56,3.37,.121,.51,.401],[.42,3.21,.115,.525,.458],
    [3.15,1.97,.091,.427,.32],[3.56,3.19,.111,.43,.42],
    [5.34,3.36,.112,.47,.423],[5.4,-4.10,.127,.58,.419],
    [-4.14,2.35,-.005,.67,.87],[-3.86,2.95,-.005,.71,.77],
    [1.36,2.46,-.005,.61,.71],[3.14,2.31,-.005,.63,1.05],
    [7.31,2.08,-.005,.93,.642],[7.8,1.65,-.005,.78,.658],
    [6.17,-3.39,-.005,.74,.852],[-2.76,3.43,.122,.342,.381],
  ] as Rock[])stone(r,true);
  emit('Exposed shale · terraces & gravel',stoneSurface);
  bakeRiverBed(scene,solids,{width:720,height:496,x:-16,z:-14,spanX:29,spanZ:20});
  const footingY=survey(solids);
  return {solids,footingY,groundY:(x:number,z:number)=>Math.max(0,footingY(x,z))};
}
