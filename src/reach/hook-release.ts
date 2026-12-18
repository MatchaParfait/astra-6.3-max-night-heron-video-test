import * as T from 'three';
import type {makeHeron} from '../bird';
import {stitch} from '../loft';
import {beat} from '../pose';

type Bird = ReturnType<typeof makeHeron>;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

/** Call just after the normal actors.pose(t), never in place of the foot
 * and fish solvers. Only #5's freshly lofted coat and folded wings change.
 * The mirror is separate from the flight hinge, which keeps the original
 * animation: restoring identity makes backwards seeking / instant A-B safe.
 */
export function makeHookRelease(bird:Bird){
  const ground=bird.head.parent!;
  const coat=ground.getObjectByName('Continuous folded throat, crown, back & wedge') as T.Mesh<T.BufferGeometry>;
  const mirrors=ground.children[0].children[0].children;
  const cols=88,rows=130;
  if (bird.root.name!=='5 回钩'||mirrors.length!==2||
      coat?.geometry.getAttribute('position').count!==(cols+1)*(rows+1))
    throw new Error('Expected R3.3 folded #5');
  const axis=V(0,.389,-.991);
  const wing=mirrors.map(m=>({m,side:Math.sign(m.scale.x)}));
  const rib=Array.from({length:cols+1},(_,j)=>{
    const a=j*Math.PI*2/cols;
    const back=(1-Math.cos(a))*.5;
    return {back,x:-Math.sin(a),sternum:(1-back)**1.75};
  });
  return (t:number,enabled:boolean)=>{
    for(const {m} of wing){m.position.set(0,0,0);m.quaternion.identity();}
    if(!enabled||t<=154.04||t>=157.41)return;

    // The breast starts the intake. Let the nape follow, then the shoulder
    // lift into the hold. The release is faster and leads the outgoing air.
    const air=beat(t,154.04,154.78,155.17,156.22)
             -.135*beat(t,155.77,156.29,156.32,157.22);
    const arch=beat(t,154.16,154.96,155.23,155.84)
              -.26*beat(t,155.58,155.93,155.98,156.94);

    // The raised edge of the folded wing rakes back, revealing the light
    // breast. Keep the far side quiet and delay the small tip follow-through.
    for(const {m,side} of wing){
      const far=side>0,clock=t-(far?.061:0);
      const lift=beat(clock,154.33,154.99,155.28,155.78);
      const drop=beat(clock,155.56,155.85,155.88,156.81);
      const elbow=beat(clock,154.40,155.10,155.40,156.08);
      const ends=beat(clock,154.74,155.24,155.53,156.23)
                -.36*beat(clock,155.94,156.31,156.36,157.34);
      const amplitude=far?.77:1;
      m.rotation.set(amplitude*(-.194*lift+.068*drop),0,
        -side*amplitude*.068*elbow,'ZXY');
      m.position.copy(axis).applyQuaternion(m.quaternion).negate().add(axis);
      m.position.y+=amplitude*.041*ends;
      m.position.z+=amplitude*(.025*lift-.015*ends);
      m.position.x+=side*amplitude*.014*ends;
    }

    // The nape slides over the raised shoulder. The forward-most lit
    // contour must move too: the old side-only deformation was invisible
    // where the camera could see the most white. Fair into the original
    // skull before rib 17. Neither the head, beak, grip nor feet is edited.
    const g=coat.geometry,p=g.getAttribute('position');
    for(let i=20;i<85;i++){
      const u=i/5;
      const spine=beat(u,3.9,8.9,10.6,16.95)*arch;
      const breast=beat(u,8.5,11.7,13.52,16.95)*air;
      const collar=beat(u,10.1,13.3,14.15,16.95)*arch;
      for(let j=0;j<=cols;j++){
        const {back,x,sternum}=rib[j],k=i*(cols+1)+j;
        const shoulder=spine*back**1.1;
        p.setXYZ(k,p.getX(k)+x*(.029*breast+.016*shoulder),
          p.getY(k)+.121*shoulder+.030*breast*sternum+.008*collar,
          p.getZ(k)+.094*breast*sternum-.027*shoulder+.018*collar*(1-back));
      }
    }
    p.needsUpdate=true;g.computeVertexNormals();stitch(g,rows,cols);
  };
}
