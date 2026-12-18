import * as T from 'three';

export type Blade={first:number,tip:number,root:T.Vector3,dir:number,stem:boolean};

// The near-bank weather shared by the reeds and by the crown filaments.
export const shoreWindDelay=(x:number,z:number,height:number)=>.55*x+.24*z+.17*height;
export const shoreWindGust=(time:number)=>.59+.41*Math.sin(.79*time+.43*Math.sin(.41*time));
export const shoreWindSweep=(time:number)=>.036*Math.sin(1.64*time);
export const shoreWindCrossRatio=.29;

// Only the story player calls this. Keep one mesh for the camera, reflector,
// shadows and visibility rays; small bends keep the original shading normals.
export function reedWind(geometry:T.BufferGeometry,blades:Blade[]){
  const pos=geometry.getAttribute('position') as T.BufferAttribute;
  const rest=pos.array.slice(),flex=new Float32Array(pos.count);
  const spans=blades.map(({first,tip,root,dir,stem},i)=>{
    const last=blades[i+1]?.first??pos.count;
    const h=pos.getY(tip)-root.y;
    const scrim=root.z>1.2&&root.x>4.6&&root.x<7.5;
    // The right-hand thicket braces its lower stalks against one another.
    // Keep the fish's 72.45s sightline at y=1.22 fixed; tips above it still move.
    const brace=scrim?1.40*T.MathUtils.smoothstep(root.x,6.12,6.54):0;
    const scale=(scrim?.39:1)*(stem?.76:1)/h;
    for(let j=first+2;j<last;j++){
      // Two root vertices stay fixed; the whole seed head follows its stem tip.
      flex[j]=scale*Math.max(0,pos.getY(Math.min(j,tip))-root.y-brace)**2;
    }
    return {first,last,delay:shoreWindDelay(root.x,root.z,h),
      phase:dir+root.x*2.7+root.z*1.3,rate:2.35+2.9/(h+.52),
      slopeX:(pos.getX(tip)-root.x)/h,slopeZ:(pos.getZ(tip)-root.z)/h};
  });
  pos.setUsage(T.DynamicDrawUsage);
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius+=.20;
  return (time:number)=>{
    for(const {first,last,delay,phase,rate,slopeX,slopeZ} of spans){
      const t=time-delay;
      const gust=shoreWindGust(t);
      const dx=shoreWindSweep(t)+gust*(.025+.017*Math.sin(rate*t+phase));
      const dz=shoreWindCrossRatio*dx+.013*Math.sin(2.02*t+phase);
      const dy=-slopeX*dx-slopeZ*dz;
      for(let j=first+2;j<last;j++){
        const k=j*3,w=flex[j];
        pos.array[k]=rest[k]+w*dx;
        pos.array[k+1]=rest[k+1]+w*dy;
        pos.array[k+2]=rest[k+2]+w*dz;
      }
    }
    pos.needsUpdate=true;
  };
}
