import * as T from 'three';
import {V,C,random,section,surface,stitch} from '../loft';
import {adultVanes,adultWingFinish,type VaneSample,type Tier} from '../adult-feathers';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {ShelduckPose} from './shelduck-swim';

const {PI,sin,cos,sqrt,exp,abs,max,min}=Math;
const {lerp,smoothstep:ease}=T.MathUtils;
type Parent=T.Object3D;
const sphere=new T.SphereGeometry(1,32,22);
const hard=(color:number,roughness=.64)=>new T.MeshStandardMaterial({color,roughness});
function mesh(parent:Parent,name:string,g:T.BufferGeometry,m:T.Material){
  const item=new T.Mesh(g,m);item.name=name;
  item.castShadow=true;item.receiveShadow=true;parent.add(item);return item;
}
function bead(parent:Parent,name:string,m:T.Material,x:number,y:number,z:number,a:number,b:number,c:number){
  const item=mesh(parent,name,sphere,m);item.position.set(x,y,z);item.scale.set(a,b,c);return item;
}

// Profile of the folded, floating male. Upper (rump→nape) and lower
// (keel→throat) rails share one skin across the thin black neck ring.
// z is forward, y=0 is mean water. Corresponding points on the rails can
// have different longitudinal coordinates as the neck turns upward.
const ribs=[
  [-.994,.134,-.994,.131,.004],[-.961,.201,-.968,.094,.112],
  [-.870,.277,-.874,.028,.202],[-.784,.329,-.717,-.062,.256],
  [-.651,.364,-.541,-.155,.314],[-.490,.393,-.322,-.238,.372],
  [-.275,.419,-.074,-.281,.419],[-.023,.436,.146,-.276,.456],
  [.174,.437,.389,-.245,.454],[.325,.420,.668,-.183,.425],
  [.428,.397,.867,-.076,.382],[.485,.376,.962,.044,.332],
  [.518,.357,.963,.167,.262],[.541,.347,.928,.248,.202],
  [.551,.362,.887,.297,.164],[.560,.398,.861,.342,.148],
  [.563,.443,.864,.395,.147],[.569,.493,.922,.446,.161],
  [.576,.548,.977,.492,.174],[.595,.610,1.001,.547,.181],
  [.621,.666,1.011,.616,.178],[.662,.722,.998,.687,.164],
  [.707,.761,.974,.749,.135],[.769,.791,.941,.786,.087],
  [.816,.803,.901,.802,.042],[.858,.806,.859,.806,.0003],
] as const;
const crown=V(0,.624,.813),rows=ribs.length-1,nu=rows*7,nv=108;
function shellPoint(k:number,v:number){
  const [z,y,b,j,w]=section(ribs,k/rows),a=v*PI*2,u=.5-.5*cos(a);
  return V(-w*sin(a),lerp(j,y,u),lerp(b,z,u));
}
function texture(p:Uint8Array,w:number,h:number,colour=false){
  const t=new T.DataTexture(p,w,h);
  if(colour)t.colorSpace=T.SRGBColorSpace;
  t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;
  return t;
}

