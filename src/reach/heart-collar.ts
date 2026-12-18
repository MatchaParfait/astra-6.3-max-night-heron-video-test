import type * as T from 'three';
import type {makeHeron} from '../bird';
import {stitch} from '../loft';
import {ease} from '../pose';

type Bird=ReturnType<typeof makeHeron>;
type Collar=T.Mesh<T.BufferGeometry>;
const found=new WeakMap<Bird,Collar>();

/** Fair the existing ventral loft where a large yaw rolls the old chin
 * ring into a sharp little lip. This runs on the already-approved pose,
 * never on neutral models or on another bird. It moves only chart rows
 * between the two fixed end rings and leaves the crown material alone. */
export function softenGularTurn(bird:Bird){
 const range=ease(Math.abs(bird.head.rotation.y),.56,1.40);
 if(!range)return;
 let coat=found.get(bird);
 if(!coat){
   coat=bird.head.parent!.getObjectByName('Continuous folded throat, crown, back & wedge') as Collar;
   if(!coat?.geometry)throw Error('The target head must use the approved continuous throat surface');
   found.set(bird,coat);
 }
 const g=coat.geometry,attr=g.getAttribute('position');
 const rings=130,segments=88,w=segments+1,first=74,last=97,span=last-first;
 if(attr.count!==(rings+1)*w)throw Error('Unexpected collar chart dimensions');
 // v=0 & v=1 meet under the throat. Preserve the upper cheek, crest and
 // dark saddle. Both copies of the under-throat vertex get the same value.
 for(let j=0;j<=segments;j++){
   const v=j/segments,edge=Math.min(v,1-v);
   const chin=range*(1-ease(edge,.238,.393));
   if(!chin)continue;
   const a=first*w+j,b=last*w+j;
   const p=[attr.getX(a),attr.getY(a),attr.getZ(a)];
   const q=[attr.getX(b),attr.getY(b),attr.getZ(b)];
   // End tangents come from the original rows on the preserved sides.
   // Sample over two rows to avoid continuing a local dimple at the ends.
   const tail=a-2*w,cap=b+2*w;
   const q0=[attr.getX(tail),attr.getY(tail),attr.getZ(tail)];
   const q1=[attr.getX(cap),attr.getY(cap),attr.getZ(cap)];
   const inTangent=p.map((x,i)=>(x-q0[i])*span*.5);
   const outTangent=q.map((x,i)=>(q1[i]-x)*span*.5);
   for(let i=first+1;i<last;i++){
     const u=(i-first)/span,u2=u*u,u3=u2*u;
     // No displacement added at either end, and the edge fades round the
     // jaw instead of introducing a second seam on the side of the cheek.
     const weight=chin;
     const k=i*w+j,current=[attr.getX(k),attr.getY(k),attr.getZ(k)];
     const fair=p.map((x,n)=>x*(2*u3-3*u2+1)+inTangent[n]*(u3-2*u2+u)
       +q[n]*(-2*u3+3*u2)+outTangent[n]*(u3-u2));
     const dx=fair[0]-current[0],dy=fair[1]-current[1],dz=fair[2]-current[2];
     const d=Math.hypot(dx,dy,dz);
     const clamp=d>.105?.105/d:1;
     const speed=weight*clamp;
     attr.setXYZ(k,current[0]+dx*speed,current[1]+dy*speed,current[2]+dz*speed);
   }
 }
 attr.needsUpdate=true;
 g.computeVertexNormals();stitch(g,rings,segments);
}
