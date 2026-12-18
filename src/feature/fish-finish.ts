import * as T from 'three';
import {C,V,section,surface} from '../loft';

const TAU=2*Math.PI;
const {lerp,smoothstep}=T.MathUtils;
// Local +X points toward the snout in the *existing* object. The overlap with
// the mandibles (the central bite ring) still has the original ellipsoid's
// section. Nothing in the group transform or its act clock belongs here.
const profile=[
  [-.078,-.035,0,0],[-.050,-.035,.011,.009],
  [-.022,-.035,.024,.015],[.006,-.035,.035,.027],
  [.035,-.035,.045,.035],[.063,-.035,.046,.037],
  [.092,-.034,.048,.036],[.121,-.034,.044,.034],
  [.150,-.034,.037,.032],[.178,-.034,.032,.028],
  [.201,-.039,.024,.023],[.224,-.043,.015,.014],
  [.237,-.043,0,0],
] as const;
function profileAt(u:number){
  const [x,y,ry,rz]=section(profile,u);
  const pinch=1-smoothstep(Math.abs(x-.025),.013,.066);
  const original=Math.sqrt(Math.max(0.,1.-((x-.08)/.158)**2));
  return [x,lerp(y,-.035,pinch),lerp(Math.max(0.,ry),.05*original,pinch),lerp(Math.max(0.,rz),.038*original,pinch)];
}
function shell(){
  return surface(68,48,(u,v)=>{
    const [x,y,ry,rz]=profileAt(u);
    const a=v*TAU,s=Math.sin(a),c=Math.cos(a);
    return [V(x,y+ry*s,rz*c),C(0xffffff)];
  },true);
}

function scales(silverReturn:number){
  const skin=new T.MeshStandardMaterial({roughness:.51,metalness:.24});
  skin.customProgramCacheKey=()=>'quiet-fish-wet-skin:'+silverReturn;
  skin.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fishLocal;varying float fishAngle;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n fishLocal=position;fishAngle=uv.y;');
    shader.fragmentShader=`
      varying vec3 fishLocal;
      varying float fishAngle;
      float fleck(vec2 k){
        vec3 w=fract(k.xyx*vec3(.1021,.1031,.0863));
        w+=dot(w,w.yzx+33.34);return fract((w.x+w.y)*w.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=fishLocal;
      float belly=sin(6.2831853*fishAngle);
      float dorsum=smoothstep(.24,.94,belly);
      float ventral=(1.-smoothstep(-.55,.035,belly));
      float silverBand=exp(-22.*pow(belly+.337,2.));
      float branch=(.52+.48*cos(51.*p.x+3.7*belly));
      float row=27.*fishAngle+.11*cos(p.x*71.);
      vec2 tile=vec2(p.x*111.+.5*mod(floor(row),2.),row);
      vec2 cell=floor(tile),st=fract(tile)-vec2(.59,.5);
      float n=fleck(cell),s=fleck(cell+vec2(.27,.87));
      float scaleMask=smoothstep(-.065,.032,p.x)*(1.-smoothstep(.147,.188,p.x))
        *(1.-smoothstep(.72,.98,abs(belly)));
      float px=max(fwidth(tile.x),fwidth(tile.y));
      float fine=1.-smoothstep(.38,1.16,px);
      float crescent=length(vec2(st.x*.62,st.y*.91));
      float lip=(1.-smoothstep(.018,.030+.32*px,abs(crescent-.304-.066*n)))
        *smoothstep(-.17,.13,st.x)*scaleMask*fine;
      vec3 olive=vec3(.061,.072,.061)*(.84+.34*branch);
      vec3 flank=vec3(.320,.317,.268)+.071*silverBand;
      vec3 stomach=vec3(.487,.473,.409);
      vec3 tone=mix(mix(flank,stomach,ventral*.73),olive,dorsum*.95);
      tone*=1.+.101*(n-.5)*scaleMask*fine;
      tone+=vec3(.047,.051,.051)*lip*(.37+.63*s)*(1.-.8*dorsum);
      float darkLine=-.158+.16*cos(p.x*15.4+.48);
      float lateral=(1.-smoothstep(.024,.064,abs(belly-darkLine)))*
        smoothstep(-.047,.015,p.x)*(1.-smoothstep(.131,.172,p.x));
      float jaw=p.y+.051-.18*(p.x-.196);
      float mouth=(1.-smoothstep(.0011,.0033,abs(jaw)))*smoothstep(.198,.229,p.x);
      float split=p.x-.163+.019*abs(belly+.215);
      float gill=(1.-smoothstep(.0014,.0047,abs(split)))*
        smoothstep(-.94,-.72,belly)*(1.-smoothstep(.47,.91,belly));
      float gillRim=(1.-smoothstep(.001,.0039,abs(split+.0048)))*
        smoothstep(-.78,-.65,belly)*(1.-smoothstep(.27,.68,belly));
      tone*=1.-.18*lateral-.42*mouth-.35*gill;
      tone+=vec3(.052,.04,.021)*gillRim;
      diffuseColor.rgb=tone;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.50+.22*dorsum-.113*silverBand
        -.11*lip*(.55+.45*n)+.12*gill,.29,.79);
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=.09+.30*silverBand*(1.-dorsum)+.06*lip;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float thickness=.00038*(.36+.64*n)*lip;
      vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
      vec3 dr=cross(dv,normal),ds=cross(normal,du);
      float det=dot(du,dr)*faceDirection;
      vec3 pert=sign(det)*(dr*dFdx(thickness)+ds*dFdy(thickness))/max(1.e-8,abs(det));
      normal=normalize(normal-pert*(.12/max(.12,length(pert))));
    `).replace('#include <opaque_fragment>',`
      // Water and the exposed skylight put one weak neutral return on the
      // flank. The dark back and tail keep their original value. Bound the
      // extra lobe in already-lit angles rather than brighten the whole fish.
      float graze=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float guard=1.-smoothstep(.13,.32,max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b));
      float glint=silverBand*(1.-dorsum)*(.37+.63*graze)*(.77+.23*lip);
      outgoingLight+=vec3(.111,.127,.132)*glint*guard*${silverReturn.toFixed(3)};
      #include <opaque_fragment>
    `);
  };
  return skin;
}