// Fine filament bundles are painted in material coordinates, never in
// screen space. Disjoint relief, pigment and roughness stay mip-filtered and
// share a direction field. Smudged base of the neck ring is pigment only.
function coat(){
  const w=2048,h=1536,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!,rng=random(192387);
  ctx.fillStyle='#808080';ctx.fillRect(0,0,w,h);ctx.lineCap='round';
  for(const fine of [false,true])for(let i=0;i<(fine?29100:4600);i++){
    const x=(.01+rng()*1.025)*w,y=rng()*h,theta=y*2*PI/h;
    const head=ease(x/w,.54,.75),rear=1-ease(x/w,.21,.54);
    const length=(.6+.68*rng())*(fine?43:85)*(1-.47*head+.31*rear);
    const a=(-.27-.046*cos(x*.009))*sin(theta)+.17*(rng()-.5);
    const span=(fine?4:9)*(.62+.69*rng())*(1-.5*head);
    const bow=(rng()-.5)*span,light=rng();
    const tufts=Array.from({length:fine?4:11},(_,j)=>{
      const q=2*(j+rng())/(fine?4:11)-1;
      return {q,ink:rng()<.54?31:237,alpha:(.16+.42*rng())*(.58+.42*light),
        end:1-.33*q*q+rng()*.097,r:.65+1.01*rng()};
    });
    const extent=length*abs(a)+span*2;
    for(const offset of [0,...(y<extent?[h]:y+extent>h?[-h]:[])]){
      ctx.save();ctx.translate(x,y+offset);ctx.transform(-1,a,0,1,0,0);
      if(!fine){
        ctx.strokeStyle='rgba(9,9,9,.19)';ctx.lineWidth=span*.55;
        ctx.beginPath();ctx.moveTo(.55*length,.65*span);
        ctx.quadraticCurveTo(.97*length,.97*span+bow,length,span*.15);ctx.stroke();
        ctx.strokeStyle=light>.45?'rgba(221,221,221,.21)':'rgba(53,53,53,.16)';
        ctx.lineWidth=span*.99;ctx.beginPath();ctx.moveTo(0,0);
        ctx.quadraticCurveTo(.64*length,bow,.95*length,.1*span);ctx.stroke();
      }
      for(const f of tufts){
        ctx.strokeStyle='rgba('+f.ink+','+f.ink+','+f.ink+','+f.alpha+')';ctx.lineWidth=f.r;
        ctx.beginPath();ctx.moveTo(length*.15*abs(f.q),.08*f.q*span);
        ctx.quadraticCurveTo(.66*length,bow+f.q*span,f.end*length,f.q*span*.47);ctx.stroke();
      }
      ctx.restore();
    }
  }
  const feather=ctx.getImageData(0,0,w,h).data;
  const pigment=new Uint8Array(w*h*4),relief=new Uint8Array(pigment.length);
  const byte=(n:number)=>max(0,min(255,Math.round(n)));
  for(let y=0;y<h;y++){
    const a=2*PI*(y+.5)/h,f=-cos(a),saddle=ease(f,-.17,.86);
    const border=13.72+.34*cos(a)+.081*sin(9*a)+.051*cos(44*a)+.053*sin(183*a);
    for(let x=0;x<w;x++){
      const i=4*(x+y*w),k=rows*(x+.5)/w;
      const tuft=(feather[i]-128)/78,lilt=.045*sin(3.7*k+4.7*f)+.031*cos(1.54*k-3*f);
      const wet=1-ease(f,-.9,-.14),rump=1-ease(k,2.92+.18*f,3.65+.23*f);
      const collar=k-border+.108*tuft+.022*sin(y*.83);
      const dark=(1-ease(abs(collar),.27,.48))*(1-ease(f,.44,.97));
      const neck=ease(collar,-.06,.32),cream=ease(k+.30*f+.246*tuft,15.14,20.26);
      const crownShade=ease(k,22.04,24.64);
      const throat=exp(-((k-16.05)**2)/4.4)*ease(f,-.59,.49);
      const face=ease(k,17.6,19.97)*(1-ease(k,21.7,22.48))*(1-ease(f,-.91,-.316));
      const brown=ease(k,8.8,13.6)*(1-.42*saddle);
      const darkTip=1-(1-rump)*(1-dark);
      const grain=1+.149*tuft+.082*(rng()-.5)+lilt*(1-.58*neck);
      const red=lerp(193+23*saddle-21*wet-27*brown,195+54*cream-12*crownShade-32*throat+4*face,neck);
      const green=lerp(101+22*saddle-19*wet-17*brown,120+102*cream-18*crownShade-28*throat+5*face,neck);
      const blue=lerp(42+12*saddle-9*wet-8*brown,59+109*cream-22*crownShade-21*throat+7*face,neck);
      pigment[i]=byte(grain*lerp(red,28-6*dark,darkTip));
      pigment[i+1]=byte(grain*lerp(green,29-10*dark,darkTip));
      pigment[i+2]=byte(grain*lerp(blue,34-13*dark,darkTip));
      pigment[i+3]=255;
      relief[i]=byte(128+tuft*38+3*(rng()-.5));
      relief[i+1]=byte(237-21*darkTip-10*wet-8*tuft);
      relief[i+2]=0;relief[i+3]=byte(55+29*darkTip+9*tuft);
    }
  }
  const optical=texture(relief,w,h);
  return new T.MeshPhysicalMaterial({map:texture(pigment,w,h,true),roughness:1,roughnessMap:optical,
    specularIntensityMap:optical,bumpMap:optical,bumpScale:.008,clearcoat:0,metalness:0});
}
function mantle(parent:Parent,skull:T.Group){
  const g=surface(nu,nv,(u,v)=>[shellPoint(u*rows,v),C(0xffffff)],true);
  const p=g.getAttribute('position') as T.BufferAttribute,base=p.clone();
  p.setUsage(T.DynamicDrawUsage);
  const hull=mesh(parent,'Tadorna · continuous keel, gorget & crown',g,coat());
  hull.frustumCulled=false;
  const v=V(0,0,0),origin=V(0,0,0);
  function bend(){
    for(let i=11*7;i<=nu;i++){
      const w=ease(i/7,11.42,17.86);
      for(let j=0;j<=nv;j++){
        const k=i*(nv+1)+j;
        origin.fromBufferAttribute(base,k);
        v.copy(origin).sub(crown).applyQuaternion(skull.quaternion).add(skull.position);
        origin.lerp(v,w);p.setXYZ(k,origin.x,origin.y,origin.z);
      }
    }
    p.needsUpdate=true;g.computeVertexNormals();stitch(g,nu,nv);
  }
  return {hull,bend};
}

