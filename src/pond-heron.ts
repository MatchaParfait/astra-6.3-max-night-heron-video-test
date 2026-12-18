import * as T from 'three';
import {C,V,surface,section,stitch,random} from './loft';
import {adultVanes,adultWingFinish,type VaneSample,type Tier} from './adult-feathers';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const {PI,cos,sin,sqrt,exp,abs,max,min,pow}=Math;
const {lerp,smoothstep:fade}=T.MathUtils;
const ball=new T.SphereGeometry(1,32,22);
type Parent=T.Object3D;
const solid=(color:number,roughness=.67)=>new T.MeshStandardMaterial({color,roughness});
function mesh(p:Parent,n:string,g:T.BufferGeometry,m:T.Material,cast=true){
 const o=new T.Mesh(g,m);o.name=n;o.castShadow=cast;o.receiveShadow=true;p.add(o);return o;
}
function bead(p:Parent,n:string,m:T.Material,x:number,y:number,z:number,rx:number,ry:number,rz:number){
 const o=mesh(p,n,ball,m);o.position.set(x,y,z);o.scale.set(rx,ry,rz);return o;
}
function tex(a:Uint8Array,w:number,h:number,srgb=false,wrap=false){
 const t=new T.DataTexture(a,w,h);
 if(srgb)t.colorSpace=T.SRGBColorSpace;
 if(wrap)t.wrapT=T.RepeatWrapping;
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
 t.anisotropy=8;t.needsUpdate=true;return t;
}
const b8=(n:number)=>max(0,min(255,Math.round(n)));

// Chinese pond heron. Hand-drawn rails from short white rectrices up
// through the ventrum, recurved chest and neck to the forehead.
// These read-only rails preserve the original review geometry for A/B.
// No stock heron silhouette or scaled-down rig is used here.
const ribs=[
 // z back, y back, z front, y front, half width
 [-.784,.486,-.784,.486,.001],[-.762,.549,-.759,.480,.062],
 [-.704,.621,-.695,.472,.117],[-.604,.744,-.601,.447,.172],
 [-.480,.895,-.468,.416,.215],[-.337,1.006,-.298,.408,.251],
 [-.171,1.092,-.102,.410,.287],[-.029,1.137,.081,.455,.292],
 [.079,1.138,.244,.512,.270],[.144,1.114,.379,.591,.236],
 [.166,1.117,.448,.704,.201],[.170,1.149,.468,.835,.178],
 [.158,1.220,.452,.983,.151],[.137,1.309,.423,1.109,.122],
 [.121,1.391,.427,1.212,.104],[.126,1.463,.472,1.275,.112],
 [.156,1.516,.520,1.326,.123],[.209,1.550,.554,1.374,.122],
 [.270,1.552,.555,1.414,.102],[.338,1.552,.555,1.449,.074],
 [.404,1.533,.531,1.478,.041],[.471,1.506,.471,1.506,.0003],
] as const;
const ribCount=ribs.length-1,center=V(0,1.424,.380),nu=ribCount*8,nv=116;
export type PondHeadProfile='baseline'|'reference';
type Shell=(k:number,v:number)=>T.Vector3;

// The plane of the old scalp was too flat. Preserve transverse breadth and
// move the peak toward the brow instead of inflating the whole head. The
// occiput recedes into the upper neck; the jaw hinge no longer makes a
// filled triangular chin between the eye and the folded lower bill.
const skullRails=[
 [.132,1.388,.414,1.231,.104],
 [.149,1.449,.446,1.303,.112],
 [.183,1.492,.490,1.352,.123],
 [.232,1.533,.533,1.396,.122],
 [.301,1.565,.547,1.426,.102],
 [.379,1.572,.549,1.460,.074],
 [.434,1.543,.530,1.480,.041],
 [.471,1.506,.471,1.506,.0003],
] as const;
const roundRibs=[...ribs.slice(0,14),...skullRails];
function sampleShell(k:number,v:number,rows:readonly (readonly number[])[]){
 const [d,dy,e,ey,r]=section(rows,k/ribCount),a=2*PI*v,h=.5-.5*cos(a),x=-sin(a);
 return V(r*x*(1-.022*cos(a*2)),lerp(ey,dy,h),lerp(e,d,h));
}
const shell:Shell=(u,v)=>sampleShell(u,v,ribs);
const referenceShell:Shell=(u,v)=>sampleShell(u,v,roundRibs);

