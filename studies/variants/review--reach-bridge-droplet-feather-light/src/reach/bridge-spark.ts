import * as T from 'three';
import type {frameReachCast} from './sequence-cast';
import {beat} from '../pose';
import {WING_CUE} from './route';

type Cast=ReturnType<typeof frameReachCast>;
type Surface=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
type Gain={value:number};
// Standard/Physical shaders only. Keep the already approved anisotropy fix,
// bind a private material, and add energy before the existing ACES transform.
function mount(mesh:Surface,wing:boolean){
 const plain=mesh.material,lit=plain.clone(),gain:Gain={value:0};
 lit.customProgramCacheKey=()=>plain.customProgramCacheKey()+(wing?'/bridge-vane-1':'/bridge-bead-1');
 lit.onBeforeCompile=(program,renderer)=>{
  plain.onBeforeCompile(program,renderer);
  program.uniforms.bridgeGain=gain;
  const target='#include <opaque_fragment>';
  if(!program.fragmentShader.includes(target))throw Error('Expected r180 opaque_fragment.');
  if(wing){
   // flight.remex is indexed, unshared between vanes: 12 secondaries,
   // 10 primaries of 32 x 17 vertices, then 19 smaller 35 x 17 feathers.
   // The existing flex solver moves vertices but preserves these indices.
   program.vertexShader='varying vec3 vBridgeVane;\n'+program.vertexShader.replace(
    '#include <begin_vertex>',`#include <begin_vertex>
    float rawVane=float(gl_VertexID);
    float slotVane=floor(rawVane/544.);
    vBridgeVane=vec3(floor(mod(rawVane,544.)/17.)/31.,mod(rawVane,17.)/16.,slotVane-12.);
   `);
  }
  program.fragmentShader='uniform float bridgeGain;\n'+(wing?'varying vec3 vBridgeVane;\n':'')+
   program.fragmentShader.replace(target,`
   #if NUM_DIR_LIGHTS > 0
    vec3 keyToSource=directionalLights[0].direction;
    vec3 viewToEye=normalize(vViewPosition);
    ${wing?featherShader:dropletShader}
   #endif
   `+target);
 };
 return (value:number,shown:boolean)=>{
  const next=shown?lit:plain;
  // cue.at() animates droplet opacity on the material used last frame.
  // Carry it over exactly on each seek, A/B toggle or gate transition.
  if(!wing)next.opacity=mesh.material.opacity;
  gain.value=value;mesh.material=next;
 };
}

// A pin catching the key and a much fainter sky-side meniscus. Keep the
// original sphere normals, opacity, velocity, diameter and depth testing.
const dropletShader=`
 float pin=max(0.,dot(normal,normalize(viewToEye+keyToSource)));
 float edge=pow(1.-abs(dot(normal,viewToEye)),2.);
 float facing=max(0.,dot(normal,keyToSource));
 vec3 ice=vec3(.27,.38,.43)*edge*(.25+.75*facing);
 vec3 spec=vec3(2.24,1.70,1.02)*pow(pin,13.)+vec3(.27,.233,.184)*pow(pin,3.);
 outgoingLight+=bridgeGain*(spec+ice);
`;

// Restrict to tips and discontinuous portions of the light-facing barb
// margin; vary the shoulder of the pulse by strip, never by frame count.
const featherShader=`
 float vaneI=floor(vBridgeVane.z+.5);
 if(vaneI>=2.&&vaneI<=9.){
  float u=vBridgeVane.x,v=vBridgeVane.y;
  float streak=.5+.5*cos(2.87*vaneI+.22);
  float phase=bridgeGain-.010*vaneI;
  float pulse=smoothstep(.553,.652,phase)*(1.-smoothstep(.679,.769,phase));
  float lip=smoothstep(.754,.943,v)+.28*(1.-smoothstep(.045,.146,v));
  float border=smoothstep(.910,.986,u);
  float edge=max(lip,border*.75)*smoothstep(.49,.83,u);
  float incidence=abs(dot(normal,keyToSource));
  float fiber=.52+.48*smoothstep(-.91,.62,cos(32.*u+vaneI*1.71+v*.91));
  float weight=pulse*edge*fiber*(.25+.75*streak)*(.39+.61*incidence);
  outgoingLight+=vec3(.128,.087,.043)*weight;
 }
`;

export function makeBridgeSpark(cast:Cast){
 const bird=cast.sites.find(b=>b.root.name.startsWith('4 '));
 if(!bird)throw Error('Missing three-plumed bridge actor');
 const fans:Surface[]=[];
 bird.root.traverse(o=>{
  if(o instanceof T.Mesh&&o.material instanceof T.MeshPhysicalMaterial&&o.parent?.children[2]===o
     &&o.parent.parent?.scale.x===-1&&o.geometry.attributes.position.count===(22*32+19*35)*17)fans.push(o);
 });
 if(fans.length!==1||cast.bridgeCue.droplets.length!==6)throw Error('Bridge actor topology changed.');
 const glint=mount(fans[0],true);
 const drops=[0,2,5].map(i=>mount(cast.bridgeCue.droplets[i],false));
 return (physicalTime:number,enable:boolean)=>{
  const p=physicalTime-WING_CUE;
  glint(p,enable&&p>.556&&p<.868);
  drops[0](beat(p,.057,.117,.147,.210),enable&&p>.053&&p<.218);
  drops[1](.80*beat(p,.098,.151,.182,.234),enable&&p>.091&&p<.240);
  drops[2](.91*beat(p,.139,.190,.213,.260),enable&&p>.132&&p<.267);
 };
}
