import * as T from 'three';

// A small plan-view bathymetry texture baked from the unchanged terrain meshes.
// R: depth (0–0.82 units), G: distance to the dry edge (0–2.1 units), B: actual
// submerged rock rather than sediment. No vertex or collider is added or moved.
type Bed={depth:T.DataTexture,bounds:T.Vector4};
const byScene=new WeakMap<T.Scene,Bed>();

export function bakeRiverBed(scene:T.Scene,terrain:readonly T.Mesh[],
    extent={width:640,height:260,x:-13,z:-5.2,spanX:26,spanZ:11.3}){
  const {width:W,height:H,x:X0,z:Z0,spanX,spanZ}=extent;
  const DX=spanX/W,DZ=spanZ/H;
  const ix=(x:number)=>Math.floor((x-X0)/DX);
  const iz=(z:number)=>Math.floor((z-Z0)/DZ);
  const height=new Float32Array(W*H).fill(-1);
  const rasterRock=new Uint8Array(W*H);
  const dist=new Float32Array(W*H).fill(2.1);
  for(const {geometry,name,userData} of terrain){
    const p=geometry.getAttribute('position'),indices=geometry.getIndex()!;
    const rock=(userData.bedRock??(name!=='Spit'))?255:0;
    for(let k=0;k<indices.count;k+=3){
      const a=indices.getX(k),b=indices.getX(k+1),c=indices.getX(k+2);
      const x=p.getX(a),y=p.getY(a),z=p.getZ(a);
      const ux=p.getX(b)-x,uy=p.getY(b)-y,uz=p.getZ(b)-z;
      const vx=p.getX(c)-x,vy=p.getY(c)-y,vz=p.getZ(c)-z;
      const denominator=ux*vz-uz*vx;
      if(Math.abs(denominator)<1e-11)continue;
      const minI=Math.max(0,ix(x+Math.min(0,ux,vx))),maxI=Math.min(W-1,ix(x+Math.max(0,ux,vx)));
      const minJ=Math.max(0,iz(z+Math.min(0,uz,vz))),maxJ=Math.min(H-1,iz(z+Math.max(0,uz,vz)));
      for(let j=minJ;j<=maxJ;j++){
        const t=Z0+(j+.5)*DZ-z;
        for(let i=minI;i<=maxI;i++){
          const s=X0+(i+.5)*DX-x;
          const f=(s*vz-t*vx)/denominator,g=(ux*t-uz*s)/denominator;
          if(Math.min(f,g)<0||f+g>1)continue;
          const h=y+f*uy+g*vy,n=j*W+i;
          if(h>height[n]){height[n]=h;rasterRock[n]=rock;}
        }
      }
    }
  }
  for(let k=0;k<dist.length;k++)if(height[k]>=-.008)dist[k]=0;
  const dD=Math.hypot(DX,DZ);
  // Chamfer distance makes the sediment shelf wrap around the actual edges of
  // the platforms and gravel, rather than assuming a straight shoreline.
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const k=j*W+i;
    if(i)dist[k]=Math.min(dist[k],dist[k-1]+DX);
    if(j)dist[k]=Math.min(dist[k],dist[k-W]+DZ);
    if(j&&i)dist[k]=Math.min(dist[k],dist[k-W-1]+dD);
    if(j&&i+1<W)dist[k]=Math.min(dist[k],dist[k-W+1]+dD);
  }
  for(let j=H-1;j>=0;j--)for(let i=W-1;i>=0;i--){
    const k=j*W+i;
    if(i+1<W)dist[k]=Math.min(dist[k],dist[k+1]+DX);
    if(j+1<H)dist[k]=Math.min(dist[k],dist[k+W]+DZ);
    if(j+1<H&&i)dist[k]=Math.min(dist[k],dist[k+W-1]+dD);
    if(j+1<H&&i+1<W)dist[k]=Math.min(dist[k],dist[k+W+1]+dD);
  }
  const texels=new Uint8Array(W*H*4);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const n=j*W+i,x=X0+(i+.5)*DX,z=Z0+(j+.5)*DZ,d=dist[n];
    const bottom=.093+d*(.37+.053*Math.sin(3*x-2*z)+.062*Math.sin(5*z+.8*x));
    const depth=Math.min(.82,bottom,Math.max(0,-height[n]));
    texels[n*4]=Math.round(255*depth/.82);
    texels[n*4+1]=Math.round(255*d/2.1);
    texels[n*4+2]=rasterRock[n];
    texels[n*4+3]=255;
  }
  const depth=new T.DataTexture(texels,W,H,T.RGBAFormat);
  depth.magFilter=depth.minFilter=T.LinearFilter;
  depth.needsUpdate=true;
  byScene.set(scene,{depth,bounds:new T.Vector4(X0,Z0,W*DX,H*DZ)});
}

const deep=new T.DataTexture(new Uint8Array([255,255,0,255]),1,1);
deep.needsUpdate=true;
const fallback:Bed={depth:deep,bounds:new T.Vector4(0,0,1,1)};
export const riverBed=(scene:T.Scene)=>byScene.get(scene)??fallback;