const bodyMaterials=new Map<PondHeadProfile,T.MeshPhysicalMaterial>();
function paintBody(profile:PondHeadProfile){
 const old=bodyMaterials.get(profile);
 if(old)return old;
 const w=2048,h=1536,canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!,rng=random(635233);
 ctx.fillStyle='#808080';ctx.fillRect(0,0,w,h);ctx.lineCap='round';
 for(const fine of [false,true]){
  const count=fine?24500:3660;
  for(let i=0;i<count;i++){
   const x=(.018+rng()*1.013)*w,y=rng()*h,theta=2*PI*y/h,k=x/w*ribCount;
   const cape=fade(k,7.3,11.4)*(1-fade(k,13.3,16.7)),head=fade(k,14.2,19.8);
   const run=(.54+.93*rng())*(fine?34:78)*(.99+.44*cape-.45*head);
   const spread=(fine?4.4:9.1)*(.53+.82*rng())*(1-.44*head);
   // Through the wine-red gular tract the fibers fan in cross section;
   // crown fibers lead flat down the back of the head into the nape.
   const turn=(-.11-.62*cape+.17*head)*sin(theta)+.27*(rng()-.5);
   const bow=(rng()-.5)*spread,l=rng();
   const barbs=Array.from({length:fine?4:10},(_,j)=>{
    const q=2*(j+rng())/(fine?4:10)-1;
    return {q,c:rng()<.52?27:231,a:(.12+.36*rng())*(.65+.35*l),u:1-.41*q*q+.14*rng(),s:.49+1.18*rng()};
   });
   const ext=abs(turn)*run+1.6*spread;
   for(const off of [0,...(y<ext?[h]:y+ext>h?[-h]:[])]){
    ctx.save();ctx.translate(x,y+off);ctx.transform(-1,turn,0,1,0,0);
    if(!fine){
     ctx.strokeStyle='rgba(22,22,22,.24)';ctx.lineWidth=spread*.66;
     ctx.beginPath();ctx.moveTo(.21*run,.32*spread);
     ctx.quadraticCurveTo(.86*run,spread*.82+bow,run,.26*spread);ctx.stroke();
     ctx.strokeStyle=l>.43?'rgba(234,234,234,.25)':'rgba(24,24,24,.19)';
     ctx.lineWidth=spread*.87;ctx.beginPath();ctx.moveTo(0,0);
     ctx.quadraticCurveTo(.68*run,bow,.94*run,.13*spread);ctx.stroke();
    }
    for(const s of barbs){
     ctx.strokeStyle='rgba('+s.c+','+s.c+','+s.c+','+s.a+')';ctx.lineWidth=s.s;
     ctx.beginPath();ctx.moveTo(run*.125*abs(s.q),spread*.076*s.q);
     ctx.quadraticCurveTo(.58*run,bow+spread*s.q,run*s.u,.58*spread*s.q);ctx.stroke();
    }
    ctx.restore();
   }
  }
 }
 const grain=ctx.getImageData(0,0,w,h).data;
 const pigment=new Uint8Array(w*h*4),opt=new Uint8Array(pigment.length);
 for(let y=0;y<h;y++){
  const a=2*PI*(y+.5)/h,f=-cos(a);
  for(let x=0;x<w;x++){
   const k=ribCount*(x+.5)/w,i=4*(y*w+x),g=(grain[i]-128)/81;
   const wash=g*.174+.065*(rng()-.5);
   const irregular=g*.187+.089*sin(44*a+2.74*k)+.043*sin(126*a+2.7*sin(k*.84));
   const rear=1-fade(k,1.95,2.86);
   const belly=1-fade(f,-.29+.053*sin(k*.69)+.075*g,.34+.041*sin(k*.81));
   const milk=max(rear,belly*(1-fade(k+irregular,9.23+.82*f,10.88+1.50*f)));
   const maroon=fade(k+irregular,9.47-1.83*f,11.21-1.28*f);
   const breast=1-fade(k+irregular,13.87,15.62);
   const skull=fade(k,15.08,18.63);
   const light=.5+.5*sin(k*.481+f);
   let bare=exp(-((k-(18.65+.17*f))**2)/2.35)*exp(-((f+.052+.070*sin(.92*k))**2)/.068);
   let chin=(1-fade(f,-.946,-.623))*fade(k,15.99,18.84)*(1-fade(k,20.63,21.1));
   if(profile==='reference'){
    // Same olive pigment, moved to the actual bare lore. Behind
    // the orbit, keep plumage rather than a detached pale eyebrow.
    const ahead=fade(k,17.54,18.58)*(1-fade(k,20.53,21.06));
    const axis=-.610-.190*fade(k,18.16,20.44)+.017*g;
    const orbit=exp(-((k-18.09)**2)/.245-((f+.611)**2)/.041);
    const lore=exp(-((f-axis)**2)/(.037+.022*fade(k,18.4,20.27)))*ahead;
    bare=max(.645*orbit,lore);
    chin=(1-fade(f,-.972,-.787))*fade(k,15.94,17.91)*(1-fade(k,19.29,20.49));
   }
   const face=.84*fade(bare,.13,.92);
   const r=lerp(53+9*f,101+17*skull-33*breast+6*light,maroon);
   const b=lerp(71+18*f,63+5*skull-15*breast,maroon);
   const gg=lerp(61+14*f,54+6*skull-15*breast+5*light,maroon);
   const back=.78+.20*fade(f,-.77,.62);
   pigment[i]=b8(lerp(lerp(lerp(r,224-13*back,milk),166,face),206,.64*chin)*(1+wash));
   pigment[i+1]=b8(lerp(lerp(lerp(gg,224-12*back,milk),164,face),198,.67*chin)*(1+wash));
   pigment[i+2]=b8(lerp(lerp(lerp(b,218+2*back,milk),102,face),162,.62*chin)*(1+wash));
   pigment[i+3]=255;
   const relief=(1-.76*face)*g;
   opt[i]=b8(128+36*relief+.028*grain[i]);opt[i+1]=b8(238+6*g-7*face-16*(1-maroon)*(1-milk));
   opt[i+2]=0;opt[i+3]=b8(59+11*face+31*(1-maroon)*(1-milk)+10*g);
  }
 }
 const surface=tex(opt,w,h,false,true);
 const material=new T.MeshPhysicalMaterial({map:tex(pigment,w,h,true,true),roughness:1,
  roughnessMap:surface,bumpMap:surface,bumpScale:.008,specularIntensityMap:surface,clearcoat:0,metalness:0});
 bodyMaterials.set(profile,material);return material;
}

