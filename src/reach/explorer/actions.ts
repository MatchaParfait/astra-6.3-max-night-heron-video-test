import type {Triplet} from '../../feature/route';
export const actors={
 willow:{name:'双白 · 成鸟',rest:17.2,breath:1.6},
 swimmer:{name:'独弯 · 浮游夜鹭',rest:84.15,breath:.25},
 bridge:{name:'三梳 · 桥脚成鸟',rest:113.9,breath:.56},
 hook:{name:'回钩 · 内湾成鸟',rest:145.3,breath:.44},
 adult:{name:'心形 · 岸行成鸟',rest:207.1,breath:.7},
 juvenile:{name:'褐羽 · 亚成体',rest:46.85,breath:.45},
 pond:{name:'池鹭',rest:94.4,breath:.16},
 duck:{name:'赤麻鸭',rest:193.15,breath:.23},
 egret:{name:'大白鹭',rest:274.7,breath:.18},
 overhead:{name:'天上飞过的夜鹭',rest:67,breath:0},
} as const;
export type Actor=keyof typeof actors;
type Place={label:string;frame:number;eye?:Triplet;aim?:Triplet;fov?:number};
export const places={
 willow:{label:'西林 · 双白',frame:22},
 shoal:{label:'西浅滩 · 褐羽捕鱼',frame:50.8,eye:[-21.93,1.20,19.54],aim:[-20.80,.67,15.48],fov:39},
 flight:{label:'空弯 · 看天空',frame:70.55,eye:[-13.38,2.18,10.22],aim:[16,9.4,-9],fov:47},
 float:{label:'河心 · 独弯浮游',frame:88.76,eye:[-7.15,.93,13.75],aim:[-4.93,.47,11.25],fov:45},
 pond:{label:'桥前 · 池鹭',frame:103.8,eye:[5.72,1.61,3.0],aim:[8.42,.37,.30],fov:43},
 bridge:{label:'桥脚 · 三梳',frame:124.6},
 hook:{label:'内湾 · 回钩',frame:155.4},
 juvenileNorth:{label:'北岸 · 褐羽轻步',frame:192.3,eye:[19.52,1.57,-15.14],aim:[20.31,1.01,-10.12],fov:40},
 adult:{label:'林边 · 心形伏走',frame:215.6,eye:[24.36,1.04,-14.18],aim:[24.62,.81,-9.79],fov:43},
 juvenileLate:{label:'后段 · 褐羽岸走',frame:236.19},
 duck:{label:'宽河 · 赤麻鸭',frame:198.64,eye:[30.40,1.23,-.94],aim:[31.6,.5,1.90],fov:53},
 dance:{label:'心形 · 短舞观察点',frame:256.24},
 egret:{label:'远洲 · 大白鹭',frame:279.52,eye:[56.65,2.18,-11.45],aim:[61.6,2.12,-2.5],fov:53},
} as const satisfies Record<string,Place>;
export type Station=keyof typeof places;
type Action={id:string;label:string;actor:Actor;station:Station;start:number;end:number;detail:string};
export const actions=[
 {id:'willow-listen',label:'听风、转头、眨眼',actor:'willow',station:'willow',start:19.42,end:28.13,detail:'动得轻，留意眼睛、头和胸口的先后。'},
 {id:'swimmer-float',label:'低身浮游',actor:'swimmer',station:'float',start:84,end:97,detail:'夜鹭贴着水面划行；划水、浮沉和尾波同步。'},
 {id:'bridge-listen',label:'低头望水',actor:'bridge',station:'bridge',start:115.8,end:123.38,detail:'先用眼睛找，再轻低头，脚不离石面。'},
 {id:'bridge-wing',label:'振翅、拨开水珠',actor:'bridge',station:'bridge',start:123.64,end:129.65,detail:'桥脚原慢动作；翅尖、芦苇和水珠属于同一动作。'},
 {id:'hook-fish',label:'叼鱼、松肩',actor:'hook',station:'hook',start:148.5,end:158.2,detail:'回钩的小动作：看眼和背羽，不是幼鸟捕鱼的重播。'},
 {id:'adult-stalk',label:'低伏行走',actor:'adult',station:'adult',start:208.8,end:220.35,detail:'压低身体，跨步时有加减速；脚在原岸线着地。'},
 {id:'adult-look',label:'轻轻转头目送',actor:'adult',station:'adult',start:198.64,end:203.44,detail:'只驱动这只鸟，用原轨迹的视线参照，不挪动褐羽。'},
 {id:'adult-dance',label:'突然跳舞',actor:'adult',station:'dance',start:254.2,end:260.8,detail:'心形在脚下原地起舞，不会跳到河曲，也不会带走自由镜头。'},
 {id:'juvenile-catch',label:'捕鱼、换夹、吞下',actor:'juvenile',station:'shoal',start:46.8,end:56.8,detail:'鱼、喙和水花一起走自己的钟。可停住，再从别的角度看。'},
 {id:'juvenile-listen',label:'侧耳听苇',actor:'juvenile',station:'shoal',start:38.15,end:43.77,detail:'轻转头，辨水边响动。'},
 {id:'juvenile-cross',label:'扑翅渡过河道',actor:'juvenile',station:'shoal',start:84.60,end:96.6,detail:'从西浅滩飞到北岸，沿原路线。'},
 {id:'juvenile-light',label:'轻步、好奇一瞥',actor:'juvenile',station:'juvenileNorth',start:190.60,end:197.0,detail:'偶尔好奇一下；正常步伐不每一步急停。'},
 {id:'juvenile-lean',label:'头颈随身体前倾',actor:'juvenile',station:'juvenileLate',start:233.44,end:244.64,detail:'晚段修正版。身体和头一起送，腿与地面的接触沿原浅岸。'},
 {id:'pond-probe',label:'先听，再探头',actor:'pond',station:'pond',start:94.7,end:107.3,detail:'池鹭小一圈；脚踩水底，喙先抬后收。'},
 {id:'duck-cross',label:'赤麻鸭横过宽河',actor:'duck',station:'duck',start:195,end:202,detail:'不缩小为远景假鸟；双脚划水，水纹在身后慢慢散。'},
 {id:'egret-reach',label:'长颈静立、回望',actor:'egret',station:'egret',start:274.7,end:278.1,detail:'保留长颈样子，树木比例采用修正版。'},
 {id:'egret-takeoff',label:'蹬水起飞，双腿后收',actor:'egret',station:'egret',start:277.75,end:281,detail:'双腿逐段收近腹侧；白鹭脚尖的真实离水点触发水花。'},
 {id:'airborne-pass',label:'从天空飞掠而过',actor:'overhead',station:'flight',start:67,end:75,detail:'只看经过，不播起飞。远处的鸟和近处的景物都是真三维。'},
] as const satisfies readonly Action[];
export type Clip=typeof actions[number];
export type ClipID=Clip['id'];
export const choicesFor=(id:Actor)=>actions.filter(c=>c.actor===id);
export const names=Object.keys(actors) as Actor[];
export const description=(place:Station)=>places[place] as Place;
export type Local={active:Clip|null;time:number;playing:boolean;last:number;rates:Partial<Record<ClipID,number>>};

