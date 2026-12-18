// A small fixed-focus rehearsal set. It is not the feature terrain or camera.
import * as T from 'three';
import {random,V,C,surface} from '../loft';
import {stoneSurface} from '../blockout/rock-surface';
import {ease} from '../pose';

function outOfFocusBank(){
  const canvas=document.createElement('canvas');
  const w=canvas.width=1728,h=canvas.height=980;
  const ctx=canvas.getContext('2d')!,rand=random(822);
  const sky=ctx.createLinearGradient(0,0,0,h);
  ['#50635a','#324341','#142b30','#112026'].forEach((c,i)=>sky.addColorStop(i/3,c));
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  const glow=ctx.createRadialGradient(1560,70,1,1560,70,973);
  glow.addColorStop(0,'#e8b266c0');glow.addColorStop(.58,'#c8985b2d');
  glow.addColorStop(1,'#212b2c00');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  const stroke=(x:number,y:number,r:number,color:string)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
  };
  const dark=['#152422','#213939','#162f31','#213439','#314f43'];
  for(let i=0;i<530;i++){
    const x=w*rand(),y=h*rand(),r=11+116*rand();
    ctx.globalAlpha=.035+.123*rand();
    stroke(x,y,r,dark[i%dark.length]);
  }
  ctx.globalAlpha=1;
  for(let i=0;i<115;i++){
    const x=rand()*w,bright=rand()<.18;
    const fall=x+(rand()-.42)*590;
    ctx.strokeStyle=bright?'#dbb36625':'#18251e45';
    ctx.lineWidth=rand()*27+2;ctx.beginPath();ctx.moveTo(x,h);
    ctx.quadraticCurveTo(x+12,h*.60,fall,rand()*h*.72-128);ctx.stroke();
  }
  // Blur once at setup, not a full screen blur of the bird on every frame.
  const plate=document.createElement('canvas');plate.width=w;plate.height=h;
  const dst=plate.getContext('2d')!;
  dst.fillStyle='#18272a';dst.fillRect(0,0,w,h);
  dst.filter='blur(29px)';dst.drawImage(canvas,-76,-64,w+152,h+128);dst.filter='none';
  for(let i=0;i<74;i++){
    const x=rand()**.39*w,y=rand()*.63*h-45,r=rand()**2*54+9;
    const g=dst.createRadialGradient(x,y,r*.25,x,y,r);
    const gold=x>1040;
    g.addColorStop(0,gold?'#ffe7ad1e':'#b9ccbb18');
    g.addColorStop(.72,gold?'#ffe7ad20':'#b9ccbb12');
    g.addColorStop(1,'#ffe7ad00');
    dst.fillStyle=g;dst.fillRect(x-r,y-r,r*2,r*2);
  }
  const tex=new T.CanvasTexture(plate);tex.colorSpace=T.SRGBColorSpace;return tex;
}

