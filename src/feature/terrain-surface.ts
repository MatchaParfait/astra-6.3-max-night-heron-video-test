import * as T from 'three';

const noise=`
float valleyHash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float valleyNoise(vec2 p){
  vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
  return mix(mix(valleyHash(i),valleyHash(i+vec2(1,0)),s.x),
    mix(valleyHash(i+vec2(0,1)),valleyHash(i+vec2(1)),s.x),s.y);
}`;

// Each circumference carries two continuous coordinates, so a bark fissure
// can follow a bowed trunk without a seam or a projected front-only texture.
export function willowSkin(m:T.MeshLambertMaterial){
  m.customProgramCacheKey=()=> 'feature-willow-skin-1';
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 sap;varying vec4 wood;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nwood=vec4(sap,position.y);');
    s.fragmentShader=noise+'\nvarying vec4 wood;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 lat=wood.xz;
      float crook=valleyNoise(wood.xy*vec2(9.,2.2))+.55*valleyNoise(wood.zy*vec2(8.,2.9));
      vec2 a=vec2(lat.x*44.+crook*2.1,wood.y*3.1);
      vec2 b=vec2(lat.y*41.-crook*2.7,wood.y*3.5);
      float broad=.48*valleyNoise(a)+.52*valleyNoise(b);
      float split=.54*valleyNoise(a*2.7+broad)+.46*valleyNoise(b*2.9+broad);
      float fleck=valleyNoise((wood.xz+vec2(.16,.87)*wood.y)*180.);
      float ooze=1.-smoothstep(.13,.63,wood.w+.19*crook);
      float pit=smoothstep(.49,.78,broad*.68+split*.32);
      float deep=1.-smoothstep(.16,.37,broad*.52+split*.48);
      float close=1.-smoothstep(.014,.061,max(fwidth(wood.y),length(fwidth(lat))));
      float barkRelief=close*(.0046*broad+.0039*split+.0015*fleck-.003*pit);
      diffuseColor.rgb*=(.65+.48*crook+.38*broad+.19*fleck)*mix(1.,1.-.57*pit+.21*deep,close);
      float moss=ooze*smoothstep(.38,.58,split*.46+crook*.36);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.82,1.32,.62),moss);
      diffuseColor.rgb*=1.-.30*ooze;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dX=dFdx(-vViewPosition),dY=dFdy(-vViewPosition);
      vec3 east=cross(dY,normal),north=cross(normal,dX);
      float area=dot(dX,east)*faceDirection;
      vec3 grad=sign(area)*(dFdx(barkRelief)*east+dFdy(barkRelief)*north)/max(.000000001,abs(area));
      normal=normalize(normal-grad*min(1.,.74/max(.00001,length(grad))));
    `);
  };
}

// The warm response comes from the set's directional source and its shadow
// map, not an emissive silhouette. Wind moves the same geometry in every pass.
export function thinLeaf(m:T.MeshLambertMaterial){
  m.customProgramCacheKey=()=> 'feature-leaf-light-1';
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 blade;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nblade=position;');
    s.fragmentShader=noise+'\nvarying vec3 blade;\n'+s.fragmentShader
      .replace('#include <shadowmap_pars_fragment>',
        '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 vascular=blade.xz+vec2(.22,.56)*blade.y;
        float mottle=valleyNoise(vascular*18.);
        float fleck=valleyNoise(vascular*64.+mottle*.48);
        float nearLeaf=1.-smoothstep(.007,.026,length(fwidth(vascular)));
        diffuseColor.rgb*=.91+.17*mottle+nearLeaf*.21*(fleck-.5);
      `).replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          vec3 keyRay=directionalLights[0].direction;
          float leafAngle=max(0.,-dot(normal,keyRay));
          float veil=.34+.66*pow(max(0.,-dot(normalize(vViewPosition),keyRay)),2.);
          float thin=(.16+.53*leafAngle)*veil*getShadowMask();
          outgoingLight+=thin*diffuseColor.rgb*directionalLights[0].color*vec3(.34,.31,.17);
        #endif
        #include <opaque_fragment>
      `);
  };
}