/** Clocks are mutable by one actor only. Camera and river age never enter here. */
export function actionTracks(){
 const tracks=Object.fromEntries(names.map(id=>[id,{active:null,time:0,playing:false,last:NaN,rates:{}}])) as Record<Actor,Local>;
 const rate=(clip:Clip)=>tracks[clip.actor].rates[clip.id]??1;
 const duration=(clip:Clip)=>clip.end-clip.start;
 function trigger(clip:Clip,t=0,playing=true){
  const clock=tracks[clip.actor];
  clock.active=clip;clock.time=Math.max(0,Math.min(t,duration(clip)));
  clock.playing=playing&&clock.time<duration(clip);
  clock.last=NaN;
 }
 function step(dt:number){
  for(const id of names){
   const s=tracks[id];if(!s.active||!s.playing)continue;
   s.time=Math.min(s.time+dt*rate(s.active),duration(s.active));
   if(s.time>=duration(s.active))s.playing=false;
  }
 }
 function quiet(id:Actor){tracks[id].active=null;tracks[id].time=0;tracks[id].playing=false;tracks[id].last=NaN;}
 function speed(clip:Clip,n:number){tracks[clip.actor].rates[clip.id]=Math.max(.05,Math.min(3,n));}
 return {tracks,trigger,quiet,step,rate,speed,duration};
}
