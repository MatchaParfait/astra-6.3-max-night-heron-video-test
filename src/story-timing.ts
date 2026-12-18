/** All cue keys use story-media seconds. Camera values stay in the approved route's units. */
export const STORY_DURATION=104;
export const STORY_CUES={
  openingWake:1.15,redirect:12,emptyClose:14.47,strike:24.20,curiosity:24.40,
  reedsKnock:58.40,landing:58.90,reedWake:70.6,fishReveal:74,fishHold:78,fishRelease:81,wakeCallback:95,
} as const;
type Knots=ReadonlyArray<readonly [number,number]>;

// Neighboring tangent limits make pauses and pickups smooth without overshoot.
function clock(t:number, knots:Knots) {
  if(t<=knots[0][0])return knots[0][1];
  const last=knots.length-1;
  if(t>=knots[last][0])return knots[last][1];
  let i=0;while(t>knots[i+1][0])i++;
  const [x,a]=knots[i],[y,b]=knots[i+1];
  const dt=y-x,u=(t-x)/dt;
  const slope=(k:number)=>{
    if(k===0||k===last)return 0;
    const prior=knots[k-1],mid=knots[k],post=knots[k+1];
    const left=(mid[1]-prior[1])/(mid[0]-prior[0]),right=(post[1]-mid[1])/(post[0]-mid[0]);
    return left*right<=0?0:2*left*right/(left+right);
  };
  return (2*u**3-3*u*u+1)*a+(u**3-2*u*u+u)*slope(i)*dt+
    (-2*u**3+3*u*u)*b+(u**3-u*u)*slope(i+1)*dt;
}
const camera:Knots=[
  [0,0],[.8,.13],[2.7,.22],[4.5,.48],
  [6.5,1.66],[8.8,2.05],[12.10,2.08],[12.22,2.095],[13.3,2.78],
  [14.14,3.87],[15.35,4.15],[17,4.28],[20,4.47],[24.2,4.65],[26.7,4.82],
  [28.2,5.21],[30.1,6.15],[33.1,6.73],[39.9,7.1],[43.4,7.19],[46.5,7.54],
  [48.1,7.73],[51.0,8.92],[54,9.36],[58.4,9.52],[63.1,9.81],[66.7,10.06],
  [68.35,10.23],[70.6,10.81],[71.2,10.89],[71.65,10.98],[72.15,11.13],[72.45,11.20],
  [74,12.62],[76.8,12.96],[78,13.07],[81,13.11],[86.2,13.61],[89,13.84],[95,14.17],[104,14.5],
];
const actors:Knots[]=[
  [[0,0],[6.4,.60],[8.0,.93],[9.8,1.27],[11.3,1.68],[12.25,1.79],[12.75,1.90],[14.20,2.43]],
  [[0,3.25],[16,3.35],[20,3.95],[22.8,4.29],[23.95,4.435],[24.20,4.610],
   [24.24,4.635],[24.68,4.965],[25.08,5.18],[25.66,5.45],[28.3,5.94],[29.8,6.28]],
  [[0,5.65],[24.40,5.72],[26.8,5.90],[29.1,6.18],[34,6.55],[39.3,6.91],
   [40.5,7.13],[41.7,7.4],[44.5,7.69],[47.5,8.27]],
  [[0,7.7],[51.4,8.1],[54.7,8.50],[58.39,8.565],[58.40,8.57],[58.48,8.65],[58.66,8.85],
   [58.90,9.07],[59.35,9.24],[61.55,9.44],[64.45,9.60],[66.55,9.84]],
  [[0,11.0],[72,11.12],[74,11.16],[74.75,11.16],[75.5,11.60],[77.65,12.01],[78,12.08],
   [79.9,12.24],[80.1,12.27],[80.22,12.29],[80.45,12.32],[81,12.33],
   [83,12.65],[84.25,12.92],[85.5,13.23],[89,13.65]],
];
export const storyCameraTime=(t:number)=>clock(t,camera);
export const storyActionTime=(index0:number,t:number)=>{
  const k=actors[index0];
  if(!k)throw new RangeError('storyActionTime expects a zero-based bird index 0–4');
  return clock(t,k);
};
export const STORY_CHAPTERS=[
  [0,'水纹'],[5.5,'1 双白'],[16.2,'2 独弯'],[25.4,'3 心形'],
  [51,'4 三梳'],[71.5,'5 回钩'],[93.7,'回声'],
] as const;
