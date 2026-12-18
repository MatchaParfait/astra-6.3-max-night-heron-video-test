import * as T from 'three';
import {clamp} from './pose';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function randGen(seed:number){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
const wash=`
float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453123);}
float noise(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`;
export function river(scene:T.Scene){
 const clock={value:0};
 const vertex='varying vec3 w; void main(){vec4 p=modelMatrix*vec4(position,1.0);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
 const water=new T.ShaderMaterial({uniforms:{t:clock},vertexShader:vertex,fragmentShader:`
  uniform float t;varying vec3 w;
  ${wash}
  void main(){
   float x=w.x,z=w.z,dist=length(cameraPosition-w);
   float n=noise(vec2(x*.55,z*1.8));
   float h=sin(z*22.0+x*.49+t*1.44+n*6.0)*.62+sin(z*37.0-x*.61-t*.93+n*4.5)*.27+sin(z*51.0+t*2.1+x*1.9)*.11;
   vec3 col=mix(vec3(.021,.055,.066),vec3(.105,.227,.244),.48 + .24*h + .20*n);
   float trail=exp(-pow((x-1.6+sin(z*.8)*.60)*.56,2.))*.75+exp(-pow((x+6.2+sin(z)*.27)*1.6,2.))*.16;
   float glint=pow(max(.0,.49+h*.43),7.)*(.40 + .60*noise(vec2(x*2.,z*7.)));
   vec3 accent=mix(vec3(.20,.42,.45),vec3(.78,.57,.33),clamp(trail,.0,1.));
   col+=glint*accent*(.82+trail*3.40);
   float bands=noise(vec2(x*.8,z*4.));
   col+=vec3(.033,.057,.060)*bands*.85;
   col=mix(col,vec3(.112,.169,.195),smoothstep(10.,48.,dist)*.83);
   gl_FragColor=vec4(col,1.);
  }`});
 const surface=new T.Mesh(new T.PlaneGeometry(160,145),water);surface.rotation.x=-Math.PI/2;surface.position.set(0,-.185,21);scene.add(surface);
 const rng=randGen(8123);
 const groundGeo=new T.PlaneGeometry(66,24,133,40); groundGeo.rotateX(-Math.PI/2);groundGeo.translate(0,0,-10.95);
 const gp=groundGeo.attributes.position;const groundCols:number[]=[];
 for(let i=0;i<gp.count;i++){
  const x=gp.getX(i),z=gp.getZ(i),front=z>0.22;
  const y=-.025+.038*Math.sin(x*1.79+z*.64)+.026*Math.sin(x*4.13+z*2.50)+.032*(rng()-.5)-(front?Math.pow((z-.22)*1.7,2)*.43:0);
  gp.setY(i,y);
  const tint=new T.Color(front?0x3d4239:0x293a36);tint.multiplyScalar(.68+rng()*.70);groundCols.push(tint.r,tint.g,tint.b);
 }
 groundGeo.setAttribute('color',new T.Float32BufferAttribute(groundCols,3));groundGeo.computeVertexNormals();
 const ground=new T.Mesh(groundGeo,new T.MeshStandardMaterial({vertexColors:true,roughness:.96}));scene.add(ground);
 const colors=[0x475250,0x404b49,0x515950,0x343e3e,0x535349,0x343e43,0x66685b];
 const rockGeometry=new T.IcosahedronGeometry(1,1);const p=rockGeometry.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=.92+.14*Math.sin(x*17+y*21+z*9);p.setXYZ(i,x*n,y*n,z*n);
 }
 rockGeometry.computeVertexNormals();
 const rocks=new T.InstancedMesh(rockGeometry,new T.MeshStandardMaterial({roughness:.9,flatShading:true}),520);
 const dummy=new T.Object3D();
 for(let i=0;i<520;i++){
  const x=(rng()-.5)*47,z=i<340?.77+(rng()-.45)*1.02:-1.5-rng()*13,s=i<340?.062+rng()*.18:.14+rng()*.57;
  dummy.position.set(x,-.104+(rng()-.35)*s*.40,z);dummy.scale.set(s*(.6+rng()*1.5),s*(.38+rng()*.55),s*(.8+rng()*.99));
  dummy.rotation.set(rng()*.4,rng()*6.28,rng()*.5);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);
  rocks.setColorAt(i,new T.Color(colors[Math.floor(rng()*colors.length)]));
 }
 scene.add(rocks);
 // Continuous painterly horizon built from orthographic-grade silhouettes in world space.
 const skyline=(z:number,base:number,height:number,color:number,seed:number)=>{
  const pr=randGen(seed);const points:T.Vector2[]=[new T.Vector2(-67,-3)];
  for(let i=0;i<=50;i++){const x=-67+2.68*i;const y=base+Math.sin(i*.26+seed)*height*.33+Math.sin(i*.077)*height*.29+pr()*height*.23;points.push(new T.Vector2(x,y));}
  points.push(new T.Vector2(67,-3));
  const shp=new T.Shape(points);const mesh=new T.Mesh(new T.ShapeGeometry(shp),new T.MeshBasicMaterial({color,fog:false,side:T.DoubleSide}));mesh.position.z=z;scene.add(mesh);
 };
 skyline(-49,3.8,2.4,0x2b434d,12);skyline(-40,2.35,2.1,0x263c44,37);skyline(-35,1.25,1.24,0x1a2e35,81);
 const moonGeo=new T.SphereGeometry(.77,24,16);
 const moonMat=new T.MeshBasicMaterial({color:0xf8dbac,fog:false});
 const moon=new T.Mesh(moonGeo,moonMat);moon.position.set(1.0,6.0,-56);moon.scale.setScalar(1.20);scene.add(moon);
 const halo=new T.Mesh(new T.PlaneGeometry(9,9),new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;void main(){float r=length(q);gl_FragColor=vec4(.86,.66,.40,.20*max(0.,exp(-r*4.)-.023));}'}));halo.position.set(1.0,6.0,-55.8);scene.add(halo);
 const stars:T.Vector3[]=[];
 for(let i=0;i<72;i++) stars.push(V((rng()-.5)*115,4.4+rng()*29,-61-rng()*5));
 const st=new T.Points(new T.BufferGeometry().setFromPoints(stars),new T.PointsMaterial({size:.050,color:0xc9d1c9,transparent:true,opacity:.57,fog:false}));scene.add(st);
 const lantern=new T.MeshStandardMaterial({color:0xc99957,emissive:0xf5b154,emissiveIntensity:1.5});
 const lampPoints:number[][]=[[-11,-17],[-8,-18],[-3.8,-20],[2.5,-21],[7.1,-19],[11.2,-16],[15,-19]];
 for(const [x,z] of lampPoints){
  const stand=new T.Mesh(new T.CylinderGeometry(.037,.043,1.44,7),new T.MeshStandardMaterial({color:0x26302e}));
  stand.position.set(x,.69,z);scene.add(stand);
  const l=new T.Mesh(new T.BoxGeometry(.13,.18,.12),lantern);l.position.set(x,1.46,z);scene.add(l);
  const gleam=halo.clone();gleam.scale.setScalar(.13);gleam.position.copy(l.position).add(V(0,0,.07));scene.add(gleam);
 }
 const poles=new T.Group();scene.add(poles);
 const stems=new T.InstancedMesh(new T.CylinderGeometry(.36,1,1,5),new T.MeshStandardMaterial({roughness:1}),800);
 const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.94,flatShading:true}),800);
 const tips=new T.InstancedMesh(new T.CapsuleGeometry(1,2,2,6),new T.MeshStandardMaterial({roughness:.88}),120);
 const stemsColors=[0xa28953,0x776345,0x84764a,0x535a3d,0xad9568];
 const stemsPos:T.Vector3[]=[];let A=0,B=0,C=0;
 for(let i=0;i<100;i++){
  const x=(rng()-.5)*50,z=i<74 ? -1.45-rng()*10 : .96+rng()*.25;
  if(z>0&&x>-7.1&&x<8.0 && rng()<.87)continue;
  const n=3+Math.floor(rng()*6);
  for(let j=0;j<n;j++){
   const b=V(x+(rng()-.5)*.46,-.08,z+(rng()-.5)*.28),height=.26+rng()*1.16;
   const tip=b.clone().add(V((rng()-.5)*height*.58,height,(rng()-.5)*height*.4));const delta=tip.clone().sub(b);
   dummy.position.copy(b).addScaledVector(delta,.5);dummy.quaternion.setFromUnitVectors(V(0,1,0),delta.clone().normalize());dummy.scale.set(.012,delta.length(),.013);dummy.updateMatrix();stems.setMatrixAt(A,dummy.matrix);stems.setColorAt(A,new T.Color(stemsColors[j%5]));A++;
   const leafP=b.clone().addScaledVector(delta,.42+rng()*.29);
   const leafDir=V((rng()>.5?1:-1)*(.7+rng()*.6),.30+rng()*.32,.3*(rng()-.5)).normalize();
   dummy.position.copy(leafP).addScaledVector(leafDir,.13);dummy.quaternion.setFromUnitVectors(V(0,1,0),leafDir);
   dummy.scale.set(.026,.18+rng()*.21,.013);dummy.updateMatrix();leaves.setMatrixAt(B,dummy.matrix);leaves.setColorAt(B,new T.Color(stemsColors[(j+2)%5]));B++;
   if(C<120&&rng()<.27){
    dummy.position.copy(tip);dummy.quaternion.setFromUnitVectors(V(0,1,0),delta.clone().normalize());dummy.scale.set(.025,.045+rng()*.025,.026);
    dummy.updateMatrix();tips.setMatrixAt(C,dummy.matrix);tips.setColorAt(C,new T.Color(j%2?0x83684c:0x89694e));C++;
   }
   stemsPos.push(tip);
  }
 }
 stems.count=A;leaves.count=B;tips.count=C;poles.add(stems,leaves,tips);
 const motes:T.Vector3[]=Array.from({length:42},()=>V((rng()-.5)*39,rng()*2.7+.15,(rng()-.5)*11));
 const mGeo=new T.BufferGeometry().setFromPoints(motes);
 const mMat=new T.PointsMaterial({color:0xfad399,size:.024,transparent:true,opacity:.45,depthWrite:false});
 const mObj=new T.Points(mGeo,mMat);scene.add(mObj);
 return (t:number)=>{
  clock.value=t;
  for(let i=0;i<motes.length;i++){
   const p=motes[i];mGeo.attributes.position.setXYZ(i,p.x+Math.sin(t*.5+i)*.21,p.y+Math.cos(t*.4+i*1.1)*.14,p.z+Math.sin(t*.31+i*3.4)*.17);
  }
  mGeo.attributes.position.needsUpdate=true;
 };
}
export function splash(scene:T.Scene,start:number,loc:T.Vector3,seed:number,loud=1){
 const ringGeo=new T.RingGeometry(.92,1,72).rotateX(-Math.PI/2);
 const rings=Array.from({length:4},()=>{
  const m=new T.MeshBasicMaterial({color:0x9abbb6,side:T.DoubleSide,transparent:true,depthWrite:false});
  const o=new T.Mesh(ringGeo,m);o.position.copy(loc);scene.add(o);return o;
 });
 const rng=randGen(seed);
 const drops=Array.from({length:24},()=>{
  const o=new T.Mesh(new T.SphereGeometry(.012+rng()*.015,7,5),new T.MeshStandardMaterial({color:0x779fa6,metalness:.18,roughness:.16}));
  scene.add(o); const angle=rng()*6.28,s=.17+rng()*.81,up=.9+rng()*1.47;
  return {o,x:Math.cos(angle)*s,z:Math.sin(angle)*s,y:up};
 });
 return (t:number)=>{
  for(let i=0;i<rings.length;i++){
   const o=rings[i],a=t-start-i*.09;o.visible=a>0&&a<1.16;
   if(o.visible){const s=.048+loud*(.57*a+.085*Math.sqrt(a));o.scale.set(s,1,s);o.material.opacity=.45*Math.pow(1-clamp(a/1.18),2);}
  }
  for(const d of drops){
   const a=t-start-.025,y=a*d.y-4.7*a*a;d.o.visible=a>0&&y>0;
   if(d.o.visible)d.o.position.set(loc.x+a*d.x*loud,loc.y+y*loud,loc.z+a*d.z*loud);
  }
 };
}