// Separate pigment from relief on the shared project vane charts. Interrupted
// barbs are sampled along a warped rachis, not a periodic herringbone. Across
// each of the 12 tiles all derivatives end at the atlas bleed margin.
function duckVanes(){
  const original=adultWingFinish().albedo.image,src=original.data as Uint8Array;
  const w=original.width,h=original.height;
  const grey=new Uint8Array(w*h*4),normal=new Uint8Array(grey.length);
  const relief=new Float32Array(w*h),rand=random(415271);
  const grid=Float32Array.from({length:8192},()=>rand()*2-1);
  function noise(x:number){
    const a=Math.floor(x),u=x-a;
    return lerp(grid[a&8191],grid[(a+1)&8191],u*u*(3-2*u));
  }
  function field(x:number,y:number){
    const a=Math.floor(y),u=y-a;
    return lerp(noise(x+a*283),noise(x+(a+1)*283),u*u*(3-2*u));
  }
  const byte=(n:number)=>min(255,max(0,Math.round(n)));
  for(let y=0;y<h;y++){
    const q=sin(PI*(T.MathUtils.clamp((y%192-3)/185,0,1)-.5)),r=abs(q);
    for(let x=0;x<w;x++){
      const j=y*w+x,i=j*4,k=Math.floor(x/352)+4*Math.floor(y/192);
      const u=T.MathUtils.clamp((x%352-3)/345,0,1);
      const id=k*194+(q>0?0:72),shaft=q+.043*sin(PI*u)*sin(2.47*k+3*u);
      const fan=.064+.035*sin(k*3.2+u*2.31)+.010*sin(k+8*u);
      const f=u-fan*r-.113*r*r+.019*sin(9*u+2*q+k)+.018*field(5*u+id,4*q);
      const waves=field(9*u+id,r*14+.76*sin(4*u+k));
      const tuft=field(47*f+id,11.7*r+waves);
      const wire=field(186*f+id+.77*tuft+.56*waves,6.73*r);
      const barb=field(248*f+id+.48*wire,9.21*r);
      const ridge=exp(-((shaft/(.081-.051*u))**2));
      const torn=ease(r,.25,.86)*ease(-wire,.38,.96)*ease(tuft,-.14,.71);
      const end=ease(r,.72,.992),nib=ease(u,.81,.997);
      const ink=(.74*wire+.81*barb+.26*waves+.21*tuft)*(1-.31*end);
      const g=207+22*ink+4*ridge-15*torn-8*end-8*nib+.16*(src[i]-206);
      grey[i]=byte(1.015*g);grey[i+1]=byte(g);grey[i+2]=byte(.982*g);grey[i+3]=255;
      relief[j]=.30*ink+.15*ridge-.24*torn-.077*end;
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=y*w+x,i=j*4;
    normal[i]=128;normal[i+1]=128;normal[i+2]=normal[i+3]=255;
    const b=min(x%352,351-x%352,y%192,191-y%192);
    if(!b)continue;
    const k=.34*ease(b,0,4);
    const a=k*(relief[j-1]-relief[j+1]),d=k*(relief[j-w]-relief[j+w]);
    const s=127/sqrt(1+a*a+d*d);
    normal[i]=byte(128+s*a);normal[i+1]=byte(128+s*d);normal[i+2]=byte(128+s);
  }
  return {map:texture(grey,w,h,true),normalMap:texture(normal,w,h)};
}

// Folded-wing architecture is independent of the heron rig. The project’s
// feather-vane UV atlas supplies fine shaft/barb structure only. Profiles,
// overlap, pigment, curved tips, and quill order belong to this duck.
function foldedWing(parent:Parent){
  const parts:T.BufferGeometry[]=[],samples:VaneSample[]=[],rng=random(31871);
  function layer(g:T.BufferGeometry,tier:Tier){
    parts.push(g);samples.push({tier,id:parts.length,vertices:g.getAttribute('position').count});
  }
  function pad(u:number,q:number){
    const arch=sin(PI*u),round=1-sqrt(max(0,1-q*q));
    return {width:q*(.31+.52*sqrt(max(0,arch))+.14*u),
      t:u-.082*round*ease(u,.76,1),ridge:1-q*q,lip:ease(abs(q),.63,1)};
  }
  // A convex pygostyle and overlapping rump coverts below the retrices
  // prevent the tail from reading as a separate paper paddle in side view.
  const tail=[
    [-.753,.141,.014,.014],[-.817,.127,.129,.067],[-.963,.133,.168,.059],
    [-1.070,.141,.146,.045],[-1.166,.167,.102,.029],[-1.198,.177,.051,.017],
    [-1.211,.18,.0004,.0004],
  ];
  layer(surface(42,42,(u,v)=>{
    const [z,y,w,h]=section(tail,u),a=2*PI*v;
    return [V(w*sin(a),y+h*cos(a),z),C(0x222329).multiplyScalar(.95+.074*cos(a*13))];
  },true),'primary');
  // The dark rectrices are tucked below the crossed primary tips.
  for(let i=0;i<14;i++){
    const s=(i-6.5)/6.5,tip=-1.225+.127*s*s+.009*rng();
    layer(surface(38,18,(u,v)=>{
      const q=sin(PI*(v-.5)),{width,t,ridge,lip}=pad(u,q);
      const z=lerp(-.588,tip,t),x=s*(.056+.103*t)-.043*width;
      const y=.155+.013*sin(t*PI)+.051*t+.004*ridge-1.02*x*x+.002*sin(i*1.8);
      const c=C(0x22232c).lerp(C(0x393435),t*.37).multiplyScalar(1+.14*ridge-.18*lip);
      return [V(x,y,z),c];
    }),'primary');
  }
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const s=i/7,tip=-1.127+.19*s+.009*rng();
      layer(surface(43,19,(u,v)=>{
        const q=sin(PI*(v-.5)),{width,t,ridge,lip}=pad(u,q);
        const z=lerp(-.171+.041*s,tip,t);
        const x=side*lerp(.054+.218*s,-.044+.21*s,t)-.054*width;
        const y=.197+.165*ease(t,.31,.97)-.108*s+.033*q*side+.006*ridge
          -.004*lip+.005*side-.026*t*t-.012*ease(t,.87,1);
        const c=C(0x252734).lerp(C(0x353948),.27*sin(PI*u)+.31*s);
        return [V(x,y,z),c.multiplyScalar(.94+.18*ridge-.24*lip-.08*t)];
      }),'primary');
    }
    function vane(k0:number,k1:number,a0:number,a1:number,width:number,loft:number,tier:Tier,
      base:number,tip:number,arc=0){
      const shade=.978+.047*rng(),tint=.88+.12*rng(),tilt=(rng()-.5)*.073;
      layer(surface(tier==='covert'?28:39,18,(u,v)=>{
        const q=-side*sin(PI*(v-.5)),{width:w,t,ridge,lip}=pad(u,q);
        const a=lerp(a0,a1,t)+width*w+arc*sin(PI*t)+tilt*t;
        const k=lerp(k0,k1,t)+.30*w;
        const p=shellPoint(k,.5+side*a/(2*PI));
        const s=ease(t,0,.36);
        const h=loft*ease(a,-.02,.22)*s*(.92+.08*ridge)+.003*sin(PI*t)-.013*(1-s)-.0026*lip;
        p.x+=side*h*sin(a);p.y+=h*cos(a);p.z-=.25*h;
        const c=C(base).lerp(C(tip),tint*ease(t,.28,.98));
        c.multiplyScalar(shade*(.989-.038*lip+.023*ridge-.011*ease(t,.89,1)));
        return [p,c];
      }),tier);
    }
    // A restrained dark-green glint and a sliver of the white coverts
    // remain between warm scapulars and the low flank. No flight panel.
    for(let i=0;i<5;i++){
      vane(6.91-i*.14,1.63+.33*i,.89+.17*i,1.01+.15*i,.222,.016-i*.0011,
        'secondary',0x2d2c31,i<3?0x1f4c42:0x37373a,-.085);
    }
    for(let i=0;i<4;i++){
      vane(4.65+.15*i,2.97+.15*i,.96+.17*i,1.14+.137*i,.148,.020+i*.00086,
        'covert',0xa68f6d,0xefe1bf,-.04);
    }
    // Low rust flanks curl upward over most of the black lower fold.
    for(let j=0;j<2;j++)for(let i=0;i<9;i++){
      const a=1.93-.266*j+.044*rng(),k=3.34+.629*i+.186*rng()+j*.19;
      vane(k+3.24-.099*i,k,a-.08,a-.28+.076*sin(1.6*i),.371,.023+.004*j,
        'secondary',0xb66936,0xc4753d,.026);
    }
    // Honey shoulder fan, longer buff tertials, softer leading edge.
    for(let i=0;i<5;i++){
      const a=.207+.199*i;
      vane(7.53-.18*i,1.82+.285*i,a+.15,a+.16,.285,.021+.0028*i,'scapular',
        0xd17b3e,i<4?0xefba70:0xd8944e,.031);
    }
    for(let j=0;j<3;j++)for(let i=0;i<8;i++){
      const k=3.54+i*.593+j*.19+.283*rng();
      const a=.954-.356*j+.077*sin(4.194*i+j*5);
      vane(k+3.49-.041*i,k,a-.145,a+.21+.158*rng(),.334+.057*rng(),
        .029+.0016*j+.0011*i,'scapular',0xc17237,j>0?0xd48a48:0xcb7b3e,.136);
    }
    for(let i=0;i<10;i++){
      const a=.361+i*.139,k=7.71+.38*sin(i*1.25)+.25*rng();
      vane(10.12+.21*rng(),k,a-.119,a+.119,.251,.036-.0008*i,'covert',
        0xb96632,0xd18542,.067);
    }
  }
  const atlas=duckVanes();
  const g=adultVanes(mergeGeometries(parts),samples);
  const m=new T.MeshPhysicalMaterial({vertexColors:true,map:atlas.map,normalMap:atlas.normalMap,
    roughness:.91,metalness:0,clearcoat:0,specularIntensity:.192,side:T.DoubleSide});
  m.normalScale.setScalar(.90);
  // The continuous body casts the broad shadow. Thin overlapping barbs can
  // receive it but should not project jagged double-sided acne onto the hull.
  mesh(parent,'Tadorna · layered scapulars, folded flight feathers & tail',g,m).castShadow=false;
  return parts.length-1; // The first chart patch is the solid tail core, not a vane.
}