function mantle(whole:Parent,skull:T.Group,skin:Shell,profile:PondHeadProfile){
 const geom=surface(nu,nv,(u,v)=>[skin(u*ribCount,v),C(0xffffff)],true);
 const current=geom.getAttribute('position') as T.BufferAttribute,rest=current.clone();
 current.setUsage(T.DynamicDrawUsage);
 const coat=mesh(whole,'Ardeola · keel, chest, neck and skull',geom,paintBody(profile));
 coat.frustumCulled=false;
 const a=V(0,0,0),b=V(0,0,0);
 function bend(){
  for(let i=9*8;i<=nu;i++){
   const z=fade(i/8,9.5,16.05);
   for(let j=0;j<=nv;j++){
    const k=i*(nv+1)+j;
    a.fromBufferAttribute(rest,k);
    b.copy(a).sub(center).applyQuaternion(skull.quaternion).add(skull.position);
    a.lerp(b,z);current.setXYZ(k,a.x,a.y,a.z);
   }
  }
  current.needsUpdate=true;geom.computeVertexNormals();stitch(geom,nu,nv);
 }
 return {coat,bend};
}
function pondVanes(){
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
      const fan=.087+.047*sin(k*3.2+u*2.31)+.010*sin(k+8*u);
      const f=u-fan*r-.113*r*r+.019*sin(9*u+2*q+k)+.018*field(5*u+id,4*q);
      const waves=field(9*u+id,r*14+.76*sin(4*u+k));
      const tuft=field(47*f+id,11.7*r+waves);
      const wire=field(186*f+id+.77*tuft+.56*waves,6.73*r);
      const barb=field(248*f+id+.48*wire,9.21*r);
      const ridge=exp(-((shaft/(.081-.051*u))**2));
      const torn=fade(r,.25,.86)*fade(-wire,.38,.96)*fade(tuft,-.14,.71);
      const end=fade(r,.72,.992),nib=fade(u,.81,.997);
      const ink=(.74*wire+.81*barb+.26*waves+.21*tuft)*(1-.31*end);
      const g=207+19*ink+6*ridge-12*torn-8*end-8*nib+.16*(src[i]-206);
      grey[i]=byte(1.015*g);grey[i+1]=byte(g);grey[i+2]=byte(.982*g);grey[i+3]=255;
      relief[j]=.30*ink+.15*ridge-.24*torn-.077*end;
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=y*w+x,i=j*4;
    normal[i]=128;normal[i+1]=128;normal[i+2]=normal[i+3]=255;
    const b=min(x%352,351-x%352,y%192,191-y%192);
    if(!b)continue;
    const k=.39*fade(b,0,4);
    const a=k*(relief[j-1]-relief[j+1]),d=k*(relief[j-w]-relief[j+w]);
    const s=127/sqrt(1+a*a+d*d);
    normal[i]=byte(128+s*a);normal[i+1]=byte(128+s*d);normal[i+2]=byte(128+s);
  }
  return {map:tex(grey,w,h,true),normalMap:tex(normal,w,h)};
}

