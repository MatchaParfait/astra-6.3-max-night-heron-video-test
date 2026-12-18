import * as T from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {riverBed} from './shallows';

const noise=`
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float n(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
    mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}`;

// Optional scene-specific wave slope and colour, evaluated on the one
// existing water surface. Older entries supply no extension.
export type WaterDisturbance={
 uniforms:Record<string,T.IUniform>;declarations:string;slope:string;shade:string;
};

// Keep the legacy locked study by default. The two-sided route opts in to
// one world-space key: the solar disc, sky warmth and glints must agree even
// when the camera turns through atan's discontinuity on the cove side.
export function dusk(scene:T.Scene,sunDirection?:T.Vector3,reach?:{width:number,depth:number,skyRadius:number,block?:boolean,disturbance?:WaterDisturbance}){
  const key=sunDirection?.clone().normalize();
  const sunset=key?'#define RIVER_SUN vec3('+key.toArray().map(v=>v.toFixed(8)).join(',')+')':'';
  const physicalReach=reach?'#define ESTUARY_REACH\n':'';
  const sky=new T.Mesh(new T.SphereGeometry(reach?.skyRadius??75,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 world;
    ${physicalReach}
    void main(){
      vec4 pos=modelMatrix*vec4(position,1.);world=pos.xyz;gl_Position=projectionMatrix*viewMatrix*pos;
      #ifdef ESTUARY_REACH
      gl_Position.z=gl_Position.w*.999995;
      #endif
    }`,
    fragmentShader:`varying vec3 world;
    ${noise}
    ${sunset}
    float mountains(float a,float seed){
      #ifdef RIVER_SUN
      vec2 p=vec2(cos(a),sin(a));
      return .53*n(p*4.+seed)+.25*n(p*12.+seed)+.13*n(p*31.+seed)+.06*n(p*78.+seed)+.03*n(p*214.+seed);
      #else
      return .53*n(vec2(a*4.,seed))+.25*n(vec2(a*12.,seed))+.13*n(vec2(a*31.,seed))+.06*n(vec2(a*78.,seed))+.03*n(vec2(a*214.,seed));
      #endif
    }
    void main(){
      vec3 d=normalize(world-cameraPosition);
      float a=atan(d.x,-d.z),v=d.y;
      #ifdef RIVER_SUN
      float sunDist=length(d-RIVER_SUN);
      float warm=exp(-1.25*sunDist);
      vec3 horizon=mix(vec3(.839,.713,.677),vec3(1.,.755,.47),warm);
      vec3 col=mix(horizon,vec3(.43,.533,.625),smoothstep(.01,.43,v));
      col=mix(col,vec3(.19,.28,.406),smoothstep(.35,.85,v));
      vec2 p=d.xz*4.7+vec2(.6,46.)*v;
      float cloud=n(p)*.64+.25*n(2.3*p)+.11*n(6.8*p);
      col+=vec3(.12,.093,.067)*smoothstep(.53,.82,cloud)*(1.-smoothstep(.21,.53,v));
      col+=vec3(.54,.34,.19)*exp(-4.8*sunDist)+vec3(.16,.127,.075)*exp(-22.*sunDist);
      col=mix(col,vec3(1.17,1.07,.88),1.-smoothstep(.014,.0155,sunDist));
      #else
      float moon=length(vec2(a+.214,v-.186));
      vec3 high=vec3(.156,.274,.402),horizon=vec3(.94,.665,.505);
      vec3 col=mix(horizon,vec3(.67,.503,.536),smoothstep(.015,.131,v));
      col=mix(col,high,smoothstep(.071,.346,v));
      col=mix(col,vec3(.085,.157,.261),smoothstep(.31,.60,v));
      vec2 p=vec2(a*4.8,v*68.+n(vec2(6.*a,v*4.)));
      float cloud=n(p)*.69+.21*n(2.5*p)+.1*n(5.2*p);
      col+=vec3(.13,.08,.036)*smoothstep(.54,.79,cloud)*(1.-smoothstep(.17,.39,v));
      col+=vec3(.33,.23,.125)*exp(-12.4*moon)+vec3(.087,.043,.012)*exp(-52.*moon);
      col=mix(col,vec3(1.,.95,.786),1.-smoothstep(.0235,.0248,moon));
      float stars=hash(floor(vec2(a,v)*196.));
      col+=.34*smoothstep(.997,1.,stars)*smoothstep(.19,.28,v)*(1.-smoothstep(.0,.19,length(fract(vec2(a,v)*196.)-.5)));
      #endif
      float m1=.009+.133*mountains(a,13.2);
      float m2=.002+.090*mountains(a,6.1);
      float m3=-.013+.067*mountains(a,22.7);
      col=mix(col,vec3(.72,.552,.516)-v*vec3(1.38,1.,.65),1.-smoothstep(m1-.001,m1+.001,v));
      col=mix(col,vec3(.57,.476,.481)-v*vec3(1.35,1.15,.71),1.-smoothstep(m2-.001,m2+.001,v));
      col=mix(col,vec3(.337,.384,.430)-v*vec3(1.33,1.11,.88),1.-smoothstep(m3-.001,m3+.001,v));
      // Low, pale air between the water and the three mountain planes.
      float haze=exp(-pow(48.*abs(v+.011),1.27));
      col=mix(col,vec3(.51,.55,.58),haze*.19);
      col+=.046*exp(-pow(128.*abs(v),1.2));
      gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(2.2)),1.);
      #include <colorspace_fragment>
    }`
  }));
  sky.renderOrder=5;
  scene.add(sky);

  // Plane reflection of this exact set, not a pre-rendered sky or inverted copy.
  const bed=riverBed(scene),surface=reach?.disturbance;
  const water=new Reflector(new T.PlaneGeometry(reach?.width??96,reach?.depth??80),{
    textureWidth:576,textureHeight:324,multisample:0,clipBias:.00001,
    shader:{
      uniforms:{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null},uSceneTime:{value:0},
        uBed:{value:bed.depth},uBedBounds:{value:bed.bounds}},
      vertexShader:`uniform mat4 textureMatrix;varying vec4 project;varying vec3 world;
        void main(){project=textureMatrix*vec4(position,1.);vec4 pos=modelMatrix*vec4(position,1.);
        world=pos.xyz;gl_Position=projectionMatrix*viewMatrix*pos;}`,
      fragmentShader:`uniform sampler2D tDiffuse,uBed;
        uniform vec4 uBedBounds;
        uniform float uSceneTime;
        varying vec4 project;varying vec3 world;
        ${noise}
        ${sunset}
        ${physicalReach}
        ${surface?.declarations??''}
        vec3 bath(vec2 p){
          vec2 tex=(p-uBedBounds.xy)/uBedBounds.zw;
          vec3 h=texture2D(uBed,clamp(tex,0.,1.)).rgb;
          float boundary=min(min(tex.x,tex.y),min(1.-tex.x,1.-tex.y));
          return mix(vec3(1.,1.,0.),h,smoothstep(0.,.035,boundary));
        }
        vec3 shingles(vec2 p,float pixel){
          vec2 cell=floor(p-.5);
          float e=8.,tone=0.,shade=0.;
          for(int j=0;j<2;j++) for(int i=0;i<2;i++){
            vec2 a=cell+vec2(float(i),float(j));
            float h=hash(a),v=hash(a+vec2(41.27,22.11));
            vec2 q=p-a-.22-.56*vec2(h,v);
            q.x+=.31*(h-.5)*q.y;
            q.y*=1.+.74*v;
            float radius=.18+.31*hash(a+vec2(.17,7.96));
            float d=length(q)/radius;
            if(d<e){e=d;tone=h;shade=clamp(.64+.91*(q.x-q.y),0.,1.);}
          }
          return vec3(1.-smoothstep(.88-pixel,1.04+pixel,e),tone,shade);
        }
        void main(){
          vec3 ray=normalize(cameraPosition-world);
          vec2 uv=project.xy/project.w,xz=world.xz;
          float dist=length(world-cameraPosition),t=uSceneTime;
          float wind=n(xz*vec2(.86,1.31)-vec2(.045,.083)*t);
          float bend=n(xz*vec2(2.81,3.43)+vec2(-.037,.062)*t);
          float wide=dot(xz,vec2(3.88,10.1))+2.67*wind-.69*t;
          float medium=dot(xz,vec2(-9.3,23.1))+2.12*bend-1.08*t;
          float small=dot(xz,vec2(15.,51.))+3.6*bend-1.75*t;
          float k0=1.-smoothstep(.38,1.65,fwidth(wide));
          float k1=1.-smoothstep(.40,1.63,fwidth(medium));
          float k2=1.-smoothstep(.22,1.28,fwidth(small));
          vec2 slope=vec2(.021,.052)*cos(wide)*k0
            +vec2(-.013,.037)*cos(medium)*k1*(.38+.51*wind)
            +vec2(.013,.022)*cos(small)*k2*(.52+.38*bend);
          #ifdef RIVER_SUN
          // Sheltered inlet versus open lake; waves still propagate across
          // the headland tip. There is no camera-dependent weather switch.
          #ifdef ESTUARY_REACH
          vec2 cove=(xz-vec2(18.0,-7.6))*vec2(.23,.47);
          vec2 shallows=(xz-vec2(-21.6,15.5))*vec2(.20,.33);
          float sandShelter=exp(-dot(shallows,shallows)*1.07);
          float creekCurve=abs(xz.y+10.61+.164*(xz.x-23.)-.105*sin(.84*xz.x+.43));
          float runnel=(1.-smoothstep(.37,1.0,creekCurve))*smoothstep(21.,24.,xz.x)
            *(1.-smoothstep(38.,42.,xz.x));
          float lee=max(exp(-dot(cove,cove)*1.03)*.79,max(.68*sandShelter,.71*runnel));
          float flow=dot(xz,vec2(1.92,13.4))+1.47*bend-t*.83;
          float flowDetail=1.-smoothstep(.33,1.22,fwidth(flow));
          #else
          float lee=(1.-smoothstep(-1.2,1.6,xz.y))*(1.-smoothstep(6.,9.6,xz.x));
          #endif
          float wake=n(.81*xz+vec2(-.12,.024)*t);
          vec2 bedUV=(xz-uBedBounds.xy)/uBedBounds.zw;
          float border=min(min(bedUV.x,bedUV.y),min(1.-bedUV.x,1.-bedUV.y));
          float sunlight=mix(1.,texture2D(uBed,clamp(bedUV,0.,1.)).a,smoothstep(0.,.026,border));
          float attenuation=1.-lee*mix(.26,.68,wake);
          slope*=attenuation;
          #ifdef ESTUARY_REACH
          slope*=.85+.28*(1.-lee)*wind;
          slope+=vec2(.006,.017)*cos(flow)*flowDetail*runnel;
          #endif
          #endif
          ${surface?.slope??''}
          vec3 surfNormal=normalize(vec3(-slope.x,1.,-slope.y));
          // Plane at Y=0 remains fixed. Displace reflection coordinates, not meshes.
          vec2 q=vec2(slope.x*.195,slope.y*.26)*min(1.,5.9/dist);
          vec3 mirror=texture2D(tDiffuse,clamp(uv+q,.002,.998)).rgb;
          float viewUp=max(.0,dot(ray,surfNormal));
          float fresnel=.025+.975*pow(1.-viewUp,4.8);
          vec3 deep=vec3(.014,.043,.062)+vec3(.006,.013,.015)*bend;
          #ifdef RIVER_SUN
          deep*=mix(vec3(1.),vec3(.68,.72,.77),lee);
          #ifdef ESTUARY_REACH
          deep=mix(deep,vec3(.055,.070,.059),.59*sandShelter);
          deep=mix(deep,vec3(.028,.039,.043),.59*runnel);
          #endif
          #endif
          vec3 h=bath(xz);
          float depth=h.r*.82;
          float nearFloor=(1.-smoothstep(.22,.66,depth))*(1.-smoothstep(10.,21.,dist));
          vec3 transmission=deep;
          float pixel=clamp(.21*(length(dFdx(xz))+length(dFdy(xz)))*17.1,0.,.33);
          float edge=1.-smoothstep(.009,.112,h.g*2.1);
          if(nearFloor>.003){
            // These are bottom colors seen through depth-dependent absorption, not
            // bright speckles on the surface; their world positions do not swim.
            vec2 bottom=xz+(slope*1.15-ray.xz*.38)*depth;
            vec3 bottomShape=bath(bottom);
            vec2 grit=bottom*17.1+vec2(.13,.55)*n(bottom*5.9);
            vec3 stones=shingles(grit,pixel),stones2=shingles(bottom*9.6+vec2(.54,.12),pixel*.62);
            float grain=n(bottom*54.3),low=n(bottom*3.8);
            vec3 ground=mix(vec3(.115,.130,.111),vec3(.166,.159,.116),low);
            #ifdef ESTUARY_REACH
            vec3 sand=mix(vec3(.117,.101,.070),vec3(.253,.208,.142),low);
            float ribs=.5+.5*sin(12.7*bottom.y-2.74*bottom.x+3.*n(bottom*2.11));
            ground=mix(ground,sand*(.82+.21*ribs),sandShelter);
            ground=mix(ground,vec3(.076,.070,.061)*(.77+.35*low),.81*runnel);
            #endif
            vec3 pebble=mix(vec3(.048,.075,.069),vec3(.18,.169,.122),stones.y)*(.85+.21*stones.z);
            ground=mix(ground,pebble,.73*stones.x);
            ground=mix(ground,vec3(.052,.082,.077)*(.61+stones2.y*.77),.71*stones2.x);
            ground=mix(ground,(vec3(.113,.132,.127)+vec3(.042,.041,.034)*low)*(.77+.31*grain),
              bottomShape.b*.62);
            ground*=.69+.31*smoothstep(.018,.24,bottomShape.g*2.1);
            float trace=pow(max(0.,sin(wide+sin(medium)*.53)*.86+sin(small)*.14),5.)*k0*k1;
            ground+=vec3(.019,.029,.025)*trace*(.29+.46*wind);
            vec3 tr=exp(-vec3(6.6,4.35,3.57)*depth/(.52+.48*viewUp));
            transmission=mix(deep,ground*tr+deep*(1.-tr),nearFloor*.92);
          }
          vec3 reflected=mirror*vec3(.83,.93,.98);
          float blend=clamp(.24+.71*fresnel-nearFloor*.115,0.,.93);
          vec3 col=mix(transmission,reflected,blend);
          float rippleShade=sin(wide+.31)*k0*.53+sin(medium-.46)*k1*.27+sin(small)*k2*.20;
          float rippleFade=(1.-smoothstep(5.5,16.,dist))*(.53+.47*wind);
          #ifdef RIVER_SUN
          rippleFade*=attenuation;
          float reflectedSun=clamp(dot(reflect(-ray,surfNormal),RIVER_SUN),0.,1.);
          float glint=pow(reflectedSun,570.)*.41+pow(reflectedSun,108.)*.077;
          // A partially lit meniscus follows the actual shore. No white line
          // around every stone; the narrow glints respond to the local swell.
          float rimDepth=h.g*2.1;
          float front=.025+.012*sin(medium+.5*wind)+.009*cos(wide);
          float rim=(1.-smoothstep(.002,.021,abs(rimDepth-front)))*smoothstep(.19,.74,bend)
            *(1.-smoothstep(4.,10.,dist));
          float damp=1.-smoothstep(.012,.117,rimDepth);
          vec3 shadowTone=vec3(.63,.76,.84);
          #ifdef ESTUARY_REACH
          // Sun-directed silhouettes remain dark where roots and wet rock
          // meet the river; far onto open water diffuse fill softens them.
          shadowTone=mix(shadowTone,vec3(.82,.89,.94),smoothstep(.37,1.84,rimDepth));
          #endif
          col*=mix(shadowTone,vec3(1.),sunlight)*mix(1.,.71,damp);
          col+=vec3(.067,.073,.062)*rim*(.31+.69*sunlight);
          col+=vec3(.95,.64,.34)*glint*sunlight*(.43+.57*wind)*(1.-.61*edge);
          #ifdef ESTUARY_REACH
          col+=vec3(.028,.038,.035)*runnel*flowDetail*
            pow(max(0.,sin(flow)),4.)*(1.-smoothstep(5.,15.,dist))*(.22+.78*wind);
          #endif
          #endif
          col+=vec3(.009,.020,.026)*rippleShade*rippleFade;
          #ifndef RIVER_SUN
          // Soft glints remain confined to the moon's light path and never hide a splash.
          float moonStrip=1.-smoothstep(.019,.235,abs(ray.x-.212)+.073*(wind-.5));
          float elongated=sin(wide)*k0*.67+sin(medium)*k1*.20;
          float sheen=smoothstep(.34,.79,elongated)*smoothstep(.35,.79,wind+.12*bend);
          col+=vec3(.19,.103,.050)*moonStrip*sheen*(.46+.54*fresnel)*(1.-.37*edge);
          #endif
          #ifdef ESTUARY_REACH
          col=mix(col,vec3(.180,.224,.246),smoothstep(16.,91.,dist)*.66);
          #else
          col=mix(col,vec3(.154,.216,.238),smoothstep(10.,45.,dist)*.69);
          #endif
          ${surface?.shade??''}
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    }
  });
  // Higher raster resolution also resolves the reflection pass; smaller previews do not pay
  // the full price. The same color/bed/normal shader works at every output size.
  const size=new T.Vector2(),drawReflection=water.onBeforeRender;
  water.onBeforeRender=function(renderer,motionScene,camera,geometry,material,group){
    renderer.getDrawingBufferSize(size);
    const width=reach?.block?576:key?T.MathUtils.clamp(Math.round(size.x*.77),512,2048)
      :T.MathUtils.clamp(Math.round(size.x*.56),512,1024);
    const height=Math.max(1,Math.round(width*(key&&size.x>0?size.y/size.x:9/16))),target=water.getRenderTarget();
    if(target.width!==width||target.height!==height)target.setSize(width,height);
    drawReflection.call(this,renderer,motionScene,camera,geometry,material,group);
  };
  if(surface)Object.assign((water.material as T.ShaderMaterial).uniforms,surface.uniforms);
  water.rotation.x=-Math.PI/2;
  scene.add(water);
  return (time:number)=>{(water.material as T.ShaderMaterial).uniforms.uSceneTime.value=time;};
}
