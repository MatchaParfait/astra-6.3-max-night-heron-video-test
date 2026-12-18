import * as T from 'three';
import {riverBed} from '../blockout/shallows';

/**
 * Fixed world-space shadows. The bathymetry texture's spare alpha stores
 * light visibility on Y=0: the pier, branches and rock edges darken the
 * water on the same side even when the camera crosses the point. Do not
 * freeze wind-blown leaves or moving animals into this static projection.
 */
export function traceShade(scene:T.Scene,casters:T.Mesh[],sun:T.Vector3,openReach=false){
  const {depth,bounds}=riverBed(scene);
  const {width:w,height:h}=depth.image;
  const data=depth.image.data as Uint8Array;
  const covered=new Uint8Array(w*h),tent=new Uint8Array(w*h);
  for(const {geometry,name} of casters){
    const p=geometry.attributes.position,f=geometry.index;
    const xs=new Float32Array(p.count),ys=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const d=Math.max(0,p.getY(i))/sun.y;
      xs[i]=(p.getX(i)-d*sun.x-bounds.x)*w/bounds.z;
      ys[i]=(p.getZ(i)-d*sun.z-bounds.y)*h/bounds.w;
    }
    for(let k=0;k<(f?f.count:p.count);k+=3){
      const a=f?f.getX(k):k,b=f?f.getX(k+1):k+1,c=f?f.getX(k+2):k+2;
      const high=Math.max(p.getY(a),p.getY(b),p.getY(c));
      if(high<=0)continue;
      // On a wide water plane, unresolved upper twigs without their leaves
      // read as wire shadows to the horizon. Keep the larger low wood and
      // fade the minute twig projection; the live reflector retains crowns.
      const opacity=openReach&&name.startsWith('Willow')?
        Math.round(255*(1-T.MathUtils.smoothstep(high,1.8,5.2))):255;
      if(!opacity)continue;
      const x=xs[a],y=ys[a],ux=xs[b]-x,uy=ys[b]-y,vx=xs[c]-x,vy=ys[c]-y;
      const det=ux*vy-vx*uy;
      if(Math.abs(det)<1.e-7)continue;
      const l=Math.max(0,Math.floor(x+Math.min(0,ux,vx)));
      const r=Math.min(w-1,Math.floor(x+Math.max(0,ux,vx)));
      const t=Math.max(0,Math.floor(y+Math.min(0,uy,vy)));
      const bottom=Math.min(h-1,Math.floor(y+Math.max(0,uy,vy)));
      for(let j=t;j<=bottom;j++)for(let i=l;i<=r;i++){
        const idx=j*w+i;
        if(covered[idx]>=opacity)continue;
        const dx=i+.5-x,dy=j+.5-y;
        const s=(dx*vy-dy*vx)/det,v=(dy*ux-dx*uy)/det;
        if(s>=0&&v>=0&&s+v<=1)covered[idx]=opacity;
      }
    }
  }
  for(let j=0;j<h;j++)for(let i=1;i<w-1;i++){
    const k=j*w+i;
    tent[k]=(covered[k-1]+2*covered[k]+covered[k+1])/4;
  }
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
    const k=j*w+i;
    data[k*4+3]=255-(tent[k-w]+2*tent[k]+tent[k+w])/4;
  }
  depth.needsUpdate=true;
}
