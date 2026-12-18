import * as T from 'three';
import {C,V,random} from '../loft';
import {bankAt} from './terrain-geo';
import {trees,rushes,type WillowSpec,type RushSpec} from '../feature/terrain-plants';
import {makeRiversideCrowns} from './terrain-crowns';
import type {Detail} from './terrain-sediment';

const {cos,sin,PI}=Math,{lerp}=T.MathUtils;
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

// Multi-part canopy at distances where leaves subtend less than one pixel.
// Each connected trunk and group of leaf masses sits on the near slope or
// a separate far terrace; these are geometry, not a sky texture or strip.
function woodland(group:T.Group,ground:(x:number,z:number)=>number,detail:Detail){
  const placements=random(7165),spread=(a:number,b:number)=>lerp(a,b,placements());
  const growth=random(100134),r=(a:number,b:number)=>lerp(a,b,growth());
  const positions:number[]=[],tone:number[]=[],faces:number[]=[];
  function node(p:T.Vector3,c:T.Color){
    const i=positions.length/3;positions.push(...p.toArray());tone.push(c.r,c.g,c.b);return i;
  }
  const rooted=makeRiversideCrowns(node,faces);
  const stalkBackdrop=makeRiversideCrowns(node,faces);
  const behindWillows=makeRiversideCrowns(node,faces);
  function branch(a:T.Vector3,b:T.Vector3,r0:number,r1:number,tint:T.Color){
    const axis=b.clone().sub(a).normalize(),u=V(-axis.y,axis.x,.07).normalize(),v=axis.clone().cross(u);
    const k=positions.length/3,n=7;
    for(const [p,w] of [[a,r0],[b,r1]] as const){
      for(let j=0;j<n;j++){
        const t=j*2*PI/n;
        node(p.clone().addScaledVector(u,w*cos(t)).addScaledVector(v,w*sin(t)),tint.clone().multiplyScalar(r(.71,1.02)));
      }
    }
    for(let j=0;j<n;j++){
      const w=(j+1)%n;faces.push(k+j,k+w+n,k+j+n,k+j,k+w,k+w+n);
    }
  }
  function lobe(q:T.Vector3,w:number,h:number,dx:number,dz:number,phase:number,tint:T.Color){
    const k=positions.length/3,n=detail==='art'?9:8,m=detail==='art'?5:4;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const a=(i%n)*2*PI/n,b=j*PI/m,ring=sin(b),e=.76+.17*sin(3*a+phase+b*2)+.13*cos(5*a+phase-b);
      const shadow=.64+.32*(1+cos(b))*.5+.17*sin(i*.68+b*1.25)**2;
      const p=q.clone().add(V(ring*w*cos(a)*e+dx*cos(b),h*cos(b)*(1+.132*sin(a+b))+h*.09*ring*sin(4*a),
        ring*w*.84*sin(a)*e+dz*cos(b)));
      const index=node(p,tint.clone().multiplyScalar(shadow));
      if(i&&j){const v=index-(n+1);faces.push(v-1,index-1,v,index-1,index,v);}
    }
  }
  const sprayQuantity=(scale:number)=>scale>5.0?47:36;
  function sprays(center:T.Vector3,w:number,h:number,scale:number,tint:T.Color,a:number){
    // Broken crown edge: many individually turned sprays, not a solid
    // spherical highlight. Leave slits with a darker leafy interior.
    const n=sprayQuantity(scale);
    for(let i=0;i<n;i++){
      const a0=i*2.39996+r(-.52,.52)+a,b=Math.acos(r(-.94,.98)),cap=r(.48,1.10);
      const d=V(sin(b)*cos(a0),cos(b),sin(b)*sin(a0));
      const q=center.clone().add(V(w*d.x*cap,h*d.y*cap,w*d.z*cap*.87));
      const front=V(cos(a0),r(-.22,.42),sin(a0)).normalize(),side=V(-front.z,r(-.79,.47),front.x).normalize();
      const span=r(.19,.45)*Math.pow(Math.max(1,scale*.30),.37),half=r(.048,.141);
      const tint0=tint.clone().multiplyScalar(r(.66,1.40));
      const k=node(q.clone().addScaledVector(front,-span*.46),tint0);
      node(q.clone().addScaledVector(side,-half),tint0.clone().multiplyScalar(.87));
      node(q.clone().addScaledVector(front,span*.62).add(V(0,r(-.052,.013),0)),tint0.clone().multiplyScalar(.90));
      node(q.clone().addScaledVector(side,half),tint0);
      node(q.clone().add(V(0,half*.26,0)),tint0.clone().multiplyScalar(1.09));
      faces.push(k,k+1,k+4,k+1,k+2,k+4,k+2,k+3,k+4,k+3,k,k+4);
    }
  }
  function stand(x:number,z:number,scale:number,wet:boolean){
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
    function keepEstablishedStandSeed(size:number){
      // The previous spray recipe took nine choices per blade. Keep the
      // structural stream so the next bough and neighbouring trees don't
      // get re-rolled by this leaf-only change.
      for(let i=0;i<sprayQuantity(size)*9;i++)growth();
    }
    branch(base,shin,scale*.036,scale*.029,trunk);branch(shin,twig,scale*.029,scale*.020,trunk);
    branch(twig,apex,scale*.021,scale*.008,trunk);
    const count=detail==='art'?(wet?8:7):5;
    const asym=r(.75,1.25),phase=r(-PI,PI);
    for(let i=0;i<count;i++){
      const a=i*2.42+phase+r(-.22,.28),extension=(i===0?.04:r(.18,.33))*scale*asym;
      const t=apex.clone().add(V(extension*sin(a),scale*r(-.19,.18),extension*cos(a)/asym));
      const fork=twig.clone().lerp(shin,r(.02,.52)).lerp(t,r(.24,.44));
      branch(twig,fork,.023*scale,.016*scale,trunk);branch(fork,t,.015*scale,.005*scale,trunk);
      const wide=scale*r(wet?.17:.14,wet?.29:.31),height=scale*r(.10,.24);
      const leaf=leaves.clone().multiplyScalar(r(.75,1.14));
      if(crownBuilder){
        crownBuilder.addCrown({hub:t,width:wide,height,angle:a,leaves:leaf,timber:trunk});
        keepEstablishedStandSeed(scale);
      }else{
        const radius=detail==='art'?.65:1;
        lobe(t,wide*radius,height*radius,scale*.064*cos(a),scale*.073*sin(a),a,leaf.clone().multiplyScalar(.84));
        if(detail==='art')sprays(t,wide,height,scale,leaf,a);
      }
    }
    if(detail==='art'&&r(0,1)<.47){
      // An irregular low shoulder, visibly different from the upper mature
      // canopy. Leave openings instead of drawing a continuous log fence.
      const foot=V(x+r(-1.33,1.8),y+.32*scale,z+r(-.9,.9));
      const t=leaves.clone().multiplyScalar(r(.83,1.11));
      if(crownBuilder){
        crownBuilder.addCrown({hub:foot,width:scale*.21,height:scale*.14,angle:phase,leaves:t,timber:trunk,low:true,
          support:shin.clone().lerp(twig,.24)});
        keepEstablishedStandSeed(scale*.62);
      }else{
        lobe(foot,scale*.105,scale*.071,.04,-.11,phase,t);
        sprays(foot,scale*.21,scale*.14,scale*.62,t,phase);
      }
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
  for(const [x,z,h] of [[-65.7,-6.6,5.1],[-63.45,-5.59,4.7],[-61.4,-4.9,3.9],[-60.1,-4.52,3.6],
    [55.23,.28,3.0],[57.9,-.05,3.4],[59.44,.35,2.63]])stand(x,z,h,true);
  stand(26.02,bankAt(true,26.02)+4.32,3.75,true);
  const logAt=(x:number,d:number,y:number)=>{
    const z=bankAt(true,x)+d;return V(x,ground(x,z)+y,z);
  };
  const a=logAt(26.84,1.70,.20),b=logAt(28.21,.91,.156),c=logAt(29.40,1.11,.102);
  const oldWood=C(0x514e43);
  branch(a,b,.23,.171,oldWood);branch(b,c,.175,.10,oldWood);
  branch(b,logAt(28.80,1.97,.44),.11,.04,oldWood);
  branch(a,logAt(26.69,2.31,.52),.13,.048,oldWood);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(tone,3));
  g.setIndex(faces);g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  m.name='Far stands · linked slopes, individual trees, and enclosed horizon gaps';
  group.add(m);
  const canopy=rooted.finish();if(canopy)group.add(canopy);
  const backdrop=stalkBackdrop.finish('South bank stalk backdrop · branch-supported crowns');
  if(backdrop)group.add(backdrop);
  const willowScreen=behindWillows.finish('South bank behind willows · branch-supported crowns');
  if(willowScreen)group.add(willowScreen);
  return m;
}

export function plantReach(group:T.Group,groundY:(x:number,z:number)=>number,detail:Detail){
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
  woodland(group,groundY,detail);
  const casters=group.children.filter(o=>o.name==='Willow grove · rooted timber') as T.Mesh[];
  return {casters,update:(time:number)=>{willowAt(time);reedAt(time);}};
}
