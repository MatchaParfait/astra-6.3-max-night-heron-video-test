import * as T from 'three';
import {C,V,surface,section} from '../loft';
import {ease} from '../pose';

const TAU=Math.PI*2;
type Pose=ReturnType<typeof import('./egret-liftoff-motion').egretMotion>;
const featherWhite=C(0xfffdf6),underside=C(0xd0dce2);
const {lerp}=T.MathUtils;

export function bindFlightWings(root:T.Group){
 const closed=root.getObjectByName('Folded wings · scapulars / coverts / primaries') as T.Mesh;
 const material=(closed.material as T.MeshPhysicalMaterial).clone();
 // Continuous matte vane at this middle-distance lens. Sparse broad
 // ridges read as feathers without resolving every overlapping sliver
 // as an aliased bright wire every time the wing turns against the sun.
 material.normalScale.set(.22,.22);
 material.specularIntensity=.095;
 material.emissive.setHex(0x83919e);material.emissiveIntensity=.12;
 const before={pos:closed.position.clone(),scale:closed.scale.clone()};
 const sides=[-1,1].map(side=>{
  const mirror=new T.Group(),wing=new T.Group(),fore=new T.Group(),hand=new T.Group();
  wing.name=side===-1?'Egret · near wing':'Egret · far wing';
  mirror.position.set(side*26,244,24);mirror.scale.x=side;
  fore.position.set(101,-4,-24);hand.position.set(94,2,11);
  root.add(mirror);mirror.add(wing);wing.add(fore);fore.add(hand);
  const skin=(name:string,anchor:T.Group,rows:number[][],tip:boolean,phase:number)=>{
   const g=surface(tip?128:96,72,(u,v)=>{
    const [x,y,front,rear,depth]=section(rows,u),a=v*TAU,ray=Math.sin(a),chord=(1+Math.cos(a))*.5;
    const aft=1-ease(chord,.045,.22),top=.5+.5*ray;
    const ranks=tip?8:9,vein=Math.cos(TAU*(ranks*u+.44*chord)+phase);
    // The primaries remain a whole, rounded fan. Short shallow fingers
    // separate only along the outer edge, never as a serrated saw.
    const notches=(tip?4.30:2.0)*aft*ease(u,.09,.30)*(1-ease(u,.89,.99))*
     Math.pow(.5+.5*vein,2.45);
    const z=lerp(rear+notches,front,chord);
    const sweep=2.7*Math.sin(chord*Math.PI)*Math.sin(u*Math.PI);
    const seam=1-ease(Math.abs(vein-1),.06,.47);
    const layer=Math.sin(TAU*(2.40*chord-.19*u)+.36*Math.sin(13*u+phase));
    const rib=ray*(depth+.84*seam*(1-.82*aft)+.42*Math.max(0,layer)*(1-aft));
    const shade=.985-.028*seam*(1-.57*top)*(1-.56*aft)-.025*Math.pow(Math.abs(layer),5)+.010*Math.sin(55*u+23*v);
    return [V(x,y+rib+sweep,z),underside.clone().lerp(featherWhite,.68+.27*top+.045*chord).multiplyScalar(shade)];
   },true);
   const shape=new T.Mesh(g,material);shape.name=name;shape.castShadow=shape.receiveShadow=true;anchor.add(shape);
   return shape;
  };
  const inner=[[0,0,41,-55,12],[29,-2,44,-81,10],[65,-3,25,-89,8],[109,-4,19,-84,6.1]];
  const lower=[[0,0,20,-88,7.4],[30,1,23,-97,6.1],[68,1,28,-91,5],[104,2,28,-73,4]];
  const end=[[0,0,30,-79,4.2],[37,-1,32,-92,4.4],[78,-4,25,-82,3.9],[117,-7,8,-69,3.1],
   [147,-12,-15,-56,2.1],[166,-17,-37,-50,1.15],[172,-20,-48,-50,.34]];
  skin('Wing shoulder · staggered coverts',wing,inner,false,2.24);
  skin('Feathered forearm · rounded secondaries',fore,lower,false,.95);
  skin('Hand · wide soft white primaries',hand,end,true,1.29);
  return {wing,fore,hand,side};
 });
 function pose(p:Pose){
  const open=p.deploy;
  closed.visible=open<.98;
  // The mating scapular patch retreats into the mantle as the real
  // wing opens. Do not leave a second folded wing floating at the joint.
  closed.scale.copy(before.scale).multiply(V(1-.20*open,1-.05*open,1-.14*open));
  closed.position.copy(before.pos).add(V(0,9*open,-9*open));
  for(const {side,wing,fore,hand} of sides){
   const lag=side===-1?.013:0,a=p.wing(lag),b=p.wing(.045+lag),c=p.wing(.082+lag);
   wing.visible=open>.018;
   wing.rotation.set(.02+.17*open*a,lerp(1.27,-.16,open),open*a,'YZX');
   fore.rotation.set(.02-.17*b,lerp(-2.26,.17,open),open*(.25*b-.22*a),'YZX');
   hand.rotation.set(-.04-.08*c,lerp(2.24,.14+.09*p.air,open),open*(.30*c-.20*b),'YZX');
  }
 }
 function reset(){
  closed.visible=true;closed.scale.copy(before.scale);closed.position.copy(before.pos);
  for(const {wing} of sides)wing.visible=false;
 }
 reset();return {pose,reset,sides};
}