export function dressing(scene:T.Scene){
  scene.background=outOfFocusBank();
  const rand=random(290),{sin,cos,PI}=Math;
  scene.add(new T.HemisphereLight(0xe4f0fb,0xaab8bd,1.57));
  const sun=new T.DirectionalLight(0xffdb9c,4.21);
  sun.position.set(3.2,3.6,-4.2);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.004;sun.shadow.bias=-.00032;
  Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.1,far:14});
  sun.shadow.camera.updateProjectionMatrix();scene.add(sun);
  const fill=new T.DirectionalLight(0xe4eef6,1.25);fill.position.set(-4.5,3.4,3.4);scene.add(fill);
  const silk=new T.DirectionalLight(0xd7eaff,.81);silk.position.set(-4,3,-5);scene.add(silk);
  // Keep the central contact patch level; break only the eroded edges.
  function stone(x:number,z:number,y:number,rx:number,rz:number){
    const seed=rand()*6.28;
    const geo=surface(52,149,(u,v)=>{
      const a=v*2*PI;
      const h=ease(u,.566,.978),r=(u*.99+sin(u*PI)*.144)*
        (1+.08*cos(3*a+seed)+.055*sin(5*a-seed)+.024*cos(9*a+seed)+.009*cos(14*a));
      const d=ease(u,.44,.9)*(.008*sin(a*18+u*6)+.011*sin(5*a+seed));
      const p=V(x+rx*r*cos(a),y-(y+.13)*h*(1+.23*cos(a*4+seed))+d,z+rz*r*sin(a));
      return [p,C(0x676459).multiplyScalar((1-.56*h)*(.888+.10*sin(a*4+u*33)+.036*rand()))];
    },true);
    const frame=new Float32Array(4*geo.getAttribute('position').count);
    for(let i=0;i<frame.length;i+=4){frame[i]=x;frame[i+1]=z;frame[i+2]=seed;frame[i+3]=seed/(2*PI);}
    geo.setAttribute('strataFrame',new T.BufferAttribute(frame,4));
    const mesh=new T.Mesh(geo,stoneSurface);mesh.receiveShadow=true;scene.add(mesh);
  }
  stone(0,0,.216,1.32,1.01);stone(-1.12,-.36,.124,.72,.58);stone(.97,.18,.145,.69,.58);
  stone(-.93,.72,.068,.33,.38);stone(1.65,-.12,.054,.24,.21);
  const water=new T.Mesh(new T.PlaneGeometry(150,150),new T.ShaderMaterial({
    uniforms:{clock:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`varying vec3 world; uniform float clock;
      void main(){
        vec2 q=world.xz;float dz=distance(cameraPosition.xz,q);
        float swell=sin(3.1*q.x+2.7*q.y+clock)+.7*sin(5.1*q.x-6.6*q.y+clock*.7);
        float a=sin(q.x*1.7+q.y*31.-clock*2.5+2.1*swell)
          +.51*cos(q.x*14.+q.y*56.+clock*2.+3.2*swell)
          +.19*cos(q.x*23.7-q.y*39.3-clock*1.4+swell*4.);
        float steps=sin(5.1*q.x+2.3*q.y+clock*1.3+sin(q.x*12.-clock)*.37+swell);
        float fleck=smoothstep(1.07,1.6,a)*smoothstep(.24,1.,steps);
        vec3 lake=vec3(.018,.041,.045)+vec3(.006,.011,.011)*(a+.7*swell);
        float sun=exp(-.75*pow(abs(q.x-1.97),1.24));
        lake+=vec3(.62,.37,.12)*fleck*(.042+sun*.63)*smoothstep(0.,.86,dz/6.);
        float dist=length(q);
        gl_FragColor=vec4(mix(lake,vec3(.018,.032,.037),smoothstep(.9,3.9,dist)),1.-smoothstep(1.,5.2,dist));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  water.rotation.x=-PI*.5;scene.add(water);
  // The low contact splash precedes the flung droplets. No continuous
  // emitter, and no randomness on seek or replay.
  const glass=new T.MeshStandardMaterial({color:0xbac4cd,roughness:.13,metalness:.2,
    emissive:0xffd592,emissiveIntensity:.12,transparent:true,opacity:.61});
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,10,7),glass,31);
  drops.frustumCulled=false;scene.add(drops);
  const track=Array.from({length:drops.count},(_,i)=>{
    const big=i<6;
    return {r:big?.014+rand()*.005:.004+rand()*.0065,
      delay:rand()*.079,dx:rand()*2.4-.731,dz:rand()*1.83-1,dy:(big?3.3:1.55)+rand()*2.67};
  });
  const dummy=new T.Object3D(),Y=V(0,1,0);
  return (p:number)=>{
    water.material.uniforms.clock.value=p;
    drops.visible=p>=0&&p<.8;
    if(!drops.visible)return;
    track.forEach(({r,delay,dx,dy,dz},i)=>{
      const t=p-delay,up=dy*t-9.7*t*t;
      dummy.position.set(-.46+t*dx,.224+up,.39+t*dz);
      dummy.scale.set(r,1.33*r,r).multiplyScalar(t>=0&&up>0?1:0);
      dummy.quaternion.setFromUnitVectors(Y,V(dx,dy-19.4*t,dz).normalize());
      dummy.updateMatrix();drops.setMatrixAt(i,dummy.matrix);
    });
    drops.instanceMatrix.needsUpdate=true;
  };
}
