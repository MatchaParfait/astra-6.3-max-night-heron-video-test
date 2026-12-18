import * as T from 'three';
import {V} from '../loft';

export const noise = `
float salt(vec2 p){
  vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z);
}
float n(vec2 p){
  vec2 a=floor(p), u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(salt(a),salt(a+vec2(1.,0.)),u.x),
    mix(salt(a+vec2(0.,1.)),salt(a+1.),u.x),u.y);
}
`;

// The silver flank needs to reflect an actual bright sky slit. Keep the
// strength and direction fixed as the lens crosses the shore.
export function coveSky(longRoute=false){
  const w=256,h=128,values=new Float32Array(w*h*4);
  const {sin,cos,PI,exp,max,pow}=Math;
  const sign=longRoute?-1:1;
  const sun=V(sign*.72,.35,sign*-.67).normalize();
  const breakInTrees=V(sign*-.11,.55,sign*.84).normalize();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const angle=2*PI*((x+.5)/w-.5),el=PI*((y+.5)/h-.5);
    const d=V(cos(angle)*cos(el),sin(el),sin(angle)*cos(el));
    const rim=pow(max(0,d.dot(sun)),130)*9.7;
    const sky=max(0,d.y)*.48;
    const beam=2.15*pow(max(0,d.dot(breakInTrees)),6);
    const reflected=.24*exp(-32*(d.y+.42)**2);
    const a=.056+sky+beam+reflected;
    values.set([a*.77+rim,a*.90+rim*.74,a+rim*.41,1],(y*w+x)*4);
  }
  const dome=new T.DataTexture(values,w,h,T.RGBAFormat,T.FloatType);
  dome.mapping=T.EquirectangularReflectionMapping;dome.needsUpdate=true;
  return dome;
}

export function wetSchist(longRoute=false,visiblePairs=1){
  const mat=new T.MeshStandardMaterial({roughness:.82,vertexColors:true,side:T.DoubleSide});
  const toes=Array.from({length:2*visiblePairs},()=>V(0,-99,0));
  mat.onBeforeCompile=s=>{
    s.uniforms.uToes={value:toes};
    s.uniforms.uToeFront={value:longRoute?-.25:.25};
    s.vertexShader='attribute vec2 ring;varying vec3 vStone;varying vec2 vRing;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vStone=position;vRing=ring;');
    s.fragmentShader=noise+`
      varying vec3 vStone;varying vec2 vRing;uniform vec3 uToes[${toes.length}];uniform float uToeFront;
      float ridge(float x,float w){
        float aa=fwidth(x)*.51+.0001;
        return (1.-smoothstep(w-aa,w+aa,abs(fract(x+.5)-.5)))*(1.-smoothstep(.15,.63,aa));
      }
      float toeShadow(vec3 p,vec3 foot){
        if(foot.y< -40.)return 1.;
        vec3 r=p-foot;
        vec2 a=r.xz*vec2(4.7,6.2)-vec2(uToeFront,0.);
        float stencil=exp(-dot(a,a)*1.1);
        return 1.-.71*stencil*(1.-smoothstep(.021,.135,-r.y));
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=vStone;
      vec2 ix=p.xz+p.y*vec2(.213,.788);
      float broad=n(ix*3.3+vRing.x*3.9);
      float mid=n(ix*12.6+broad*1.27);
      float coarse=n(ix*31.9+mid*1.34);
      float sand=n(ix*80.6+coarse*1.02);
      float micro=n(ix*211.+sand);
      float face=1.-abs(normalize(cross(dFdx(p),dFdy(p))).y);
      float detail=1.-smoothstep(.006,.028,max(length(dFdx(ix)),length(dFdy(ix))));
      float layer=p.x*1.21-p.z*.67+p.y*10.2
        +vRing.x*.48+broad*.62+mid*.114+coarse*.074;
      float seam=ridge(layer,.041);
      float quartz=ridge(layer-.084,.019)*smoothstep(.42,.68,mid);
      float lines=ridge(2.44*layer+mid*.142,.033)*(.45+.42*face);
      float cut=ridge((ix.x-.44*ix.y)*3.13+vRing.x*2.+broad*.76+mid*.22+coarse*.037,.023)
        *smoothstep(.29,.64,.5*broad+.5*coarse);
      float bright=smoothstep(.64,.96,sand+.103*(coarse-.5))*detail;
      float wet=1.-smoothstep(.048,.114,p.y+.023*(mid-.5)+.019*(coarse-.5));
      float flecks=n(vec2(p.x+p.z*.46,p.y+p.z*.52)*54.);
      float lichen=smoothstep(.57,.77,.36*mid+.27*coarse+.13*sand+.24*flecks)
        *smoothstep(.63,.96,vRing.y)*(1.-wet);
      float relief=.007*mid+.0027*coarse+.00091*sand+.00015*micro*detail
        -.002*cut-.0011*seam+.00035*quartz-.00067*lines;
      relief*=(.15+.85*detail)*(1.-.52*wet);
      diffuseColor.rgb*=.405+.57*broad+.28*mid+.21*coarse+.13*sand+.13*micro*detail;
      diffuseColor.rgb*=1.-.32*cut-.37*seam-.21*lines;
      diffuseColor.rgb+=vec3(.074,.06,.043)*quartz+vec3(.046,.036,.022)*bright;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.133,.138,.029)*(.27+.91*coarse+.39*micro),lichen);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.37,.50,.54),wet);
      for(int i=0;i<${toes.length};i++) diffuseColor.rgb*=toeShadow(p,uToes[i]);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.91-.58*wet-.12*bright+.08*(coarse-.48),.23,.98);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dxs=dFdx(-vViewPosition),dys=dFdy(-vViewPosition);
      vec3 a=cross(dys,normal),b=cross(normal,dxs);
      float area=dot(dxs,a)*faceDirection;
      vec3 perturb=sign(area)*(dFdx(relief)*a+dFdy(relief)*b)/max(1.e-9,abs(area));
      normal=normalize(normal-perturb*min(1.,.79/max(length(perturb),1.e-7)));
    `);
  };
  return {mat,toes};
}