// A white wing proper sits under long, dark grey-blue scapulars. Geometry
// is tailored to this bird's fold; the shared vane atlas is only millimetric
// material detail. In cross section the fore shoulder merges into the nape.
function folded(parent:Parent){
 const parts:T.BufferGeometry[]=[],samples:VaneSample[]=[],rng=random(11679);
 function add(g:T.BufferGeometry,tier:Tier){
  parts.push(g);samples.push({id:parts.length,tier,vertices:g.getAttribute('position').count});
 }
 const drift=(u:number,q:number)=>u-.088*(1-sqrt(max(0,1-q*q)))*fade(u,.73,1);
 for(let i=0;i<12;i++){
  const cross=(i-5.5)/5.5,z=-.807+.041*cross*cross+.014*rng();
  add(surface(42,20,(u,v)=>{
   const q=sin(PI*(v-.5)),t=drift(u,q),f=sin(PI*u);
   const w=.036*q*(.28+.71*sqrt(max(0,f))+.21*u);
   const yy=lerp(.555,.484,t)+.020*f+.004*(1-q*q)+.021*abs(cross*t);
   const xx=cross*(.054+.071*t)+w;
   return [V(xx,yy,lerp(-.576,z,t)),C(0xd4d5cd).lerp(C(0xf1eee6),.44+.31*fade(t,.54,1)-.24*abs(q))];
  }),'primary');
 }
 for(const side of [-1,1]){
  function vane(k0:number,k1:number,a0:number,a1:number,w:number,h:number,tier:Tier,
   base:number,end:number,arc:number,pointed:number){
   const l=.952+.115*rng(),bend=(rng()-.5)*.099,ink=.81+.19*rng();
   add(surface(pointed>.4?42:37,21,(u,v)=>{
    const q=-side*sin(PI*(v-.5)),f=sin(PI*u);
    const s=lerp(.33+.66*sqrt(max(0,f))+.091*u,.32+.73*sqrt(max(0,f))-.21*u,pointed);
    const twig=(1-sqrt(max(0,1-q*q)))*fade(u,.74,1)*(.104+.072*pointed);
    const t=u-twig,wing=lerp(a0,a1,t)+w*q*s+arc*f+bend*t;
    const k=lerp(k0,k1,t)-.13*q*s,az=max(.026,wing),angle=.5+side*az/(2*PI);
    const p=shell(k,angle);
    const crest=1-q*q,tuck=fade(t,0,.30),lip=fade(abs(q),.67,1);
    const rise=h*fade(az,.028,.24)*tuck*(.92+.08*crest)+.003*f-.010*(1-tuck)-.0017*lip;
    p.x+=side*rise*sin(az);p.y+=rise*cos(az);p.z-=.40*rise;
    const c=C(base).lerp(C(end),fade(t,.18,1)*ink);
    c.multiplyScalar(l*(.984+.038*crest-.061*lip-.020*fade(t,.84,1)));
    return [p,c];
   }),tier);
  }
  // White blade fringe remains visible along the closed wing's lower
  // profile and aft end. Inner edges are not a floating cutout.
  for(let i=0;i<9;i++){
   const f=i/8,z=-.79+.14*f+.013*rng();
   add(surface(40,23,(u,v)=>{
    const q=sin(PI*(v-.5)),t=drift(u,q),w=.060*q*(.25+.64*sqrt(max(0,sin(PI*t)))+.09*t);
    const xx=side*lerp(.204+.022*f,.064+.109*f,t)+w*.64;
    const yy=lerp(.913-.28*f,.498+.003*f,t)+.022*sin(PI*t)+w*side;
    const zz=lerp(.074-.221*f,z,t)-.018*q*q*fade(u,.77,1);
    const fadeChar=i<2?fade(u,.81,1)*.50:0;
    const tint=C(0xefeee6).lerp(C(0x9b9ea0),fadeChar);
    return [V(xx,yy,zz),tint.multiplyScalar(.98+.045*(1-q*q)-.07*abs(q))];
   }),'primary');
  }
  for(let j=0;j<2;j++)for(let i=0;i<11;i++){
   const k=2.38+i*.517+j*.24+.14*rng(),a=1.42+j*.368+.053*sin(i*1.74+.32);
   vane(k+3.41-.08*i,k,a-.075,a+.116,.263+.019*rng(),.025+.008*j,
       j===0?'secondary':'covert',j===0?0xafb0a8:0xc2c3bc,j===0?0xe9e8df:0xecebe3,-.044,.19);
  }
  for(let i=0;i<15;i++){
   const a=.252+.074*i+.052*rng();
   vane(8.51-.058*i-.43*sin(i*.36),1.46+.158*i+.573*rng(),a+.117,a+.129+.25*sin(.271*i),
      .160+.041*rng(),.029+.0013*i,'scapular',0x39414b,i>8?0x3c4756:0x4c5a6c,.13,.83);
  }
  for(let j=0;j<3;j++)for(let i=0;i<9;i++){
   const k=2.29+i*.618+.162*j+.49*rng(),a=.262+.324*j+.093*sin(i*1.7+j*4.7);
   vane(k+3.19-.07*i,k,a-.073,a+.196+.078*rng(),.204+.045*rng(),.034+.009*j,
     'scapular',0x343f4a,j>1?0x404a5a:0x515d6d,.058,.70);
  }
  for(let i=0;i<12;i++){
   const a=.217+.106*i+.031*rng(),k=6.81+1.022*sin(i*.23)+.213*rng();
   vane(9.205+.29*rng(),k,a-.024,a+.139,.173,.037-.0006*i,'covert',
      0x343e47,0x485465,.042,.5);
  }
 }
 const atlas=pondVanes(),combined=adultVanes(mergeGeometries(parts),samples);
 const m=new T.MeshPhysicalMaterial({map:atlas.map,normalMap:atlas.normalMap,
  roughness:.92,specularIntensity:.21,clearcoat:0,metalness:0,
  vertexColors:true,side:T.DoubleSide});
 m.normalScale.setScalar(.88);
 mesh(parent,'Ardeola · white folded wing under blue-black scapulars',combined,m,false);
 return parts.length;
}