// A broad black lamellate bill with a shallow saddle, a rounded nail, an
// occlusion line between both jaws and inset nostrils on the raised culmen.
const bill=[
  [.876,.049,.045,.026,.537],[.918,.097,.075,.040,.535],
  [.961,.108,.122,.045,.533],[.997,.095,.115,.041,.528],
  [1.030,.077,.085,.036,.524],[1.075,.068,.059,.033,.522],
  [1.123,.072,.042,.029,.519],[1.173,.078,.033,.026,.517],
  [1.199,.075,.033,.023,.516],[1.216,.064,.033,.020,.515],
  [1.227,.038,.027,.017,.511],[1.230,.022,.018,.014,.510],
  [1.233,.0003,.0003,.0003,.509],
];
function face(skull:T.Group){
  const m=new T.MeshStandardMaterial({roughness:.586,vertexColors:true,side:T.DoubleSide});
  for(const jaw of [-1,1]){
    const g=surface(88,52,(u,v)=>{
      const [z,w,upper,lower,seam]=section(bill,u),a=-jaw*2*PI*v;
      const x=cos(a),h=sin(a),edge=ease(h,-.01,.13),ridge=ease(h,.59,.998);
      const y=seam-.013*ease(z,1.053,1.219)+jaw*(h<0?.0013*h+.0016:.0015+Math.pow(h,1.15)*(jaw>0?upper:lower));
      const c=C(jaw>0?0x22232a:0x202124).lerp(C(0x42495a),ridge*(jaw>0?.53:.14));
      c.lerp(C(0x101116),1-edge).lerp(C(0x1d2028),ease(z,1.183,1.224));
      const line=exp(-(((h-.52)/.14)**2))*exp(-(((z-1.065)/.068)**2));
      const grooves=sin(490*z+3*h)*.047*(1-ease(h,.03,.30))*ease(z,.984,1.042);
      return [V(x*w*(1-.047*line),y,z).sub(crown),c.multiplyScalar(1-.32*line+grooves)];
    },true);
    mesh(skull,jaw===1?'Tadorna · upper bill':'Tadorna · mandible',g,m);
  }
  const openings=hard(0x080b10,.79),lip=hard(0x493629,.78);
  const brown=hard(0x301e13,.50),black=hard(0x0e0c0c,.51);
  const glint=new T.MeshBasicMaterial({color:0xe8decb});
  const eyes=[-1,1].map(side=>{
    const point=shellPoint(21.08,.5+side*1.879/(2*PI));
    const eye=new T.Group();skull.add(eye);eye.position.copy(point).sub(crown);
    const a=shellPoint(21.12,.5+side*1.879/(2*PI)).sub(point);
    const b=shellPoint(21.08,.5+(side*1.879+.021)/(2*PI)).sub(point);
    eye.scale.setScalar(.765);eye.quaternion.setFromUnitVectors(V(0,0,1),a.cross(b).normalize());
    // Up remains the major lid axis in the eye’s tangent plane.
    const n=V(0,0,1).applyQuaternion(eye.quaternion);
    eye.rotation.set(-Math.asin(n.y),Math.atan2(n.x,n.z),0,'YXZ');
    const ring=surface(18,80,(u,v)=>{
      const angle=2*PI*v,r=.023+.025*u;
      const c=C(0x241811).lerp(C(0x6d4730),ease(u,.12,.36)).lerp(C(0xe4b878),ease(u,.42,.95));
      return [V(r*cos(angle)*1.14,r*sin(angle),.003+.003*sin(u*PI)-.019*u*u),c];
    },true);
    mesh(eye,'Tadorna · orbital feather rim',ring,new T.MeshStandardMaterial({side:T.DoubleSide,
      roughness:.90,vertexColors:true}));
    const open=new T.Group();eye.add(open);
    bead(open,'Tadorna · iris',brown,0,0,.003,.032,.028,.0101);
    const pupil=bead(open,'Tadorna · pupil',black,0,0,.010,.024,.024,.006);
    const highlight=bead(open,'Tadorna · catchlight',glint,-.008,.010,.0158,.0035,.0025,.0008);
    const lid=bead(eye,'Tadorna · lid',lip,0,0,.006,.033,.0015,.0015);
    const nare=bead(skull,'Tadorna · nostril',openings,side*.052,.563-crown.y,1.055-crown.z,.0054,.0077,.0225);
    nare.rotation.set(.346,-side*.23,side*.57);
    return {open,lid,pupil,highlight};
  });
  return (look:number,blink:number)=>{
    for(const {open,lid,pupil,highlight} of eyes){
      open.scale.y=Math.max(.004,1-blink);lid.visible=blink>.84;
      pupil.position.x=.004*look;highlight.position.x=.004*look-.008;
    }
  };
}