/**
 * Optional adapter for the director's single world. A shading change only.
 * Never adds a second plane, stone or sun. Pass the two in-focus foot groups
 * to update() AFTER the rig poses and BEFORE rendering. For water-only shots
 * update() with no arguments disables toe occlusion. No time gates.
 */
export function installCoveResponse(
  scene:T.Scene, renderer:T.WebGLRenderer, solids:readonly T.Mesh[],
  options:{stone?:boolean;skyIntensity?:number;visiblePairs?:number}={}
){
  const floor=solids.find(m=>m.geometry.hasAttribute('strataFrame'));
  const response=wetSchist(true,options.visiblePairs??1);
  const before={surface:floor?.material,sky:scene.environment,level:scene.environmentIntensity};
  let dome:T.DataTexture|undefined;
  if(options.stone!==false&&floor){
    const geo=floor.geometry,frame=geo.getAttribute('strataFrame'),p=geo.getAttribute('position');
    const ring=new Float32Array(p.count*2);
    // One radial coordinate per *existing* plate, independent of its size.
    let a=0;
    while(a<p.count){
      const x=frame.getX(a),z=frame.getY(a),k=frame.getW(a);
      let b=a,r=.001;
      while(b<p.count&&frame.getX(b)===x&&frame.getY(b)===z&&frame.getW(b)===k){
        const d=Math.hypot(p.getX(b)-x,p.getZ(b)-z);
        ring[2*b]=k*10;ring[2*b+1]=d;r=Math.max(r,d);b++;
      }
      for(let i=a;i<b;i++)ring[2*i+1]/=r;
      a=b;
    }
    geo.setAttribute('ring',new T.BufferAttribute(ring,2));floor.material=response.mat;
  }
  const intensity=options.skyIntensity??.285;
  if(intensity>0&&renderer.extensions.has('EXT_color_buffer_float')){
    scene.environment=dome=coveSky(true);
    scene.environmentIntensity=intensity;
  }
  function update(feet:readonly T.Object3D[]=[]){
    for(let i=0;i<response.toes.length;i++){
      const v=response.toes[i];
      if(feet[i]&&floor)floor.worldToLocal(feet[i].getWorldPosition(v));
      else v.set(0,-99,0);
    }
  }
  function restore(){
    if(floor&&before.surface&&floor.material===response.mat){
      floor.material=before.surface;floor.geometry.deleteAttribute('ring');
    }
    if(dome&&scene.environment===dome){
      scene.environment=before.sky;scene.environmentIntensity=before.level;
    }
    dome?.dispose();response.mat.dispose();
  }
  return {update,restore};
}