// The breeding nape featherlets follow the very same skin coordinates as
// the head underneath. Only the last sliver rises, so there is no cap seam
// and nothing hangs like a white night-heron wire or strips of hair.
function nape(parent:Parent,skull:T.Group,mat:T.Material,skin:Shell){
 const rng=random(2236351),parts:T.BufferGeometry[]=[],weights:number[]=[];
 const uSteps=43,vSteps=17;
 for(let i=0;i<29;i++){
  const q0=(i-14)/14,jit=(rng()-.5)*.074,half=.104+.057*rng(),end=11.91+2.65*abs(q0)+.72*rng();
  const chart:number[]=[];
  const g=surface(uSteps,vSteps,(u,v)=>{
   const q=sin(PI*(v-.5)),w=(.44+.59*sqrt(max(0,sin(PI*u))))*(1-.999*fade(u,.61,1));
   const t=u-.073*q*q*fade(u,.77,1),angle=1.193*q0+half*w*q+jit*sin(PI*t)+.061*q0*t;
   const k=lerp(18.65-.87*abs(q0)+.54*sin(i*2.27),end,t),ring=.5+angle/(2*PI);
   const p=skin(k,ring),rise=(.006+.0055*(1-q*q))*fade(t,.29,.87)-.011*(1-fade(t,.28,.69));
   const lift=rise*(.89-.21*fade(t,.82,.997));
   p.x+=lift*sin(angle);p.y+=lift*cos(angle)*.55;p.z-=.63*lift;
   chart.push(k/ribCount,ring);weights.push(fade(k,9.5,16.05));
   return [p,C(0xffffff)];
  });
  g.setAttribute('uv',new T.Float32BufferAttribute(chart,2));parts.push(g);
 }
 const m=mat.clone();m.side=T.DoubleSide;
 const g=mergeGeometries(parts),p=g.getAttribute('position') as T.BufferAttribute,r=p.clone();
 const o=mesh(parent,'Ardeola · neck-attached nape vanes',g,m,false);
 o.frustumCulled=false;p.setUsage(T.DynamicDrawUsage);
 const a=V(0,0,0),b=V(0,0,0);
 return ()=>{
  for(let i=0;i<r.count;i++){
   a.fromBufferAttribute(r,i);
   b.copy(a).sub(center).applyQuaternion(skull.quaternion).add(skull.position);a.lerp(b,weights[i]);
   p.setXYZ(i,a.x,a.y,a.z);
  }
  p.needsUpdate=true;g.computeVertexNormals();
 };
}

