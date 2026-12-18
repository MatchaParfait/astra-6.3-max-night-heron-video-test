import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {C,V,random} from '../loft';

// Grain follows each member, not world XY. The dark tidal stripe stays at
// world height, including on the leaning remnants on either side of the deck.
function weathered(){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 timberUV; varying vec3 vTimber;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vTimber=vec3(timberUV,position.y);');
    shader.fragmentShader=`
      varying vec3 vTimber;
      float timberH(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float timberN(vec2 p){
        vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
        return mix(mix(timberH(i),timberH(i+vec2(1,0)),s.x),
          mix(timberH(i+vec2(0,1)),timberH(i+vec2(1)),s.x),s.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=vTimber.xy;
      float warp=timberN(p*vec2(1.8,7.));
      float knots=timberN(p*vec2(3.,26.)+warp);
      float grain=timberN(p*vec2(7.,150.)+vec2(warp,knots)*1.35);
      grain=mix(grain,.50,smoothstep(.007,.025,fwidth(p.y)));
      float gouge=smoothstep(.70,.86,grain)*(.3+.7*knots);
      diffuseColor.rgb*=.53+.39*warp+.32*grain+.29*knots-.27*gouge;
      float silty=1.-smoothstep(.025,.16,vTimber.z+grain*.038);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.66,.55),silty);
    `);
  };
  return m;
}

export function buildFeaturePier(group:T.Group,{lowEndRail=false}:{lowEndRail?:boolean}={}){
  const rng=random(6174),r=(min:number,max:number)=>T.MathUtils.lerp(min,max,rng());
  const parts:T.BufferGeometry[]=[];
  function member(g:T.BufferGeometry,tint:number,axis:'x'|'y'|'z',pos:T.Vector3,
      rot:T.Euler=new T.Euler()){
    if(g.index)g=g.toNonIndexed();
    const p=g.getAttribute('position'),gr:number[]=[],col:number[]=[];
    const seed=r(0,100),tone=C(tint).multiplyScalar(r(.76,1.08));
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const across=axis==='x'?y+.8*z:axis==='z'?x+.73*y:x+.81*z;
      gr.push((axis==='x'?x:axis==='y'?y:z)+seed,across+seed);
      col.push(...tone.toArray());
    }
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));
    g.setAttribute('timberUV',new T.Float32BufferAttribute(gr,2));
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(rot));g.translate(pos.x,pos.y,pos.z);
    parts.push(g);
  }
  // A broken timber sill, side sleepers and a staggered set of weathered planks.
  for(const z of [-.79,-.13]){
    member(new RoundedBoxGeometry(10.31,.19,.16,1,.018),0x523e33,'x',V(3.10,.335,z));
  }
  for(let i=0;i<45;i++){
    if(i===33)continue;
    const x=-1.986+.23*i;
    const broken=i===31||i===34||i===44;
    const width=broken?r(.70,.95):r(1.08,1.15);
    member(new RoundedBoxGeometry(r(.205,.222),r(.070,.089),width,1,.011),
      i%7===2?0x857361:0x78604a,'z',V(x,.47+r(-.009,.009),-.47+(broken?-.116:0)+r(-.038,.038)),
      new T.Euler(r(-.015,.015),r(-.015,.015),r(-.016,.016)));
  }
  const pier=(x:number,z:number,h:number,rad:number,lean=0)=>{
    const y=(h-.17)/2;
    member(new T.CylinderGeometry(rad*.94,rad,h+.17,15),0x625043,'y',V(x,y,z),new T.Euler(lean*.52,0,lean));
    member(new T.CylinderGeometry(rad*.90,rad*.95,.022,15),0x968266,'y',
      V(x-(h-y)*Math.sin(lean),h,z+(h-y)*Math.sin(lean*.52)),new T.Euler(lean*.52,0,lean));
  };
  for(const x of [-1.82,.23,2.18,4.16,6.08,7.89]){
    member(new RoundedBoxGeometry(.144,.154,1.31,1,.013),0x4a382d,'z',V(x,.171,-.47));
    pier(x,-1.025,x>6?(lowEndRail?.965:1.29):.75+r(-.18,.26),.113,r(-.05,.039));
    pier(x,.094,x>7?1.02:x<2?.76:.536,.107,r(-.025,.025));
  }
  pier(.23,.46,1.10,.173,.036);
  pier(.08,2.30,1.25,.088,-.029); // Broken pile, in front of the two beaks, not their feet.
  // A short surviving handrail on the cove side helps the viewer track the turn.
  member(new RoundedBoxGeometry(2.09,.092,.107,1,.015),0x776451,'x',V(6.975,lowEndRail?.845:1.16,-1.024),
    new T.Euler(0,.014,.016));
  for(let i=0;i<4;i++){
    member(new T.TorusGeometry(.117,.015,6,18),0x968564,'x',V(7.89,.676+i*.027,.094),
      new T.Euler(Math.PI/2,r(-.091,.076),r(-.04,.04)));
  }
  const bridge=new T.Mesh(mergeGeometries(parts),weathered());
  bridge.name='Old pier · beam, battered planks & remaining rail';
  bridge.castShadow=bridge.receiveShadow=true;
  group.add(bridge);
  return bridge;
}
