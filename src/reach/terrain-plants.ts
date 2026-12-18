import * as T from 'three';
import {C,V,random} from '../loft';
import {bankAt} from './terrain-geo';
import {trees,rushes,type WillowSpec,type RushSpec} from '../feature/terrain-plants';
import {makeRiversideCrowns,type ReachTreeForm,type ReachTreeTier} from './terrain-crowns';
import type {Detail} from './terrain-sediment';

const {cos,sin,PI}=Math,{lerp}=T.MathUtils;

// Real stems on the two existing gravel bars. The downstream eyot is the
// isolated double silhouette around 1:59.90. Its ground/footprint is unchanged.
const SHOAL_STANDS= [
  [-65.70,-6.60,5.10,4.70,-1.11,'fan'],[-63.45,-5.59,4.70,3.61,-1.05,'upright'],
  [-61.40,-4.90,3.90,2.83,-1.02,'fan'],[-60.10,-4.52,3.60,1.27,-.73,'scrub'],
  [55.23,.28,3.00,3.31,1.84,'fan'],[57.90,-.05,3.40,2.72,.16,'upright'],[59.44,.35,2.63,1.56,.82,'scrub'],
] as const satisfies readonly (readonly [number,number,number,number,number,ReachTreeForm])[];
// A layered stand for the water-mouth close, not a uniform enlargement.
export const OUTLET_TREES=[
  [54.94,.78,6.18,1.34,'fan'],[57.83,.44,5.24,.48,'upright'],
  [59.48,.35,1.21,.82,'scrub'],[59.21,.72,.78,-.32,'scrub'],
] as const satisfies readonly (readonly [number,number,number,number,ReachTreeForm])[];
export const OUTLET_STAND_GATE=272;
const willows:WillowSpec[]=[
  [-37.27,12.95,8.8,.50,true],[-34.94,11.94,6.8,.37,true],[-31.69,12.04,7.05,.38,true],
  [-39.2,15.76,8.35,.49],[-42.1,19.33,9.42,.57],[-38.62,19.64,8.12,.50],
  [-40.56,13.65,8.46,.42],[-36.83,18.1,6.53,.42],[-33.44,15.7,7.55,.46],
  [-28.12,14.91,7.91,.49],[-26.7,17.75,7.08,.45],[-30.6,16.4,6.2,.41],
  [-15.80,20.94,4.38,.28],[-10.57,21.18,5.46,.27],
  [3.55,18.62,5.05,.31],[12.28,13.51,4.48,.24],[15.22,14.10,5.84,.36],[20.63,17.5,5.84,.32],
  [9.09,-13.11,4.70,.25],[12.98,-12.33,4.18,.26],[15.63,-12.85,5.49,.28],
  [24.49,-21.86,5.21,.37],[27.4,-21.28,4.11,.28],
  [32.95,-19.45,4.67,.28],[38.68,-20.6,5.84,.32],[41.9,-22.41,4.91,.32],
];
const reeds:RushSpec[]=[
  // Dappled roots, then sparse straw at the sand bar, not the same reed row.
  [-39.31,12.75,1.32,.67,14],[-37.2,11.68,.65,.67,16],[-35.2,11.23,.80,.45,13],
  [-34.25,10.83,.57,.34,8],[-32.24,11.34,.83,.49,10],[-30.84,10.98,.49,.57,10],
  [-28.27,11.9,.94,.41,10],[-26.70,13.58,.78,.61,14],
  [-22.75,13.39,.59,.44,8],[-20.62,13.34,.39,.64,12],[-19.08,13.81,.55,.58,13],
  [-18.26,15.02,.33,.41,7],[-21.68,21.23,1.13,.72,13],[-20.29,22.1,.88,.86,11],
  [-18.3,21.29,1.27,.53,13],[-16.95,21.38,1.20,.58,17],
  [-12.84,18.32,1.26,.94,17],[-8.92,16.55,.72,.84,15],[-4.18,15.71,1.66,.64,17],
  [2.71,15.58,1.34,.73,13],[6.71,13.65,1.4,.82,17],[8.84,12.27,1.05,.58,15],
  // The two damp ends of the old bridge still leave the foot and Y-branch channel.
  [8.70,4.50,.51,.35,8],[8.22,3.50,.34,.21,6],[9.02,5.45,.57,.26,10],
  [8.11,4.15,2.03,.32,27],[8.31,4.52,1.12,.23,27],
  [10.53,6.39,.71,.19,8],[12.31,5.08,.68,.34,10],[13.18,4.29,.38,.46,9],
  [12.19,2.91,.54,.31,6],
  // The south-facing cove reed screen and smaller dark water pockets.
  [15.72,-5.78,1.95,.35,26],[16.23,-5.96,.47,.39,13],[16.57,-5.67,.93,.45,12],[17.96,-5.17,1.48,.31,14],
  [18.22,-5.45,1.48,.41,16],[19.11,-5.82,1.56,.52,20],[19.87,-6.63,1.04,.47,14],
  [20.02,-7.32,1.09,.36,14],[20.10,-8.26,.67,.32,12],
  // The behind-the-reeds angle sees the young bird, not a second near-white
  // chest at the same screen point. The cove lens is on the other side.
  [17.66,-8.68,1.86,.33,32],[18.23,-8.64,1.87,.32,31],[18.62,-8.66,1.74,.31,29],
  [18.94,-8.60,1.64,.26,19],
  [15.18,-8.38,.88,.28,11],[13.58,-8.27,.67,.28,9],
  [18.61,-11.02,.64,.37,12],[17.3,-11.35,.52,.57,11],
  // Break the rushes at the episode's low camera sightlines; tall clumps on
  // the far shoulder and wind comb the lower, dark edges of the runnel.
  [22.37,-8.21,.93,.34,15],[22.84,-8.12,.53,.25,7],[25.82,-8.67,.98,.56,14],
  [29.17,-9.40,.39,.61,9],[30.81,-9.52,1.10,.53,16],
  [31.31,-9.73,.45,.32,9],[35.58,-10.08,.64,.42,11],[36.87,-10.77,.96,.42,14],
  [23.08,-10.31,.22,.24,6],[27.03,-10.77,.37,.43,13],
  [27.36,-12.72,.58,.27,13],[29.96,-11.47,.30,.34,10],[32.43,-12.14,.41,.29,11],
  [31.37,-12.40,1.57,.22,18],[31.62,-12.42,1.73,.25,25],[31.88,-12.43,1.68,.22,19],
  [35.63,-12.91,.32,.43,11],[37.67,-13.88,.65,.49,11],[38.21,-14.03,.73,.44,11],
  [40.43,-19.01,1.31,.54,14],[42.04,-20.60,1.36,.50,13],[44.52,-23.48,1.22,.42,12],
];

