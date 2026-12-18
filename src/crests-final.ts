import * as T from 'three';
import { C, V, surface } from './loft';

// The art sits in rigid skull space: +Y up, +Z towards the beak.
// One shared attachment pad at the back of the crown; no body meshes are duplicated.
type Pt = readonly [side:number, up:number, forward:number];
type Plume = { readonly root:Pt; readonly width:number; readonly roll:number; readonly through:readonly Pt[] };
type Crest = { readonly title:string; readonly turn:number; readonly feathers:readonly Plume[] };
const curve=(root:Pt,width:number,roll:number,through:readonly Pt[]):Plume=>({root,width,roll,through});

const heart=(s:number):Plume=>{
 const p=(r:number,y:number,z=0):Pt=>[.53*r*s+.011*s,y,-.246+.848*r*s+z];
 // Each lobe is a separate living feather, with an open and slightly
 // off-centre notch. Cant the plane so it is readable from two views.
 return curve([.015*s,.131,-.125],s<0?.0123:.0114,s*.29,[
  p(.019,.178,.087),p(.048,.234,.052),p(.098,.293,.019),p(.156,.359),p(.181,.413+.013*s),
  p(.156,.454+.014*s),p(.105,.465+.016*s),p(.050,.441+.017*s),p(.0125,.404+.017*s),
 ]);
};
const looks:readonly Crest[]=[
 {
  title:'双白',turn:.56,feathers:[
   curve([-.028,.130,-.122],.0075,-.26,[
    [-.037,.161,-.180],[-.063,.187,-.287],[-.080,.195,-.469],[-.101,.175,-.712],[-.128,.140,-.910],[-.158,.108,-1.052]
   ]),
   curve([.025,.134,-.122],.0069,.30,[
    [.033,.165,-.185],[.046,.183,-.280],[.057,.211,-.485],[.080,.213,-.749],[.101,.198,-.977],[.129,.180,-1.138]
   ])
  ]
 },
 {
  title:'独弯',turn:.14,feathers:[
   curve([.003,.132,-.125],.013,.46,[
    [.014,.178,-.169],[.029,.239,-.245],[.048,.332,-.362],[.073,.389,-.483],
    [.087,.379,-.570],[.100,.332,-.647],[.126,.275,-.699]
   ])
  ]
 },
 { title:'心形',turn:.032,feathers:[heart(-1),heart(1)] },
 {
  title:'三梳',turn:.19,feathers:[
   curve([-.038,.128,-.125],.0108,-.25,[
    [-.055,.175,-.174],[-.078,.226,-.257],[-.121,.275,-.412],[-.166,.283,-.570],[-.208,.246,-.746]
   ]),
   curve([.001,.132,-.126],.0124,.21,[
    [.001,.185,-.176],[.011,.256,-.262],[.020,.347,-.393],[.013,.404,-.538],[-.005,.435,-.667]
   ]),
   curve([.037,.128,-.124],.0097,.23,[
    [.055,.173,-.157],[.089,.242,-.225],[.133,.359,-.304],[.175,.461,-.387],[.231,.511,-.497]
   ])
  ]
 },
 {
  title:'回钩',turn:.14,feathers:[
   curve([-.019,.131,-.126],.0141,.17,[
    [-.030,.177,-.169],[-.045,.224,-.246],[-.071,.289,-.377],[-.088,.391,-.483],[-.057,.485,-.474],
    [.010,.530,-.406],[.049,.520,-.334],[.073,.458,-.295],[.104,.413,-.337],[.138,.412,-.391]
   ])
  ]
 }
];
export const CREST_NAMES:readonly string[]=looks.map(look=>look.title);
export const CREST_GROUP='Nape Plumes';
export const CREST_LENGTH_STEPS=66;
export const CREST_CROSS_STEPS=14;

const pearl=new T.MeshStandardMaterial({
 vertexColors:true,roughness:.73,side:T.DoubleSide,
 emissive:0xa8b7aa,emissiveIntensity:.096,
});
const smooth=T.MathUtils.smoothstep;
function geometry(f:Plume){
 const root=V(...f.root);
 const path = new T.CatmullRomCurve3([V(...f.root),...f.through.map(p=>V(...p))].map(p=>p.sub(root)),false,'centripetal');
 path.arcLengthDivisions=320;
 const frames=path.computeFrenetFrames(CREST_LENGTH_STEPS,false);
 return surface(CREST_LENGTH_STEPS,CREST_CROSS_STEPS,(u,v)=>{
  const i=Math.round(u*CREST_LENGTH_STEPS),a=-(2*Math.PI)*v;
  // A narrow, rolled vane with an edge and a keel, not an equally
  // thick wire. Width peaks close to the nape, then tapers to a point.
  const radial=f.width*(.37+.78*smooth(u,.015,.26))*(1-.42*u)*(1-.975*smooth(u,.60,1));
  const roll=f.roll+.21*Math.sin(Math.PI*u)-.13*u;
  const x=Math.cos(a),y=Math.sin(a);
  const wide=frames.normals[i].clone().multiplyScalar(Math.cos(roll)).addScaledVector(frames.binormals[i],Math.sin(roll));
  const depth=frames.binormals[i].clone().multiplyScalar(Math.cos(roll)).addScaledVector(frames.normals[i],-Math.sin(roll));
  const p=path.getPointAt(u).addScaledVector(wide,radial*x).addScaledVector(depth,radial*(y*.63-.11*x*x));
  const c=C(0xc3cfc8).lerp(C(0xf7f4e2),smooth(u,.015,.22));
  c.lerp(C(0xcdcfd1),.13*smooth(u,.72,1));
  const ridge=Math.exp(-x*x*20);
  c.multiplyScalar(1+.073*y-.057*x*x+.036*ridge+.014*Math.sin(91*u-5*x));
  return [p,c];
 },true);
}
const meshes=looks.map(look=>look.feathers.map(geometry));
export function addCrests(head:T.Group,id:number){
 const look=looks[id]??looks[0],geos=meshes[id]??meshes[0];
 const cluster=new T.Group();cluster.name=CREST_GROUP;head.add(cluster);
 const models=look.feathers.map((feather,i)=>{
  const mesh=new T.Mesh(geos[i],pearl);
  mesh.name=look.title+' / '+(i+1);
  mesh.position.set(...feather.root);
  cluster.add(mesh);
  return mesh;
 });
 return (pitch:number,neck:number,upright:number)=>{
  // This only compensates pose, not time: the wire pivots around the
  // fixed feather root inside the skull, even during a beak-down pitch.
  const amount=pitch*(pitch<0?.91:.44)+.049*neck+look.turn*upright;
  for(const mesh of models)mesh.rotation.x=-amount;
 };
}