function feet(parent:Parent){
  const coal=hard(0x343336,.78);
  const webMaterial=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.77,vertexColors:true});
  return [-1,1].map(side=>{
    const limb=new T.Group();limb.position.set(.152*side,-.153,-.163);parent.add(limb);
    const ankle=surface(43,27,(u,v)=>{
      const r=.029+.017*(1-ease(u,.04,.57))+.004*ease(u,.79,.93)+.001*cos(89*u);
      return [V(r*sin(2*PI*v),-.195*u,.93*r*cos(2*PI*v)),C(0x343438).multiplyScalar(.95+.079*cos(89*u))];
    },true);
    mesh(limb,'Tadorna · tarsus',ankle,webMaterial);
    bead(limb,'Tadorna · web joint',coal,0,-.193,0,.035,.033,.031);
    const foot=new T.Group();foot.position.set(0,-.193,0);limb.add(foot);
    const tissue=surface(28,36,(u,v)=>{
      const q=v*2-1,x=.108*u*q,y=-.219*u+.033*u**3*(1-cos(q*2*PI))+.014*abs(q)*u;
      const z=-.046*u*u+.018*sin(PI*u)*(1-cos(2*PI*q));
      return [V(x,y,z),C(0x403b38).lerp(C(0x22222a),u*.69+.21*cos(2*PI*q))];
    });
    mesh(foot,'Tadorna · articulated web',tissue,webMaterial);
    for(const i of [-1,0,1]){
      const line=new T.CatmullRomCurve3([V(0,0,.003),V(.043*i,-.091,.004),V(.087*i,-.171,-.021),
        V(.108*i,-.219+.016*abs(i),-.046)]);
      mesh(foot,'Tadorna · toe',new T.TubeGeometry(line,14,.0091,9,false),coal);
    }
    return {limb,foot,side};
  });
}
export function makeRuddyShelduck(parent:Parent){
  const rig=new T.Group(),skull=new T.Group();
  parent.add(rig);rig.name='赤麻鸭 · Tadorna ferruginea';rig.add(skull);
  const {hull,bend}=mantle(rig,skull),vaneCount=foldedWing(rig),look=face(skull),legs=feet(rig);
  function apply(p:ShelduckPose){
    rig.position.set(p.x,p.heave,p.z);rig.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
    skull.position.copy(crown);skull.position.x+=p.gaze*.16;skull.position.y+=p.bob+.69*p.pitch;
    skull.position.z+=p.reach;
    skull.rotation.set(p.nod,p.gaze,p.tilt,'YXZ');
    bend();look(p.eye,p.blink);
    legs.forEach(({limb,foot,side},index)=>{
      const {back,open,fold}=p.paddles[index];
      limb.rotation.set(.302+.75*back+.104*fold,0,side*(.115+open*.121));
      foot.rotation.set(.32+.16*back+.85*fold-.686*open,-side*(.39*fold+.142),-.164*side*open);
      foot.scale.x=.55+.45*open-.21*fold;
    });
    rig.updateMatrixWorld(true);
  }
  return {rig,skull,hull,legs,vaneCount,apply};
}