function keratin(){
 const w=640,h=256,rng=random(582321),p=new Uint8Array(w*h*4);
 for(let j=0;j<h;j++){
  const a=(j+.5)/h*2*PI;
  for(let i=0;i<w;i++){
   const x=(i+.5)/w,k=4*(i+j*w);
   const aperiodic=sin(840*a+17*x+.29*sin(19*a+44*x))+.55*sin(349*a-16*x+.42*cos(54*a+79*x));
   const rake=cos(1290*x+11*sin(a)+2.15*sin(31*a+7*x))*pow(.5+.5*sin(31*a+.58*sin(x*72)),3);
   const ridge=fade(x,.12,.35)*(1-fade(x,.63,.97))*.63;
   p[k]=b8(130+.80*aperiodic+(aperiodic*3.73+rake*4.1)*ridge+3.6*(rng()-.5));
   p[k+1]=b8(222+6*aperiodic-19*fade(x,.39,.92)+7*sin(a));
   p[k+2]=0;p[k+3]=b8(144+9*aperiodic-18*sin(a));
  }
 }
 return tex(p,w,h,false,true);
}

// (z from probe, width, upper arch, lower arch, line-of-occlusion y).
const bill=[
 [.447,.049,.028,.022,1.400],[.485,.090,.042,.029,1.399],
 [.528,.093,.056,.038,1.395],[.584,.084,.053,.037,1.392],
 [.652,.069,.053,.034,1.388],[.723,.058,.047,.028,1.384],
 [.792,.044,.038,.021,1.381],[.855,.029,.030,.014,1.379],
 [.915,.021,.019,.009,1.376],[.966,.014,.011,.004,1.375],
 [1.004,.006,.005,.002,1.372],[1.025,.0010,.0010,.00031,1.369],
] as const;
const tip=V(0,1.369,1.025),tail=V(0,.484,-.798);

