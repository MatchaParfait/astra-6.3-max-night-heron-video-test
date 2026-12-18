import * as T from 'three';
import {makeDetailedHeron} from '../bird';
import {applyAdultFeatherFinish} from '../adult-feather-finish';

const {sin, cos, PI} = Math;
const up = new T.Vector3(0, 1, 0);
const hinges = [0, .56, 1.15, 1.76];

// Bake a private copy of the open morph in wing coordinates: span, lift,
// chord. In particular the independent primary fan has its own local offset.
// Never write a morph or a skin weight into a perched bird's shared geometry.
function openSkin(mesh: T.Mesh) {
 const g = mesh.geometry.clone();
 const positions = g.getAttribute('position'), normals = g.getAttribute('normal');
 const p = g.morphAttributes.position?.[0] ?? positions;
 const n = g.morphAttributes.normal?.[0] ?? normals;
 const indices = new Uint16Array(4 * p.count), weights = new Float32Array(4 * p.count);
 for (let i = 0; i < p.count; i++) {
  const span = -(p.getZ(i) + mesh.position.z);
  positions.setXYZ(i, span, -p.getX(i)-mesh.position.x, p.getY(i)+mesh.position.y);
  normals.setXYZ(i, -n.getZ(i), -n.getX(i), n.getY(i));
  // Each feather crosses at most one soft hinge per vertex. Feather roots
  // and their coverts therefore keep touching through the recovery stroke.
  const j = span < .85 ? 1 : span < 1.46 ? 2 : 3;
  const w = T.MathUtils.smoothstep(span, hinges[j]-.256, hinges[j]+.256);
  indices[i*4] = j-1;
  indices[i*4+1] = j;
  weights[i*4] = 1-w;
  weights[i*4+1] = w;
 }
 g.morphAttributes = {};
 g.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4));
 g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
 g.computeBoundingSphere();
 return g;
}

function flightWing(body: T.Group, side: number, pieces: {geometry:T.BufferGeometry,material:T.Material|T.Material[]}[]) {
 const mirror = new T.Group();
 mirror.name = side > 0 ? 'Flight right' : 'Flight left';
 const bones = hinges.map((x,i) => {
  const b = new T.Bone();
  b.position.x = x - (hinges[i-1] ?? 0);
  b.name = ['Shoulder','Elbow','Wrist','Primaries'][i];
  return b;
 });
 mirror.add(bones[0]);
 for (let i = 1; i < bones.length; i++) bones[i-1].add(bones[i]);
 mirror.updateMatrixWorld(true);
 const skeleton = new T.Skeleton(bones);
 for (const {geometry,material} of pieces) {
  const skin = new T.SkinnedMesh(geometry, material);
  skin.bind(skeleton);
  skin.frustumCulled = false;
  mirror.add(skin);
 }
 mirror.scale.x = side;
 mirror.position.set(.225 * side, .109, .18);
 body.add(mirror);
 const [shoulder, elbow, wrist, fingers] = bones;
 return (phase: number, amplitude: number, t: number) => {
  const p = phase + side*.012*sin(2.1*t+.7);
  const drive = sin(p), fold = Math.min(0, drive)**2;
  // Absolute elevation targets. Shoulder leads both turns; the wrist
  // comes forward on the way up while the primaries trail and cup inward.
  const a = .132 + .83*amplitude*cos(p);
  const b = .080 + .923*amplitude*cos(p-.20) + .085*fold;
  const c = .012 + .994*amplitude*cos(p-.52) - .38*fold;
  const d = .025 + .928*amplitude*cos(p-.74) - .43*fold;
  shoulder.rotation.set(-.024-.046*drive, .156+.21*fold, a,'YZX');
  elbow.rotation.set(.055*drive, -.299-.48*fold, b-a,'ZYX');
  wrist.rotation.set(-.062*drive+.088*fold, .277+.53*fold, c-b,'ZYX');
  fingers.rotation.set(.061*sin(p-.7), .051+.079*fold, d-c,'ZYX');
 };
}

