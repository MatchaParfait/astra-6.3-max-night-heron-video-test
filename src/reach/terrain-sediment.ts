import * as T from 'three';

export type SurfaceType='silt'|'gravel'|'rock'|'timber'|'grass'|'water';
export type SurfaceHit={y:number,type:SurfaceType};
export type Detail='block'|'art';
export function sediment(type:SurfaceType,detail:Detail){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide});
  if(detail==='block')return m;
  m.customProgramCacheKey=()=>`reach-sediment-v2-${type}`;
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vBedPt;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vBedPt=position;');
    s.fragmentShader=`
      varying vec3 vBedPt;
      float sw(vec2 p) {
        vec3 v=fract(vec3(p.xyx)*vec3(.1031,.0973,.1030));v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.z)*v.y);
      }
      float bedNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(sw(i),sw(i+vec2(1.,0.)),f.x),mix(sw(i+vec2(0.,1.)),sw(i+1.),f.x),f.y);
      }
      float clayCells(vec2 p){
        vec2 i=floor(p),f=fract(p);
        float a=5.,b=5.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec2 g=vec2(float(x),float(y)),k=i+g;
          vec2 q=g-f+.12+.76*vec2(sw(k+3.74),sw(k+vec2(6.34,10.6)));
          float d=dot(q,q);
          b=min(b,max(a,d));a=min(a,d);
        }
        return b-a;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv=vBedPt.xz+.64*vBedPt.y;
      float low=bedNoise(uv*1.67),mask=bedNoise(uv*5.19+1.83*low);
      float fine=bedNoise(uv*39.+mask),dust=bedNoise(uv*126.68);
      float px=max(length(dFdx(uv)),length(dFdy(uv)));
      fine=mix(fine,.5,smoothstep(.018,.05,px));
      dust=mix(dust,.5,smoothstep(.005,.018,px));
      float wet=1.-smoothstep(.009,.178,vBedPt.y+.032*(mask-.5));
      float bankRelief=0.;
      ${type==='silt'?`
        float bend=uv.y*.83-.24*uv.x+.26*bedNoise(uv*.92);
        vec2 c=vec2(uv.x*.88,bend)*3.35+vec2(.67*low,.63*mask);
        float settle=bedNoise(vec2(.38*uv.x,uv.y+.25*uv.x)*4.7+1.4*mask);
        float rim=clayCells(c);
        float crust=smoothstep(.50,.76,mask)*smoothstep(.064,.19,vBedPt.y)
          *(1.-smoothstep(.48,.87,vBedPt.y));
        float reduce=1.-smoothstep(.028,.084,px);
        // Keep the dark clay seams, but sample their asymmetric normal
        // shoulder on a slightly wider footprint instead of the ink edge.
        // A derivative along the sharp ridge alone is unstable at grazing view.
        float aa=max(.016,.62*max(fwidth(rim),.82*length(fwidth(c))));
        float fracture=(1.-smoothstep(max(0.,.039-aa),.039+aa,rim))*crust*reduce;
        float cutSlope=(1.-smoothstep(.018,.057+max(.037,aa*1.40),rim))*crust*reduce;
        bankRelief=.0039*settle+.0065*mask+.0019*fine-.00146*cutSlope;
        diffuseColor.rgb*=.71+.28*low+.22*mask+.13*fine+.06*settle-.31*fracture;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.52,.61,.70),wet*.66);
        diffuseColor.rgb+=vec3(.036,.037,.026)*smoothstep(.68,.84,mask+fine*.12)*(1.-wet);
      `:type==='gravel'?`
        vec2 flow=vec2(uv.x+1.37*uv.y,uv.y-.46*uv.x);
        float face=.54+.46*sin(6.8*flow.y+2.7*bedNoise(flow*.73)+.54*fine);
        float scallop=face*face*smoothstep(.24,.58,.44*mask+.56*low);
        float shell=smoothstep(.73,.91,.52*dust+.48*fine)*(1.-smoothstep(.004,.02,px));
        bankRelief=.0120*scallop+.013*mask+.0031*fine;
        diffuseColor.rgb*=.72+.13*scallop+.31*low+.23*mask+.15*fine;
        diffuseColor.rgb+=vec3(.11,.073,.043)*shell;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.63,.67,.78),wet*.53);
      `:`
        float floorVein=bedNoise(vec2(.91*uv.x+uv.y,uv.y*.32)*9.4);
        float moss=smoothstep(.51,.77,.60*mask+.40*floorVein)*(1.-.48*wet);
        bankRelief=.015*low+.009*floorVein+.0069*fine;
        diffuseColor.rgb*=.58+.30*low+.31*floorVein+.21*fine+.15*dust;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.83+vec3(.035,.053,.012),moss);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.63,.64,.73),wet*.57);
      `}
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor-${type==='silt'?'.32':'.52'}*wet,${type==='silt'?'.59':'.46'},.99);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 r1=cross(dFdy(-vViewPosition),normal),r2=cross(normal,dFdx(-vViewPosition));
      float det=dot(dFdx(-vViewPosition),r1)*faceDirection;
      vec3 tilt=sign(det)*(dFdx(bankRelief)*r1+dFdy(bankRelief)*r2)/max(1e-8,abs(det));
      normal=normalize(normal-tilt*min(1.,.92/max(.001,length(tilt))));
    `);
  };
  return m;
}
