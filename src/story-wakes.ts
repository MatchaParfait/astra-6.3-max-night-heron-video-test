import * as T from 'three';

type Cue = {
  readonly id:string;
  /** All cue times are in presentation seconds, not camera or action clocks. */
  readonly at:number;
  readonly end:number;
  /** Wake tip at onset, using the bank's X/Z convention. */
  readonly x:number;
  readonly z:number;
  readonly heading:number;
  readonly travel:number;
  readonly size:number;
  readonly strength:number;
  readonly clue:number;
};

const ECHO_AT=95;

export const STORY_WAKE_CUES:readonly Cue[]=[
  // A direction is visible between the two birds; the source is not.
  {id:'opening',at:1.15,end:2.91,x:-4.90,z:2.34,heading:-.48,travel:.46,size:.73,strength:.34,clue:0},
  // The farther side of the reed fence: off to the right of #4, away from its own splash.
  {id:'reeds-knock',at:58.40,end:59.51,x:7.05,z:.26,heading:2.64,travel:.23,size:.56,strength:.20,clue:.78},
  // Only the near lip of the reed bed shows: one short, fading trace, not another splash.
  {id:'reed-edge',at:70.60,end:72.50,x:4.69,z:1.57,heading:-2.64,travel:.29,size:.55,strength:.19,clue:.93},
  // The locked closing angle sees the farther channel over the bank, on #5's right.
  {id:'echo',at:ECHO_AT,end:ECHO_AT+2.12,x:9.49,z:-4.58,heading:-.48,travel:.65,size:.96,strength:.29,clue:0},
] as const;

const WIDTH=1.32,LENGTH=1.72,TIP=.48,Y=.004;
const vertexShader=`
varying vec2 surfaceUV;
void main(){
  surfaceUV=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const fragmentShader=`
uniform float uAge,uOpacity,uClue;
varying vec2 surfaceUV;

float stroke(float distance,float w,float aa){
  return 1.-smoothstep(w*.63,w+aa,abs(distance));
}

void main(){
  vec2 p=(surfaceUV-.5)*vec2(1.32,1.72);
  float behind=.48-p.y;
  float age=uAge;
  float reach=mix(.41,1.07,smoothstep(.01,.85,age));
  float fade=smoothstep(.035,.15,behind)*(1.-smoothstep(reach*.53,reach,behind));
  float armBlend=sign(p.x);
  float leftRight=1.+armBlend*mix(.15,.34,uClue);
  float bend=sin(8.1*behind+.31*armBlend+.75*age)*.018
    +sin(22.*behind-1.3*age+armBlend*.47)*.008;
  float width=mix(.32,.195,uClue);
  float line=abs(p.x)-width*max(0.,behind)-bend;
  float trail=max(0.,behind-.19);
  float line2=abs(p.x)-width*.82*trail-.051-bend*.67;
  float aa=max(.0023,min(.024,1.0*fwidth(line)));
  float breakUp=.72+.28*sin(14.4*behind+armBlend*.73-.65*age);
  float ridge=stroke(line,.0074+.0056*age,aa)*leftRight*breakUp;
  float trough=stroke(line-.021-.011*age,.015,aa)*leftRight;
  float secondary=stroke(line2,.0065,aa)*smoothstep(.025,.19,trail)
    *(1.-smoothstep(reach*.51,reach*.80,trail))*(1.-uClue*.77);
  float skim=clamp(ridge*.76+secondary*.34,0.,1.);
  float dark=clamp(trough*.52-ridge*.32,0.,1.);
  float edge=(1.-smoothstep(.54,.65,abs(p.x)))*(1.-smoothstep(.69,.85,abs(p.y)));
  float alpha=uOpacity*mix(.93,.75,uClue)*fade*edge*(skim+dark);
  vec3 color=(vec3(.209,.297,.308)*skim+vec3(.009,.035,.046)*dark)/max(skim+dark,1e-4);
  gl_FragColor=vec4(color,clamp(alpha,0.,.35));
  #include <colorspace_fragment>
}
`;

/**
 * Separate transparent strokes, never a replacement water plane or a particle
 * splash. A single absolute-time sample is sufficient, including after seeks.
 */
export function buildStoryWakes(scene:T.Scene,options:{readonly echoAt?:number}={}):(time:number)=>void {
  const echoAt=options.echoAt;
  const cues=STORY_WAKE_CUES.map(cue=>cue.id==='echo'&&echoAt!==undefined&&Number.isFinite(echoAt)&&echoAt>=0
    ? {...cue,at:echoAt,end:echoAt+cue.end-cue.at} : cue);
  const group=new T.Group();
  group.name='Story wakes';
  const geom=new T.PlaneGeometry(WIDTH,LENGTH).rotateX(-Math.PI/2);
  const layers=cues.map(cue=>{
    const dx=Math.cos(cue.heading),dz=Math.sin(cue.heading);
    const uniforms={uAge:{value:0},uOpacity:{value:0},uClue:{value:cue.clue}};
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,depthTest:true,depthWrite:false,side:T.FrontSide,toneMapped:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const mesh=new T.Mesh(geom,mat);
    mesh.name='Wake · '+cue.id;
    mesh.rotation.y=Math.atan2(-dx,-dz);
    mesh.scale.set(cue.size,1,cue.size);
    mesh.visible=false;
    // Does not cast shadows, trigger splash rings, or render below the reflecting plane.
    mesh.renderOrder=3;
    group.add(mesh);
    return {cue,dx,dz,uniforms,mesh};
  });
  scene.add(group);
  const smooth=T.MathUtils.smoothstep;
  return (time:number)=>{
    for(const {cue,dx,dz,uniforms,mesh} of layers){
      const active=Number.isFinite(time)&&time>cue.at&&time<cue.end;
      const age=active?(time-cue.at)/(cue.end-cue.at):0;
      const ease=1-Math.pow(1-age,1.39);
      const offset=ease*cue.travel-TIP*cue.size;
      mesh.position.set(cue.x+dx*offset,Y,cue.z+dz*offset);
      mesh.visible=active;
      uniforms.uAge.value=age;
      uniforms.uOpacity.value=cue.strength*smooth(age,0,.17)*(1-smooth(age,.29,1));
    }
  };
}