function link(o: T.Object3D, a: T.Vector3, b: T.Vector3) {
 const delta = b.clone().sub(a);
 o.position.copy(a);
 o.scale.y = delta.length();
 o.quaternion.setFromUnitVectors(up, delta.normalize());
}

// Public frame: +X forwards, +Y up, origin at sternum. Only the children
// are animated: a shot can set world position, scale and orientation freely.
export function createAirborneRig() {
 const root = new T.Group(), forward = new T.Group(), sway = new T.Group(), loft = new T.Group();
 root.name = 'Night heron / cruise';
 forward.rotation.y = PI/2;
 root.add(forward);
 forward.add(sway);
 sway.add(loft);
 const bird = makeDetailedHeron(new T.Scene(), new T.Vector3(), 0);
 // Apply the approved B feather response while the source rig is intact.
 applyAdultFeatherFinish(bird.root);
 bird.pose({wings:1, neck:.06, pitch:-.409, headLift:-.158},0);
 loft.add(bird.root);
 // Rebase around the chest rather than the ground plane; let the folded
 // neck and head ride forward into the breast, not above it like a perch.
 loft.scale.y = .73;
 bird.root.rotation.x = .328;
 bird.root.position.set(0, -.8, .039).applyQuaternion(bird.root.quaternion);
 const grounded = bird.head.parent!;
 const top = grounded.children[0]?.children[0];
 const pivot = top?.children[0]?.children[0];
 const legs = grounded.children.slice(-8);
 const contact = bird.root.children[0];
 if (!(contact instanceof T.Mesh) || !(contact.geometry instanceof T.PlaneGeometry) ||
     pivot?.children.length !== 3 || pivot.children.some(m => !(m instanceof T.Mesh)) ||
     legs.some((m,i) => i%4 === 3 ? !(m instanceof T.Group) : !(m instanceof T.Mesh))) {
  throw new Error('Expected adult feather and foot layout for flight');
 }
 const pieces = (pivot.children as T.Mesh[]).map(m => ({geometry:openSkin(m),material:m.material}));
 top.removeFromParent();
 contact.removeFromParent(); // no ground contact shadow
 const wings = [-1,1].map(s => flightWing(sway,s,pieces));
 const plumes = bird.head.getObjectByName('Nape Plumes')?.children ?? [];
 // Flatten the long toes into two slim bundles, with the original claws.
 for (const [i,s] of [-1,1].entries()) {
  const [thigh,shin,ankle,foot] = legs.slice(4*i,4*i+4);
  sway.add(thigh,shin,ankle,foot);
  const hip = new T.Vector3(.102*s,-.167,-.49);
  ankle.position.set(.091*s,-.227,-.822);
  foot.position.set(.073*s,-.275,-1.148+s*.015);
  link(thigh,ankle.position,hip);
  link(shin,foot.position,ankle.position);
  foot.scale.x = s*.265;
  foot.rotation.set(-.104,PI+s*.021,0);
 }

 // USFWS American Birds 5, 08:04–08:06: about 8–9 frames per cycle
 // at 30 fps. The phase law is analytic: replay, pause and scrub agree.
 function update(seconds: number) {
  const t = seconds;
  const oscillator = 2*PI*3.43*t + .23*sin(3.13*t) + .08*sin(5.4*t);
  const phase = oscillator + .079*sin(2*oscillator-.60);
  const amplitude = .982 + .037*sin(2.76*t-.36) + .021*cos(4.84*t);
  for (const wing of wings) wing(phase,amplitude,t);
  sway.position.y = -.036*cos(phase-.52) + .011*sin(3.16*t);
  sway.rotation.x = -.021 + .012*sin(phase-.53) + .011*sin(2.24*t);
  sway.rotation.z = .027*sin(2.07*t-.43) + .007*sin(phase+.15);
  for (let i=0;i<plumes.length;i++) plumes[i].rotation.x = .19 + .021*sin(phase-.78-i*.27);
 }
 update(0);
 return {root,update};
}
