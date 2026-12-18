import * as T from 'three';

export const stoneSurface=new T.MeshStandardMaterial({
  vertexColors:true,roughness:.93,side:T.DoubleSide,
});
stoneSurface.customProgramCacheKey=()=>'night-heron-laminated-stone-v1';
stoneSurface.onBeforeCompile=shader=>{
  shader.vertexShader=
    'attribute vec4 strataFrame;\nvarying vec3 rockPoint;\nvarying vec4 rockFrame;\n'+
    shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrockPoint=position;\nrockFrame=strataFrame;');
  shader.fragmentShader=`varying vec3 rockPoint;
    varying vec4 rockFrame;
    float hashR(vec2 p) {
      vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
      h+=dot(h,h.yzx+33.33);
      return fract((h.x+h.y)*h.z);
    }
    float grainR(vec2 p) {
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hashR(i),hashR(i+vec2(1.,0.)),f.x),
        mix(hashR(i+vec2(0.,1.)),hashR(i+vec2(1.,1.)),f.x),f.y);
    }
    float seamR(float phase,float width) {
      float d=abs(fract(phase+.5)-.5);
      float aa=max(.0015,.53*fwidth(phase));
      return (1.-smoothstep(max(0.,width-aa),width+aa,d))*(1.-smoothstep(.09,.36,aa));
    }
  `+shader.fragmentShader
  .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=rockPoint.xz-rockFrame.xy;
    float c=cos(rockFrame.z),s=sin(rockFrame.z),k=rockFrame.w;
    vec2 r=mat2(c,-s,s,c)*p;
    vec2 slab=r+rockPoint.y*vec2(.31,1.04)+vec2(5.12,2.83)*k;
    float broad=grainR(slab*3.8);
    float edge=grainR(slab*14.+broad*1.03);
    float grit=grainR(slab*37.+vec2(edge,broad));
    float quartz=grainR(slab*96.+vec2(1.2,2.0)*grit);
    float pixel=max(length(dFdx(slab)),length(dFdy(slab)));
    float closeK=1.-smoothstep(.011,.032,pixel);
    float slope=1.-abs(normalize(cross(dFdx(rockPoint),dFdy(rockPoint))).y);

    // Eroded laminations are separate from the canted seams that cut across them.
    float sheet=rockPoint.y*5.85+r.x*1.32+r.y*.46 + broad*.35+edge*.13+grit*.036+k;
    float split=(r.y+.53*r.x+rockPoint.y*.55)*2.75+broad*.39+edge*.11+grit*.035+1.91*k;
    float crossSplit=(r.x-.21*r.y-rockPoint.y*.62)*3.37+.33*broad+.13*edge+2.83*k;
    float breakA=smoothstep(.30,.58,.55*broad+.45*edge);
    float breakB=smoothstep(.43,.65,.64*broad+.36*grit);
    float seam=seamR(sheet,.031+.019*edge);
    float wisps=seamR(sheet*2.60+.18*edge,.044)*(.23+.48*slope);
    float fracture=seamR(split,.037)*breakA+seamR(crossSplit,.026)*breakB*.73;
    float laminaTint=.82+.33*smoothstep(.14,.67,fract(sheet+.019*grit));
    float mica=smoothstep(.56,.84,quartz)*smoothstep(.37,.68,edge)*closeK;
    float vein=seamR(split+.059,.020)*breakA*smoothstep(.51,.79,broad)*closeK;
    float chip=seamR(sheet-.079,.032)*(.25+.52*grit);

    float wet=1.-smoothstep(.008,.095,rockPoint.y+.023*(edge-.5)+.012*(broad-.5));
    float silt=(1.-smoothstep(.021,.136,abs(rockPoint.y-.024)))
      *smoothstep(.44,.73,.68*edge+.32*grit)*(.62+.27*broad);
    float relief=.0045*edge+.0041*(grit-.5)+.0015*(quartz-.5)*closeK
      -(.0033+.001*slope)*seam-.0062*fracture-.0013*wisps+.0036*chip+.0011*vein;
    relief*=1.-.39*wet;
    // The same geometric face, but with stone scale shading instead of a smooth rubber face.
    diffuseColor.rgb*=laminaTint*(.66+.41*broad+.23*edge+.14*grit*closeK);
    diffuseColor.rgb*=1.-.34*seam-.29*fracture-.18*wisps;
    diffuseColor.rgb+=vec3(.054,.041,.027)*chip
      +vec3(.16,.132,.096)*vein+vec3(.031,.023,.016)*mica;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.43,.54,.58),wet*.73);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.75+vec3(.026,.038,.019),silt*.74);
  `)
  .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-.24*mica-.13*vein-.44*wet+.07*seam,.44,.99);
  `)
  .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
    vec3 r1=cross(sy,normal),r2=cross(normal,sx);
    float det=dot(sx,r1)*faceDirection;
    vec3 grad=sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2)/max(1e-8,abs(det));
    // Never let a subpixel crack turn into a pinprick specular highlight.
    normal=normalize(normal-grad*min(1.,1.18/max(.001,length(grad))));
  `);
};
