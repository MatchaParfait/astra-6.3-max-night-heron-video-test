import {clamp} from '../pose';

export const FEATURE_RUNTIME=238; // Working previs, never a final duration constraint.
export const WATER_Y=0;
export const PIER_END_X=8.30;
export const WING_CUE=116.60;
export const COVE_BENCHMARK=[141,155] as const;
export const RIVER_KEY=[-.72,.35,.67] as const;

export type Triplet=readonly [number,number,number];
export const STAGE={
 willow:[-9.30,0,0],
 nearTrunk:[-11.58,0,3.10],
 lookout:[-8.20,.20,1.25],
 strike:[-5.55,.079987679365477,2.55],
 peeker:[-.92,.20,1.65],
 pierScreen:[.23,0,.46],
 wing:[4.91,.20,1.46],
 fish:[4.45,.20,-2.35],
 coveOutlet:[-5.40,0,-7.86],
} as const satisfies Record<string,Triplet>;

export const CHAPTERS=[
 [0,'林冠 · 斜降'],[24,'浅滩 · 定看'],[55,'泥岸 · 快跟'],[79,'桩缝 · 停一拍'],[99,'桥脚 · 风声'],
 [116.6,'桥脚 · 唯一慢镜'],[127,'桥端 · 高处辨方向'],[136,'内湾 · 亮鱼'],[172,'窄坎 · 看脚'],[210,'内岸水口 · 收宽'],
] as const;

export type TrackKnot=readonly [number,...number[]];
// Slope-limited cubic on one non-cut track. Every point and derivative is a
// function of timeline position; seeking cannot create a different pose.
export function track(rows:readonly TrackKnot[],time:number){
 if(time<=rows[0][0])return rows[0].slice(1);
 const last=rows.length-1;
 if(time>=rows[last][0])return rows[last].slice(1);
 let i=0;
 while(i<last-1&&time>rows[i+1][0])i++;
 const a=rows[i],b=rows[i+1],span=b[0]-a[0],t=(time-a[0])/span;
 const slope=(j:number,k:number)=>{
  if(j===0||j===last)return 0;
  const l=(rows[j][k]-rows[j-1][k])/(rows[j][0]-rows[j-1][0]);
  const r=(rows[j+1][k]-rows[j][k])/(rows[j+1][0]-rows[j][0]);
  return l*r<=0?0:2*l*r/(l+r);
 };
 return a.slice(1).map((v,j)=>{
  const k=j+1;
  return (2*t**3-3*t*t+1)*v+(t**3-2*t*t+t)*span*slope(i,k)
    +(-2*t**3+3*t*t)*b[k]+(t**3-t*t)*span*slope(i+1,k);
 });
}