type Tip=readonly [x:number,y:number,z:number];
type Fins={points:number[];color:number[];weights:number[];index:number[]};
/** A feather-thin membrane with shade different between each fin ray.
 * Separate points along the bow make a less perfect outline than a triangle.
 */
function rayFan(fin:Fins,origin:Tip,edge:readonly Tip[],dark:number){
  const S=5,O=V(...origin),base=fin.points.length/3;
  for(let j=0;j<=S;j++)for(let i=0;i<edge.length;i++){
    const f=j/S,tip=V(...edge[i]);
    const p=O.clone().lerp(tip,f);
    p.z+=.012*Math.sin(i*.87)*f*(1.-f)+.004*Math.sin(i*3.1)*f;
    const l=base+j*edge.length+i;
    const w=.22+.46*(f**2)+.071*Math.cos(i*2.64);
    const tone=C(dark).lerp(C(0xc3ae89),Math.max(.01,w*.72));
    fin.points.push(...p.toArray());fin.color.push(...tone.toArray());
    fin.weights.push(f,.32+.38*Math.sin(i*3.01)**2);
    if(j&&i){const h=l-edge.length;fin.index.push(h-1,l-1,h,h,l-1,l);}
  }
}
function membrane(tail:boolean){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.67,metalness:.015,
    transparent:true,opacity:.91,depthWrite:false,forceSinglePass:true});
  m.customProgramCacheKey=()=>tail?'quiet-fish-caudal-membrane':'quiet-fish-folded-fins';
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 membrane;varying vec2 finMembrane;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n finMembrane=membrane;');
    shader.fragmentShader='varying vec2 finMembrane;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float rib=smoothstep(.48,.67,finMembrane.y);
        diffuseColor.rgb*=.77+.20*rib;
        diffuseColor.a*=1.-smoothstep(.29,1.,finMembrane.x)*(.37-.12*rib);
      `).replace('#include <opaque_fragment>',`
        float rim=1.-abs(dot(normal,normalize(vViewPosition)));
        // A slight warm leak at the most oblique fin edge, no emissive rim.
        outgoingLight+=diffuseColor.rgb*vec3(.24,.16,.092)*rim*
          smoothstep(.54,1.,finMembrane.x);
        #include <opaque_fragment>
      `);
  };
  return m;
}
function fins(tail:boolean){
  const f:Fins={points:[],color:[],weights:[],index:[]};
  if(tail){
    rayFan(f,[-.051,-.035,0],[
      [-.074,-.013,.001],[-.097,.002,-.005],[-.121,.015,-.006],
      [-.132,.028,-.010],[-.128,.023,-.007],[-.121,.012,.001],
      [-.107,-.006,.004],[-.099,-.023,.004],[-.095,-.033,.002],
      [-.107,-.047,0],[-.116,-.060,-.002],[-.126,-.072,.001],
      [-.129,-.087,.005],[-.118,-.084,.009],[-.108,-.073,.009],
      [-.090,-.056,.005],[-.073,-.048,.001],
    ],0x737765);
  }else{
    for(const s of [-1,1]){
      rayFan(f,[.125,-.052,.026*s],[
        [.110,-.067,.033*s],[.092,-.079,.036*s],[.073,-.081,.036*s],
        [.054,-.075,.032*s],[.052,-.071,.028*s],[.07,-.065,.029*s],
        [.094,-.058,.025*s],
      ],0x7b7662);
    }
    rayFan(f,[.084,.005,0],[
      [.079,.022,.001],[.069,.033,-.003],[.065,.040,-.003],
      [.048,.032,0],[.021,.018,.007],[.004,.006,.005],
    ],0x6f7765);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(f.points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(f.color,3));
  geometry.setAttribute('membrane',new T.Float32BufferAttribute(f.weights,2));
  geometry.setIndex(f.index);geometry.computeVertexNormals();
  return geometry;
}

/** Only the contents of the already-constrained prop are polished. Keep
 * all five existing nodes (including the eyes) so act5 identifies the same
 * rig, keeps the same gripping point, and remains backwards seekable.
 */
export function finishCaughtFish(group:T.Group,{silverReturn=1}:{silverReturn?:number}={}){
  const [body,folded,tail,left,right]=group.children;
  if(!(body instanceof T.Mesh&&folded instanceof T.Mesh&&tail instanceof T.Mesh&&left instanceof T.Mesh&&right instanceof T.Mesh)){
    throw new Error('The cove fish finish needs the original five-piece grip group');
  }
  body.geometry=shell();body.material=scales(silverReturn);
  body.position.set(0,0,0);body.scale.setScalar(1);
  folded.geometry=fins(false);folded.material=membrane(false);
  folded.position.set(0,0,0);folded.scale.setScalar(1);
  tail.geometry=fins(true);tail.material=membrane(true);
  tail.position.set(0,0,0);
  const pupil=new T.MeshStandardMaterial({color:0x282824,roughness:.36,metalness:.13});
  for(const [sign,eye] of [[1,left],[-1,right]] as const){
    eye.material=pupil;
    eye.position.set(.202,-.032,.0225*sign);
    eye.scale.set(.0077,.0071,.0033);
  }
}
