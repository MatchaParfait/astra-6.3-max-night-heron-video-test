import {adultMantleFinish} from './adult-feathers';
import * as T from 'three';
import {V,C,surface,section,stitch,random} from './loft';
const {cos,sin,PI,exp}=Math;
const {lerp,smoothstep:fade}=T.MathUtils;

// Longitudinal over/under rails: a single envelope from rectrices to forehead.
// Width is deliberately independent from the spacing of the two rails.
const back=[
 // zBack  yBack  zBelly yBelly  halfWidth
 [-1.077,.347,-1.077,.347,.004],[-1.073,.365,-1.074,.323,.101],
 [-1.037,.390,-1.048,.308,.154],[-.966,.460,-.964,.313,.191],
 [-.872,.578,-.834,.328,.211],[-.753,.728,-.710,.335,.238],
 [-.621,.890,-.593,.321,.291],[-.474,1.032,-.452,.307,.339],
 [-.312,1.151,-.292,.305,.378],[-.156,1.224,-.106,.330,.401],
 [-.015,1.267,.095,.379,.394]
];
// Optional yaw, tilt and pitch must move feathering, skull and bill together.
const skull=[
 // 17–25
 [-.187,.142,.110,-.235,.232],[-.118,.161,.120,-.206,.221],
 [-.048,.176,.134,-.184,.212],[.021,.179,.151,-.166,.204],
 [.075,.169,.165,-.149,.193],[.125,.152,.181,-.137,.172],
 [.172,.132,.197,-.127,.143],[.214,.098,.226,-.107,.109],
 [.250,.058,.253,-.081,.059],[.275,.001,.275,.001,.001]
];
const bridge=[
 // Tucked: the nape lies on the shoulder, the throat occupies the breast.
 [.056,1.276,.257,.425,.383],[.122,1.279,.389,.497,.361],
 [.171,1.277,.495,.571,.336],[.221,1.276,.559,.653,.304],
 [.262,1.276,.589,.749,.274],[.303,1.281,.606,.828,.251]
];
const perched=[
 [-.207,1.498,.305,1.055,.363],[-.168,1.557,.319,1.136,.341],
 [-.133,1.606,.320,1.199,.316],[-.102,1.647,.310,1.250,.286],
 [-.074,1.679,.296,1.292,.264],[-.044,1.704,.285,1.324,.245]
];
const raised=[
 [.110,1.269,.275,.488,.347],[.235,1.239,.427,.634,.284],
 [.354,1.233,.625,.788,.220],[.499,1.316,.787,.940,.183],
 [.648,1.449,.948,1.120,.177],[.826,1.552,1.079,1.262,.187]
];
const rows=back.length+skull.length+bridge.length-1;
const seg=rows*5,sides=88;
const borders=[
 -.95,-.93,-.96,-.7,-.28,.09,.26,.31,.358,.385,.46,
 .49,.58,.61,.63,.59,.54,
 .510,.478,.431,.352,.315,.371,.469,.595,.710,.92
];
function skin(){
 const w=1800,h=1440,pix=new Uint8Array(w*h*4),rng=random(231);
 // In these charts k is a fractional rib. Design the forehead blaze around
 // the socket rather than adding an independent black hemisphere.
 for(let x=0;x<w;x++){
  const k=(x+.5)*rows/w;
  const border=lerp(borders[Math.floor(k)],borders[Math.ceil(k)],k%1);
  const cheek=fade(k,12,20);
  const head=fade(k,16,19),tail=1-fade(k,3,6);
  for(let y=0;y<h;y++){
   const v=(y+.5)/h,a=2*PI*v,f=-cos(a),k0=k+.026*sin(y*2.44)+.014*sin(y*.764);
   const grain=sin(552*a+2.1*sin(k*.71+77*a))*.015+sin(871*a+sin(32*a+k)*3.1)*.014+(rng()-.5)*.048;
   const eyebrow=exp(-((k0-21.16)**2)/1.31);
   const b=border+.291*eyebrow+.021*sin(k*2.3)*head+.008*sin(861*v+4*k)+.006*sin(351*v-7*k);
   const saddle=fade(f,b-.036,b+.034)*(1-fade(k0,23.1,25.3));
   const throat=fade(k,10,14)*(1-fade(k,17,22))*(1-fade(f,-.44,.16));
   const nape=exp(-((k-15)**2)/2.44)*exp(-((f-.075)**2)/.156);
   const malar=.116-.078*(k-21.4);
   const lore=fade(k,20.82,21.99)*(1-fade(Math.abs(f-malar),.182,.323));
   const stroke=1.0+.011*Math.sin(a*183+7*k)+.016*Math.cos(a*661+10*k)+.033*(rng()-.5);
   const warm=fade(k,18,22)*(1-fade(f,.20,.61));
   const orbital=exp(-((k-21.23)**2)/1.66-((f-.156)**2)/.092);
   const c=1-.151*nape+grain-.021*throat-.057*exp(-((k-8.15)**2)/17)*(1-fade(f,-.84,.53));
   const rr=218+22*cheek-48*tail+4*warm-143*lore*stroke-113*orbital;
   const gg=218+17*cheek-42*tail-3*warm-130*lore*stroke-116*orbital;
   const bb=210+10*cheek-29*tail-22*warm-103*lore*stroke-109*orbital;
   const s=1+grain*3.7+.16*f-.22*head;
   const i=4*(y*w+x);
   pix[i]=Math.min(255,lerp(rr*c,28*s,saddle));
   pix[i+1]=Math.min(255,lerp(gg*c,39*s,saddle));
   pix[i+2]=Math.min(255,lerp(bb*c,53*s,saddle));
   pix[i+3]=255;
  }
 }
 // Short curving barbs are painted in skin coordinates. Their density follows
 // the bridge of the neck; close-up softness does not rely on postprocessing.
 for(let i=0;i<85000;i++){
  const x0=Math.floor(w*(.05+.918*rng())),y0=Math.floor(h*rng());
  const a=2*PI*y0/h,f=-cos(a),k=x0*rows/w;
  const ht=fade(k,14,21);
  const slope=sin(a)*(.13+.43*ht+.12*cos(.51*k))+.14*(rng()-.5);
  const size=7+Math.floor((11+14*ht)*rng()),light=(rng()-.47)*(.238+.129*ht);
  for(let j=0;j<size;j++){
   const t=j/size,y=y0+Math.round(j*slope+1.7*sin(PI*t)*sin(a));
   if(y<0||y>=h)continue;
   const q=((y*w+x0-j)*4);
   for(let channel=0;channel<3;channel++){
    const value=pix[q+channel];
    pix[q+channel]=Math.min(255,Math.round(value*(1+light*sin(PI*t)*.62)));
   }
  }
 }
 const map=new T.DataTexture(pix,w,h);
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=T.LinearMipMapLinearFilter;map.anisotropy=4;map.needsUpdate=true;
 return map;
}
const adultMap=skin();
const ring=Array.from({length:sides+1},(_,i)=>[-sin(2*PI*i/sides),.5-.5*cos(2*PI*i/sides)]);
const orient=(p:T.Vector3,head:T.Group)=>p.applyQuaternion(head.quaternion).add(head.position);
const base=surface(seg,sides,(u,v)=>{
 const f=-cos(v*2*PI),k=u*rows;
 const shade=.87+.13*fade(f,-.88,.24)-.153*exp(-((k-10)**2)/9-((f-.086)**2)/.26);
 return [V(u,v,0),C(0xffffff).multiplyScalar(shade)];
});
export function mantle(parent:T.Group,head:T.Group,grain:T.Texture,map:T.Texture=adultMap,detailed=false){
 const g=base.clone(),pos=g.getAttribute('position') as T.BufferAttribute;
 pos.setUsage(T.DynamicDrawUsage);
 const refined=detailed?adultMantleFinish(adultMap):null;
 const cloth=new T.MeshStandardMaterial({map:refined?.albedo??map,roughness:refined?1:.86,vertexColors:true,
  bumpMap:refined?.structure??grain,bumpScale:refined?.012:.008,roughnessMap:refined?.structure??null});
 const coat=new T.Mesh(g,cloth);coat.name='Continuous folded throat, crown, back & wedge';coat.frustumCulled=false;parent.add(coat);
 return (extension:number,stretch:number,puff:number,bodyY:number,up:number,matrix:T.Matrix4,gular=0,shoulderTip=0,carry?:T.Matrix4)=>{
  const n=extension;
  const fixed=(z:number,y:number)=>V(0,.786+(y-.786)*(1-.037*stretch-.16*puff)+bodyY,z*(1+.086*stretch+puff*.22));
  const width=(r:number)=>V(r*(1+puff*.35-.074*stretch),0,0);
  const rail=back.map(([z,h,q,b,w])=>[...fixed(z,h).applyMatrix4(matrix).toArray(),...fixed(q,b).applyMatrix4(matrix).toArray(),...width(w).toArray()]);
  // Preserve tangent continuity where the raised breast meets the nape.
  rail[9][5]-=.007*up;rail[10][5]-=.036*up;rail[10][6]-=.011*up;
  const neutral=V(0,1.146+.413*n+bodyY,.537+.666*n);
  const rotation=V(1,0,0).applyQuaternion(head.quaternion);
  const drift=head.position.clone().sub(neutral).add(V(0,-.451*up,.361*up));
  bridge.forEach((r,i)=>{
   const t=(i+1)/7,k=fade(t,0,1);
   const [z,y,q,b,w]=r.map((x,j)=>lerp(x,raised[i][j],n));
   const place=(a:number,d:number,offset:number)=>{
    const p=fixed(a,d).lerp(V(0,d+bodyY,a),k).addScaledVector(drift,k);
    const l=V(0,d+bodyY-neutral.y,a-neutral.z);
    const j=perched[i];
    const sit=V(0,j[offset+1]+bodyY+.413*k*n,j[offset]+.666*k*n).addScaledVector(drift,k);
    return p.lerp(sit,up).addScaledVector(l.clone().applyQuaternion(head.quaternion).sub(l),k*k);
   };
   const rw=lerp(w,perched[i][4],up);
   const radius=width(rw).lerp(rotation.clone().multiplyScalar(rw),k);
   rail.push([...place(z,y,0).toArray(),...place(q,b,2).toArray(),...radius.toArray()]);
  });
  for(const [index,[z,y,q,b,w]] of skull.entries()){
   const a=orient(V(0,y,z),head),d=orient(V(0,b+[.013,.002,.001,0][Math.min(3,index)]*n,q-[.131,.097,.065,.049,.028][Math.min(4,index)]*n),head);
   rail.push([...a.toArray(),...d.toArray(),...rotation.clone().multiplyScalar(w-n*[.022,.011,.003,0][Math.min(index,3)]).toArray()]);
  }
  // The juvenile's shoulder can move over its unchanged gaze. In that
  // shape the last back ribs overtake the first neck ribs. Recurve the
  // nape rail between the two real surfaces instead of letting an S fold
  // lay one run of plumage over another. No alteration to the fixed skull
  // or to the belly rail where the proximal leg cover attaches.
  if(shoulderTip>0){
   const start=9,end=17,span=end-start,amount=fade(shoulderTip,.005,.09);
   for(const col of [1,2]){
    const a=rail[start][col],b=rail[end][col],d=b-a;
    if(d<.001)continue;
    const left=Math.min(col===2?2.65:1.72,Math.max(0,(a-rail[start-1][col])*span/d));
    const right=Math.min(1.35,Math.max(0,(rail[end+1][col]-b)*span/d));
    for(let i=start+1;i<end;i++){
     const t=(i-start)/span,t2=t*t,t3=t*t2;
     const fair=a+d*(-2*t3+3*t2+left*(t3-2*t2+t)+right*(t3-t2));
     rail[i][col]=lerp(rail[i][col],fair,amount);
    }
   }
  }
  // At high upright extension, the rotated bridge can protrude in front
  // of the first skull ribs and then double back, giving a specular-looking
  // white seam and an actual gular spur. Bridge across that handoff with
  // matching end tangents. Leave the dorsal rail and the locked tuck/strike
  // profiles (low neck extension or low upright) alone.
  const collar=fade(n,.10,.38)*fade(up,.40,.74);
  const first=14,last=19,span=last-first;
  const fair=(column:number,t:number)=>{
   const a=rail[first][column],b=rail[last][column];
   const da=.5*span*(rail[first+1][column]-rail[first-1][column]);
   const db=.5*span*(rail[last+1][column]-rail[last-1][column]);
   const t2=t*t,t3=t2*t;
   return (2*t3-3*t2+1)*a+(t3-2*t2+t)*da+
    (-2*t3+3*t2)*b+(t3-t2)*db;
  };
  // Fair the underside of the tucked bird inward from throat to belly.
  // Broad, overlapping smoothstep envelopes avoid a separate gular notch.
  const tuck=(1-fade(n,.11,.72))*(1-fade(up,.06,.82));
  const wave=sin(PI*gular)**1.3;
  const gularCenter=lerp(20.28,11.92,gular);
  for(let i=0;i<=seg;i++){
   const [ax,ay,az,bx,by,bz,rx,ry,rz]=section(rail,i/seg);
   const rib=i*rows/seg;
   const blend=collar>0 && rib>first && rib<last;
   const f=(rib-first)/span;
   const dx=blend?collar*(fair(3,f)-bx):0;
   const dy=blend?collar*(fair(4,f)-by):0;
   const dz=blend?collar*(fair(5,f)-bz):0;
   const dw=blend?collar*(fair(6,f)-rx):0;
   const chestInset=.058*tuck*fade(rib,8.1,12.65)*(1-fade(rib,13.82,16.75));
   const bellyLift=.029*tuck*fade(rib,5.2,10.05)*(1-fade(rib,11.7,16.4));
   // Only the front/bottom rail takes the fish load; the crown, mouth
   // position, wing volume and legs do not pulse with the throat.
   const load=wave>0&&gular<1?.070*wave*exp(-((rib-gularCenter)**2)/1.92):0;
   const tail=1-fade(i/5,1,5);
   for(let j=0;j<=sides;j++){
    const [u,t]=ring[j];
    const flute=tail*cos(u*rx*PI*18);
    const ventral=(1-t)*(1-t);
    pos.setXYZ(i*(sides+1)+j,lerp(bx+dx,ax,t)+u*(rx+dw*(1-t)+load*.28*ventral),
     lerp(by+dy,ay,t)+u*ry+flute*.0026+ventral*(bellyLift-load*.72),
     lerp(bz+dz,az,t)+u*rz-flute*.0038-ventral*chestInset+load*ventral*.44);
   }
  }
  if(carry)pos.applyMatrix4(carry);
  pos.needsUpdate=true;g.computeVertexNormals();stitch(g,seg,sides);
 };
}