// film seconds, camera X/Y/Z, aim X/Y/Z, vertical FOV. Keep near ground
// horizontal and canopy spatial angles distinct rather than a lift rig.
export const CAMERA=[
 [0,-14.00,7.40,2.30,-4.81,1.20,.90,44],
 [4,-13.35,6.90,2.85,-6.12,1.15,.93,42],
 [9,-11.90,4.44,3.75,-7.78,1.27,1.10,38],
 [15,-10.70,1.69,5.05,-8.22,1.28,1.30,34],
 [18.0,-9.19,1.59,5.18,-8.13,1.24,1.41,33],
 [20.1,-8.02,1.64,5.67,-7.22,.74,1.99,38.8],
 [22.2,-7.67,1.43,5.68,-6.87,.62,2.24,36.4],
 [24,-7.07,1.45,5.32,-6.95,.88,1.91,30],
 [31,-5.92,1.24,5.56,-5.36,.53,2.44,31],
 [39.7,-5.82,1.29,5.77,-5.21,.69,2.55,33.8],
 [42,-5.70,1.26,5.85,-4.98,.49,2.72,35.9],
 [46.8,-5.40,1.36,5.82,-4.81,.91,2.70,34.5],
 [48.78,-5.18,1.36,5.95,-4.60,.82,2.83,35.8],
 [50,-4.99,1.32,5.93,-4.35,.48,3.00,36.7],
 [52,-4.78,1.28,5.73,-4.18,.57,2.93,35.6],
 [55,-4.41,1.00,5.19,-3.62,.45,2.38,32.7],
 [63,-3.07,1.35,6.55,-3.39,.77,2.96,34.6],
 [70,-1.84,1.28,6.52,-1.73,.79,2.92,35.7],
 [77,-.81,1.41,6.11,.05,.93,2.53,35.5],
 [82,-1.05,1.57,5.30,.00,1.04,1.53,36],
 [87,-.40,1.49,5.43,.08,1.24,1.50,35.0],
 [91,-.09,1.51,5.51,.10,1.22,1.43,34.5],
 [95,.30,1.63,5.54,.48,1.34,1.43,35],
 [99,1.34,1.79,5.50,1.82,1.30,1.35,35],
 [104,2.64,1.67,5.36,3.65,.86,1.18,33.6],
 [111,4.26,1.42,5.44,4.91,.62,1.68,37.4],
 [114.6,4.42,1.37,5.56,4.83,.57,1.73,39.6],
 [116.6,4.49,1.37,5.59,4.83,.56,1.74,40.1],
 [116.89,4.51,1.38,5.65,4.87,.72,1.63,39.6],
 [117.2,4.54,1.49,5.75,4.95,1.20,1.38,39.2],
 [118.7,4.62,1.79,6.61,4.96,1.83,1.34,42.5],
 [119.4,4.65,1.77,6.59,4.97,1.78,1.34,42.4],
 [120,4.68,1.60,6.25,5.00,1.41,1.37,41],
 [122,5.11,1.58,5.59,5.44,1.12,1.20,39],
 [124,6.42,2.33,5.20,6.93,1.18,.90,39.5],
 [127,8.15,3.32,4.20,7.53,.88,-.75,42],
 [131,9.80,4.25,1.30,3.66,.75,-2.84,44],
 [133,10.05,4.66,-.44,-.80,.74,-3.35,44],
 [136,9.35,3.62,-3.70,6.15,.77,-2.68,41],
 [141,7.38,1.96,-5.56,5.20,1.10,-2.63,34.5],
 [146,6.22,1.88,-6.17,4.49,1.13,-2.86,35],
 [148.2,6.47,1.76,-5.72,4.31,1.11,-2.95,36.2],
 [151,7.30,1.63,-4.63,4.24,.84,-3.24,39.8],
 [153,7.46,1.61,-3.34,4.17,.68,-3.42,42.1],
 [155,7.37,1.71,-3.68,4.08,.72,-3.48,42.1],
 [156.3,7.54,1.69,-4.43,3.98,.80,-3.50,42.1],
 [158,6.24,1.43,-5.20,3.90,.92,-3.34,40.5],
 [161,4.99,1.41,-6.31,3.66,.94,-3.27,38.6],
 [164,3.67,1.60,-6.95,2.82,.63,-3.78,44],
 [168,2.76,1.47,-6.52,2.71,.72,-3.58,42],
 [172,1.49,1.45,-5.82,2.56,.80,-3.04,40.1],
 [177.8,.53,1.42,-5.00,2.59,.73,-3.04,40.7],
 [182,.33,1.41,-4.94,2.29,.75,-2.74,39.2],
 [185,.25,1.51,-5.20,2.12,.77,-2.67,41.6],
 [188.8,.06,1.51,-5.36,1.99,.75,-2.63,44.2],
 [191,-.13,1.49,-5.45,1.79,.76,-2.62,43.4],
 [194,-.36,1.34,-5.46,1.15,.81,-2.55,37.8],
 [202,-.81,1.35,-5.64,-1.38,.88,-2.61,36.7],
 [210,-1.76,1.67,-5.73,-3.25,.59,-4.67,35.3],
 [220,-2.94,1.67,-6.03,-4.82,.44,-7.51,40],
 [231,-3.66,1.45,-6.23,-5.35,.35,-7.83,42],
 [238,-3.70,1.45,-6.25,-5.40,.35,-7.86,42],
] as const satisfies readonly TrackKnot[];

export function cameraAt(t:number){
 const [x,y,z,ax,ay,az,fov]=track(CAMERA,t);
 return {eye:[x,y,z] as Triplet,aim:[ax,ay,az] as Triplet,fov};
}

// Local slow-motion clock. Integrating a smooth speed ramp gives exact
// (.24, .72, 1.08) physical second endpoints at (117,119.4,120) on film.
function rampIntegral(u:number){const x=clamp(u);return x*x*x-.5*x*x*x*x;}
export function pierPhysical(t:number){
 const d=t-WING_CUE;
 if(d<=0)return d;
 if(d<.4)return .4*(d/.4-.8*rampIntegral(d/.4));
 if(d<2.8)return .24+.2*(d-.4);
 if(d<3.4)return .72+.6*(.2*(d-2.8)/.6+.8*rampIntegral((d-2.8)/.6));
 return 1.08+d-3.4;
}

// Cued reaction only; no background noise in rotation. Signs use camera-local
// pitch/roll axes. The body of the camera keeps following the continuous rail.
function recoil(t:number,trigger:number,amplitude:number,decay:number,frequency:number){
 const d=t-trigger;if(d<=0||d>=1.65)return 0;
 return amplitude*Math.exp(-decay*d)*Math.sin(frequency*d)*Math.min(1,d*24)*Math.min(1,(1.65-d)*8);
}
export function cameraRecoil(t:number){
 return {pitch:recoil(t,42.10,-.026,5.1,12)+recoil(t,116.70,.037,3.2,10),
  roll:recoil(t,116.71,-.014,3.7,10.6)};
}