function timberPanel(){
  const p:number[]=[],c:number[]=[],faces:number[]=[];
  const node=(q:T.Vector3,t:T.Color)=>{
    const i=p.length/3;p.push(q.x,q.y,q.z);c.push(t.r,t.g,t.b);return i;
  };
  function finish(name:string){
    if(!p.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.setIndex(faces);g.computeVertexNormals();
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name=name;
    return mesh;
  }
  return {node,faces,finish};
}

// Stand footprints, groves and real gaps stay authored in world space.
// Static region budgets avoid LOD popping on either side of the waterline.
function woodland(group:T.Group,ground:(x:number,z:number)=>number,detail:Detail){
  const placements=random(7165),spread=(a:number,b:number)=>lerp(a,b,placements());
  const growth=random(100134),r=(a:number,b:number)=>lerp(a,b,growth());
  const {node,faces,finish:finishLegacy}=timberPanel();
  const rooted=makeRiversideCrowns(node,faces);
  const stalkBackdrop=makeRiversideCrowns(node,faces);
  const behindWillows=makeRiversideCrowns(node,faces);
  const fields=new Map<string,{wood:ReturnType<typeof timberPanel>; crowns:ReturnType<typeof makeRiversideCrowns>}>();
  function arbor(x:number,z:number,label?:string){
    const name=label??((z<0?'North ':'South ')+(x< -42?'upper reach':x< -14?'west loop':x<22?'central reach':x<48?'outflow':'horizon'));
    let patch=fields.get(name);
    if(!patch){
      const wood=timberPanel();patch={wood,crowns:makeRiversideCrowns(wood.node,wood.faces)};fields.set(name,patch);
    }
    return patch.crowns;
  }
  function branch(a:T.Vector3,b:T.Vector3,r0:number,r1:number,tint:T.Color,visible=true){
    if(!visible){
      // The approved hero patches still use this same structural sequence.
      for(let i=0;i<14;i++)growth();
      return;
    }
    const axis=b.clone().sub(a).normalize(),u=V(-axis.y,axis.x,.07).normalize(),v=axis.clone().cross(u);
    const n=7;
    let k=0;
    const ends=[[a,r0],[b,r1]] as const;
    for(let i=0;i<ends.length;i++){
      const [p,w]=ends[i];
      for(let j=0;j<n;j++){
        const t=j*2*PI/n;
        const index=node(p.clone().addScaledVector(u,w*cos(t)).addScaledVector(v,w*sin(t)),tint.clone().multiplyScalar(r(.71,1.02)));
        if(i===0&&j===0)k=index;
      }
    }
    for(let j=0;j<n;j++){
      const w=(j+1)%n;faces.push(k+j,k+w+n,k+j+n,k+j,k+w,k+w+n);
    }
  }
  const sprayQuantity=(scale:number)=>scale>5.0?47:36;
  function stand(x:number,z:number,scale:number,wet:boolean,islet?:{h:number;exposure:number;form:ReachTreeForm}){
    const y=ground(x,z);
    if(y<.18)return;
    const base=V(x,y-.10,z),shin=V(x+r(-.046,.047)*scale,y+.26*scale,z+r(-.038,.042)*scale);
    const twig=V(x+r(-.106,.109)*scale,y+.54*scale,z+r(-.095,.146)*scale);
    const apex=twig.clone().add(V(r(-.15,.15)*scale,.16*scale,r(-.14,.13)*scale));
    const trunk=C(wet?0x454b44:0x514837),leaves=C(wet?0x3e584d:0x52623e).lerp(C(wet?0x788169:0x7c7a57),r(.06,.95));
    // Physical north-bank belt seen on the open-water approach. The same
    // crowns remain present outside the shot and in the actual reflector.
    const bankCrown=detail==='art'&&wet&&x> -17.5&&x<43.25&&z> -40.2&&z< -13.3;
    // Opposite the stalk camera, two small groups are visible between its
    // left edge and the bill at 217s. Leave the flood fan and its gap clear.
    const billBackdrop=detail==='art'&&!wet&&(
      (x>31.20&&x<34.63&&z>24.84&&z<32.97)||
      (x>39.82&&x<47.35&&z>22.75&&z<31.05));
    const willowBackdrop=detail==='art'&&!wet&&(
      (x>3.15&&x<20.54&&z>18.15&&z<30.02)||
      (x> -4.95&&x<3.20&&z>28.85&&z<37.75));
    const crownBuilder=bankCrown?rooted:billBackdrop?stalkBackdrop:willowBackdrop?behindWillows:null;
    if(!crownBuilder){
      const waterSide=Math.abs(z-bankAt(z>=0,x));
      const tier:ReachTreeTier=detail!=='art'?'survey':islet?'islet':
        (x<48&&x> -50&&waterSide<8.45)?'bank':'distant';
      arbor(x,z,islet?(x>0?'Downstream gravel eyot':'Upstream flood bar'):undefined).addTree({
        x,z,ground,wet,tier,height:islet?.h??scale,
        form:islet?.form,exposure:islet?.exposure,
      });
    }
    function keepEstablishedStandSeed(size:number){
      // Keep the previous structure, fork and tone RNG for the exact hero
      // silhouettes. None of the former unsupported leaf meshes is emitted.
      for(let i=0;i<sprayQuantity(size)*9;i++)growth();
    }
    branch(base,shin,scale*.036,scale*.029,trunk,!!crownBuilder);
    branch(shin,twig,scale*.029,scale*.020,trunk,!!crownBuilder);
    branch(twig,apex,scale*.021,scale*.008,trunk,!!crownBuilder);
    const count=detail==='art'?(wet?8:7):5;
    const asym=r(.75,1.25),phase=r(-PI,PI);
    for(let i=0;i<count;i++){
      const a=i*2.42+phase+r(-.22,.28),extension=(i===0?.04:r(.18,.33))*scale*asym;
      const t=apex.clone().add(V(extension*sin(a),scale*r(-.19,.18),extension*cos(a)/asym));
      const fork=twig.clone().lerp(shin,r(.02,.52)).lerp(t,r(.24,.44));
      branch(twig,fork,.023*scale,.016*scale,trunk,!!crownBuilder);
      branch(fork,t,.015*scale,.005*scale,trunk,!!crownBuilder);
      const wide=scale*r(wet?.17:.14,wet?.29:.31),height=scale*r(.10,.24);
      const leaf=leaves.clone().multiplyScalar(r(.75,1.14));
      crownBuilder?.addCrown({hub:t,width:wide,height,angle:a,leaves:leaf,timber:trunk});
      if(detail==='art')keepEstablishedStandSeed(scale);
    }
    if(detail==='art'&&r(0,1)<.47){
      const foot=V(x+r(-1.33,1.8),y+.32*scale,z+r(-.9,.9));
      const t=leaves.clone().multiplyScalar(r(.83,1.11));
      crownBuilder?.addCrown({hub:foot,width:scale*.21,height:scale*.14,angle:phase,leaves:t,timber:trunk,low:true,
        support:shin.clone().lerp(twig,.24)});
      keepEstablishedStandSeed(scale*.62);
    }
  }
  const groups=[
    // x, side (1=south), landing depth, reach width, count, height range
    [-45,1,10,18,28,4.8,8.9],[-22,1,8.5,15,28,2.9,6.0],[-7,1,17,19,24,4.1,6.6],[10,1,10.8,17,22,3.8,6.7],
    [27,1,10.5,15,24,4.3,7.5],[48,1,7.1,18,30,3.4,7.6],[67,1,12.5,17,32,4.8,8.6],
    [-67,-1,9.7,22,34,3.4,8.2],[-44,-1,7.2,19,29,3.7,7.8],[-24,-1,7.9,19,29,4.4,7.1],
    [-5,-1,5.3,20,31,3.4,7.7],[10,-1,10,10,20,3.8,7.1],[27,-1,18.7,15,25,4.2,8.1],
    [45,-1,8.1,20,35,3.6,7.4],[65,-1,10.9,22,36,4.1,8.5],[83,-1,14,18,28,4.4,8.1],
  ] as const;
  for(const [cx,side,off,spread,n,a,b] of groups){
    for(let i=0;i<(detail==='art'?n:Math.floor(n*.6));i++){
      const x=cx+(placements()-.5)*spread,z=bankAt(side===1,x)+side*(off+(placements()-.41)*9.43);
      const height=lerp(a,b,placements());
      // An oblique low view passes the north wash, not through a tree line.
      // This is an actual break in this stand, not a camera visibility toggle.
      if(side===-1&&x>18.0&&x<41.2&&z>-22.7)continue;
      // Two different-width openings to the flood fan on the opposite bank.
      // Leave a deeper layer behind one opening and a real gap to dusk in the other.
      if(side===1&&((x>21.62&&x<25.85&&z<32.81)||(x>27.12&&x<31.36&&z<39.72)))continue;
      if(sin(x*.86+.43*z)*.58+sin(z*1.03-.33*x)*.44>.69)continue;
      stand(x,z,height,side===-1);
    }
  }
  // A broken undergrowth pair beneath each depth-changing bank. No low
  // trees near the camera corridor or inside the root flats.
  for(let i=0;i<(detail==='art'?98:46);i++){
    const south=i<72,x=south?spread(-49,20):spread(-22,11);
    const z=bankAt(south,x)+(south?1:-1)*spread(2.6,8.2);
    if(!south&&z>-15.1)continue;
    if(south&&x>-27.1&&x<-24.0&&z<21)continue;
    if(south&&x>8.1&&x<13.1&&z<14.8)continue;
    stand(x,z,spread(1.25,2.9),!south);
  }
  for(const [x,z,seedScale,h,exposure,form] of SHOAL_STANDS)stand(x,z,seedScale,true,{h,exposure,form});
  stand(26.02,bankAt(true,26.02)+4.32,3.75,true);
  const logAt=(x:number,d:number,y:number)=>{
    const z=bankAt(true,x)+d;return V(x,ground(x,z)+y,z);
  };
  const a=logAt(26.84,1.70,.20),b=logAt(28.21,.91,.156),c=logAt(29.40,1.11,.102);
  const oldWood=C(0x514e43);
  branch(a,b,.23,.171,oldWood);branch(b,c,.175,.10,oldWood);
  branch(b,logAt(28.80,1.97,.44),.11,.04,oldWood);
  branch(a,logAt(26.69,2.31,.52),.13,.048,oldWood);
  const m=finishLegacy('Reviewed riverside boughs · rooted timber');
  if(m)group.add(m);
  const canopy=rooted.finish();if(canopy)group.add(canopy);
  const backdrop=stalkBackdrop.finish('South bank stalk backdrop · branch-supported crowns');
  if(backdrop)group.add(backdrop);
  const willowScreen=behindWillows.finish('South bank behind willows · branch-supported crowns');
  if(willowScreen)group.add(willowScreen);
  const downstream:T.Mesh[]=[];
  for(const [name,patch] of fields){
    const b=patch.wood.finish(name+' · rooted timber'),c=patch.crowns.finish(name+' · attached foliage');
    if(b)group.add(b);if(c)group.add(c);
    if(name==='Downstream gravel eyot'){if(b)downstream.push(b);if(c)downstream.push(c);}
  }
  return downstream;
}

export function plantReach(group:T.Group,groundY:(x:number,z:number)=>number,detail:Detail,outletScale=false){
  const sites=detail==='art'?willows:willows.map(([x,z,h,r,,gate])=>[x,z,h,r,false,gate] as WillowSpec);
  const willowAt=trees(group,sites,groundY);
  const waterPlants=detail==='art'?[...reeds]:reeds.map(([x,z,h,r,n])=>[x,z,h,r,Math.max(3,Math.round(n*.51))] as RushSpec);
  if(detail==='art'){
    const rnd=random(55991),r=(a:number,b:number)=>lerp(a,b,rnd());
    for(let i=0;i<340;i++){
      const stretch=i<146,south=stretch||i<220,x=stretch?r(-46,-28):south?r(-12,18):r(21,39);
      const z=bankAt(south,x)+(south?1:-1)*(stretch?r(.50,3.73):south?r(.52,1.87):r(.24,.91));
      const root=groundY(x,z);
      if(root<.056||(!south&&root>.22))continue;
      if(Math.hypot((x+33)/1.7,(z-10.5)/1.4)<1)continue;
      if(!south&&sin(x*1.82+.7)+.73*sin(x*.67+1.7)<.12)continue;
      waterPlants.push([x,z,stretch?r(.11,.38):r(.12,.30),r(.09,.35),3+Math.floor(rnd()*3)]);
    }
  }
  const reedAt=rushes(group,groundY,waterPlants,true);
  const before=woodland(group,groundY,detail);
  const after:T.Mesh[]=[];
  if(outletScale&&detail==='art'){
    const wood=timberPanel(),canopy=makeRiversideCrowns(wood.node,wood.faces);
    for(const [x,z,height,exposure,form] of OUTLET_TREES){
      if(groundY(x,z)<.18)throw Error('Outlet tree root must reach gravel.');
      canopy.addTree({x,z,height,exposure,form,tier:'islet',wet:true,ground:groundY});
    }
    for(const o of [wood.finish('Outlet scale · rooted timber'),canopy.finish('Outlet scale · attached foliage')]){
      if(o){o.visible=false;group.add(o);after.push(o);}
    }
  }
  function useOutlet(t:number,enabled=true){
    const selected=enabled&&after.length>0&&t>=OUTLET_STAND_GATE;
    for(const o of before)o.visible=!selected;
    for(const o of after)o.visible=selected;
  }
  const casters=group.children.filter(o=>o.name==='Willow grove · rooted timber') as T.Mesh[];
  return {casters,useOutlet,update:(time:number)=>{willowAt(time);reedAt(time);}};
}