function face(skull:T.Group,skin:Shell,revision:PondHeadProfile){
 const revised=revision==='reference';
 const grain=keratin();
 const mat=new T.MeshPhysicalMaterial({side:T.DoubleSide,roughness:.82,roughnessMap:grain,bumpMap:grain,bumpScale:.0037,vertexColors:true,specularIntensity:.56,specularIntensityMap:grain});
 for(const jaw of [-1,1]){
  const g=surface(110,64,(u,v)=>{
   const [z,w,h,l,ym]=section(bill,u),a=-jaw*v*2*PI,q=sin(a),x=cos(a);
   const ridge=fade(q,.43,1),edge=fade(q,0,.128);
   const tipline=fade(u,.667-.18*ridge,.738-.18*ridge);
   const wash=fade(u,.39,.67)*ridge;
   const blade=C(jaw===1?0xc58d21:0xcc962c).lerp(C(0x8f774d),.50*wash);
   const lore=1-fade(u,.075,.30);
   blade.lerp(C(jaw===1?0x90975f:0xb6b672),lore*(.66+.16*ridge));
   if(jaw===1)blade.lerp(C(0x627977),ridge*(1-fade(u,.38,.62))*.64);
   blade.lerp(C(0x273037),tipline);
   blade.lerp(C(0x403528),1-edge).multiplyScalar(1+.030*sin(121*u+5.6*q)*edge+.021*cos(u*221-q*5)*edge);
   const y=ym+jaw*(.0013*(1-fade(u,.932,1))+max(q,0)**1.36*(jaw>0?h:l)+min(q,0)*.0017);
   return [V(x*w,y,z).sub(center),blade];
  },true);
  mesh(skull,jaw>0?'Ardeola · keeled yellow-black maxilla':'Ardeola · separate dentary',g,mat);
 }
 const irisMat=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.51,specularIntensity:.33,side:T.DoubleSide});
 const skinMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.75,side:T.DoubleSide});
 const black=solid(0x0c1010,.389),nare=solid(0x353629,.765),glint=new T.MeshBasicMaterial({color:0xf0e9db});
 for(const side of [-1,1]){
  const v=.5+side*(revised?2.232:1.671)/(2*PI),k=revised?18.03:17.95,loc=skin(k,v);
  const eye=new T.Group();skull.add(eye);eye.position.copy(loc).sub(center);eye.scale.setScalar(.873);
  const N=skin(k+.020,v).sub(loc).cross(skin(k,v+.0008).sub(loc)).normalize();
  eye.rotation.set(-Math.asin(N.y),Math.atan2(N.x,N.z),0,'YXZ');
  const ring=surface(22,82,(u,v)=>{
   const s=2*PI*v;
   const r=.027+.018*u,feather=.0096*fade(u,.21,.99);
   const tint=C(0x524a2a).lerp(C(0xa6a663),.73*fade(u,.15,.52));
   tint.lerp(C(0x9a6250),fade(u,.53,1)*(.82+.16*sin(s))).multiplyScalar(1+.04*sin(22*s+u*9));
   return [V(r*cos(s)*(1.10+.10*u),r*sin(s)*.91,.0008+(revised?.0012:.0029)*sin(u*PI)-feather),tint];
  },true);
  mesh(eye,'Ardeola · bare lore and thin eyelid',ring,skinMat);
  const iris=surface(26,82,(u,v)=>{
   const a=2*PI*v,r=.0272*u;
   const c=C(0xcba027).lerp(C(0xf6cf49),fade(u,.32,.73)).lerp(C(0x3f4427),fade(u,.91,1));
   c.multiplyScalar(1+.10*sin(72*a+u*4)*fade(u,.23,.90)+.061*cos(24*a)-.062*sin(a));
   return [V(r*cos(a),r*sin(a),.0021+.0055*(1-u*u)),c];
  },true);
  mesh(eye,'Ardeola · gold iris',iris,irisMat);
  bead(eye,'Ardeola · centered pupil',black,0,0,.008,.0143,.0141,.0029);
  bead(eye,'Ardeola · primary catchlight',glint,-.0050,.0051,.0109,.0026,.0016,.00055);
  const o=bead(skull,'Ardeola · nostril aperture',nare,side*(revised?.061:.065)-center.x,(revised?1.414:1.428)-center.y,.634-center.z,
    .0046,revised?.0031:.0044,.034);
  o.rotation.set(.045,-side*.246,side*.18);
 }
}

