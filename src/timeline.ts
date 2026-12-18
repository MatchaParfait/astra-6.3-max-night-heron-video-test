// Continuous camera and separate performance clock: those holds are editorial,
// while the strike and jump remain close to their original real-time lengths.
export const DURATION=59;
const C=[[0,0],[6,1.38],[9,1.8],[14,2.88],[16,3.65],[18.2,4.61],[21.3,5.22],[24.2,5.91],[27,6.48],[30,7.15],[33,7.86],[36,8.30],[38.8,8.94],[42,9.69],[45.8,10.61],[50.7,11.75],[53.9,12.52],[58.45,14.3],[59,14.5]] as const;
const A=[[0,0],[7,.42],[8.95,.61],[9.18,.8],[10.66,1.25],[10.84,1.40],[12.8,1.74],[13.15,2.10],[14.8,2.43],
 [15.75,3.27],[17.4,4.08],[18.04,4.46],[18.19,4.61],[18.67,4.96],[18.93,5.22],[21.05,5.64],[23.8,5.78],
 [25.2,6.15],[27.6,6.67],[29.6,7.04],[29.83,7.37],[31.3,7.68],[32.1,8.05],[34.6,8.26],
 [37.94,8.50],[38.1,8.57],[38.18,8.65],[38.6,9.07],[38.99,9.36],[41.6,9.65],
 [43.65,10.02],[44.03,10.26],[45.2,10.74],[46.8,11.16],[48.15,11.73],[50.3,12.39],[52.3,13.1],[59,14.5]] as const;
type Knots=ReadonlyArray<readonly [number,number]>;
function map(t:number,k:Knots,smooth:boolean){
 if(t<=k[0][0]) return k[0][1];
 for(let j=0;j<k.length-1;j++){
  const [x,a]=k[j],[y,b]=k[j+1];if(t>y)continue;const h=y-x,u=(t-x)/h;
  if(!smooth)return a+(b-a)*u;
  const slope=(n:number)=>{
   const prior=k[Math.max(0,n-1)],mid=k[n],post=k[Math.min(k.length-1,n+1)];
   if(n===0||n===k.length-1)return (post[1]-prior[1])/(post[0]-prior[0]);
   const d0=(mid[1]-prior[1])/(mid[0]-prior[0]),d1=(post[1]-mid[1])/(post[0]-mid[0]);
   return d0*d1<=0?0:2*d0*d1/(d0+d1);
  };
  const u2=u*u,u3=u2*u;
  return a*(2*u3-3*u2+1)+b*(-2*u3+3*u2)+h*slope(j)*(u3-2*u2+u)+h*slope(j+1)*(u3-u2);
 }
 return k[k.length-1][1];
}
export const cameraTime=(t:number)=>map(t,C,true);
export const actingTime=(t:number)=>map(t,A,false);
export const CUES={strike:18.18, jumpSplash:38.10, landing:38.60} as const;
