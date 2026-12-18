import * as T from 'three';

export const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
export const C=(c:number)=>new T.Color(c);
const {PI,sin,cos,pow,abs}=Math;
const {lerp,smoothstep:fade,clamp}=T.MathUtils;

// Closed lofts use a common cross section all the way from the breast to the tail.
// A hand-drawn profile gives independent control over the back and belly curves.
type Profile = readonly (readonly number[])[];
export function section(rows:Profile,u:number) {
 const n=rows.length-1,s=clamp(u,0,1)*n;
 const k=Math.min(n-1,Math.floor(s)),t=s-k;
 const a=rows[Math.max(0,k-1)],b=rows[k],c=rows[k+1],d=rows[Math.min(n,k+2)];
 return b.map((x,i)=>x+.5*t*((c[i]-a[i])+t*(2*a[i]-5*x+4*c[i]-d[i]+t*(3*x-a[i]-3*c[i]+d[i]))));
}
type Surface=(u:number,v:number)=>[T.Vector3,T.Color];
export function surface(n:number,m:number,at:Surface,closed=false){
 const positions:number[]=[],indices:number[]=[],colors:number[]=[],uv:number[]=[];
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  const [p,c]=at(i/n,j/m);
  positions.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);uv.push(i/n,j/m);
  const q=i*(m+1)+j;
  if(i<n && j<m)indices.push(q,q+m+1,q+1,q+1,q+m+1,q+m+2);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(indices);g.computeVertexNormals();
 if(closed){
  const a=g.getAttribute('normal');
  for(let j=0;j<=n;j++){
   const k=j*(m+1);
   const normal=new T.Vector3().fromBufferAttribute(a,k).add(new T.Vector3().fromBufferAttribute(a,k+m)).normalize();
   a.setXYZ(k,normal.x,normal.y,normal.z);a.setXYZ(k+m,normal.x,normal.y,normal.z);
  }
 }
 return g;
}

/** Deterministic cuticular and feather grain, not a photographic texture. */
export function random(seed=91){
 let state=seed;
 return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
}
export function stitch(g:T.BufferGeometry,n:number,m:number){
 const a=g.getAttribute('normal');
 for(let j=0;j<=n;j++){
  const k=j*(m+1);
  const v=new T.Vector3().fromBufferAttribute(a,k).add(new T.Vector3().fromBufferAttribute(a,k+m)).normalize();
  a.setXYZ(k,v.x,v.y,v.z);a.setXYZ(k+m,v.x,v.y,v.z);
 }
 a.needsUpdate=true;
}