function feet(parent:Parent){
 const orange=new T.MeshStandardMaterial({vertexColors:true,roughness:.785,side:T.DoubleSide});
 const clawMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,side:T.DoubleSide});
 const rigid=(start:T.Vector3,end:T.Vector3,base:number,top:number,thigh:boolean)=>{
  const dy=end.clone().sub(start).normalize(),right=V(-1,0,0).cross(dy).normalize(),front=dy.clone().cross(right);
  return surface(74,23,(t,v)=>{
   const a=2*PI*v,y=sin(a),x=cos(a);
   const cart=lerp(base,top,t)+.0033*fade(t,.72,.82)*(1-fade(t,.83,1));
   const w=2*PI*(12.7*t+.09*sin(a)+.069*cos(11*t+a));
   const plate=fade(cos(w),.37,.93)*fade(y,-.99,-.47);
   const r=cart*(1-.042*plate+.048*x*x+.028*sin(7*a+t*5));
   const p=start.clone().lerp(end,t).addScaledVector(right,x*r).addScaledVector(front,y*r);
   const c=C(0xb98d4c).lerp(C(0xdeb260),.39+.24*-y);
   if(thigh){
    c.lerp(C(0xba7f63),fade(t,.10,.54)*.69).lerp(C(0xb3ac8c),fade(t,.52,.99));
   }else{
    c.lerp(C(0x826e4e),.17*(1-fade(t,.03,.50))).lerp(C(0xb27853),.34*fade(t,.70,1));
   }
   return [p,c.multiplyScalar(1-.105*plate+.028*sin(16*a+7*t))];
  },true);
 };
 const patches:T.BufferGeometry[]=[],claws:T.BufferGeometry[]=[],trousers:T.BufferGeometry[]=[];
 for(const sign of [-1,1]){
  const f=sign===-1?.062:-.043,dx=sign*.126,turn=sign*.107-.023;
  const foot=V(dx,.029,-.147+f),hock=V(dx-.011*sign,.310,-.193+f),hip=V(dx+.010*sign,.598,-.099+f);
  patches.push(rigid(foot,hock,.017,.022,false),rigid(hock,hip,.024,.032,true));

  // Down-covered top of the culmen-side shank sinks into the white belly,
  // no sharp line where the leg exits the model.
  const z0=hock.z;
  trousers.push(surface(50,38,(u,v)=>{
   const a=2*PI*v,y=.345+.25*u+.009*cos(a+sign*.12);
   const cover=.023+.073*fade(u,.08,.73)-.011*u;
   const r=cover*(1+.018*sin(a*9+27*u));const p=V(dx-.008*sign+r*cos(a),y,z0+.105*u+r*(.92+.26*u)*sin(a));
   const c=C(0xb8a783).lerp(C(0xdedbd0),fade(u,.09,.60)).multiplyScalar(1+.046*cos(a)+.035*sin(v*122-5*u));
   return [p,c];
  },true));
  const joint=solid(0xb78b57,.83);
  bead(parent,'Ardeola · flexible hock',joint,hock.x,hock.y,hock.z,.024,.026,.023);
  bead(parent,'Ardeola · toes emerge from a close pad',joint,foot.x,foot.y,foot.z,.026,.022,.037);
  for(const [x0,z0,sz] of [[-.131,.195,.0148],[.005,.257,.0166],[.126,.177,.0142],[.079,-.178,.0127]]){
   const x=x0*sign*Math.cos(turn)+z0*Math.sin(turn),z=z0*Math.cos(turn)-x0*sign*Math.sin(turn);
   const a=foot.clone(),b=V(dx+x*.34,.025,z*.38+foot.z),c=V(dx+x*.71,.015,z*.78+foot.z),
    d=V(dx+x,.0093,z+foot.z);
   const spline=new T.CatmullRomCurve3([a,b,c,d]);
   spline.arcLengthDivisions=117;
   const frames=spline.computeFrenetFrames(49,false);
   patches.push(surface(49,18,(u,v)=>{
    const i=Math.round(u*49),a=2*PI*v;
    const w=sz*(1-.597*u+.062*cos(u*2*PI*3+.44)),ridge=cos(2*PI*(u*16.73+.051*sin(3*a)));
    const r=w*(1-.052*fade(ridge,.32,.96));
    return [spline.getPointAt(u).addScaledVector(frames.normals[i],r*cos(a))
        .addScaledVector(frames.binormals[i],r*sin(a)),
          C(0xbf9b5c).lerp(C(0x8d754e),.14+.49*u+.16*sin(a)).multiplyScalar(.969+.064*ridge)];
   },true));
   claws.push(surface(35,16,(u,v)=>{
    const a=2*PI*v,r=.0079*(1-.96*u);
    const p=d.clone().add(V(x*u*.223+r*cos(a),.002+sin(PI*u)*.007-u*u*.011+r*sin(a),z*u*.245));
    const c=C(0x655946).lerp(C(0x3a3433),fade(u,.10,.97)).multiplyScalar(1+.059*sin(a));
    return [p,c];
   },true));
  }
 }


 mesh(parent,'Ardeola · feathered tibial junction',mergeGeometries(trousers),new T.MeshPhysicalMaterial({
  vertexColors:true,roughness:.98,specularIntensity:.16,clearcoat:0,side:T.DoubleSide}));
 mesh(parent,'Ardeola · scuted shanks and free-spread toes',mergeGeometries(patches),orange);
 mesh(parent,'Ardeola · tapered claws',mergeGeometries(claws),clawMat);
}

export function makePondHeron(parent:Parent,profile:PondHeadProfile='reference'){
 const root=new T.Group(),skull=new T.Group(),skin=profile==='reference'?referenceShell:shell;
 root.name='池鹭 · Ardeola bacchus';parent.add(root);root.add(skull);
 const {bend,coat}=mantle(root,skull,skin,profile),vanes=folded(root),comb=nape(root,skull,coat.material,skin);
 face(skull,skin,profile);feet(root);
 function study(reach=0){
  const r=T.MathUtils.clamp(reach,0,1);
  skull.position.copy(center).add(V(0,.101*r,.157*r));
  skull.rotation.set(.020-.086*r,-.014*r,-.010*r,'YXZ');
  bend();comb();root.updateMatrixWorld(true);
 }
 function billWorld(){return skull.localToWorld(tip.clone().sub(center));}
 function tailWorld(){return root.localToWorld(tail.clone());}
 study();
 return {root,skull,coat,vanes,billWorld,tailWorld,study,profile};
}
