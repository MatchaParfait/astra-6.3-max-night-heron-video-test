import * as T from 'three';
import {reachCameraAt,DANCE_CUE} from '../route';
import type {Triplet} from '../../feature/route';

export const DANCE_PREROLL=DANCE_CUE-.63;
export const DANCE_FRAME_WINDOW=[254.13,259.06] as const;

/** One continuous local reframe, with the camera and lighting source
 * returned to their exact old values outside this director-only window. */
export function directorDanceFrame(t:number){
 const original=reachCameraAt(t);
 const {smootherstep,lerp}=T.MathUtils;
 const w=smootherstep(t,DANCE_FRAME_WINDOW[0],255.66)*(1-smootherstep(t,257.66,DANCE_FRAME_WINDOW[1]));
 if(!w)return {...original,lightAim:original.aim,accent:0};
 const eye=original.eye.map((x,i)=>x+[-.24,.02,.32][i]*w) as unknown as Triplet;
 const aim=original.aim.map((x,i)=>lerp(x,[34.62,.78,-11.21][i],w*.76)) as unknown as Triplet;
 return {eye,aim,fov:original.fov-4.8*w,lightAim:original.aim,accent:w};
}
