import type * as T from 'three';

export type Part='upper'|'lower'|'iris'|'socket'|'tibia'|'shin'|'toe'|'wing'|'vane'|'fan';
/** Optional plumage, supplied by the caller; the adult entry point never loads youth artwork. */
export interface HeronLook {
  readonly coat:T.Texture;
  readonly coverts:T.Texture;
  readonly ankle:T.Material;
  readonly longCrests:boolean;
  paint(source:T.BufferGeometry,part:Part,hinge?:T.Vector3):T.BufferGeometry;
}
export const tint=(source:T.BufferGeometry,part:Part,look?:HeronLook,hinge?:T.Vector3)=>
  look?.paint(source,part,hinge)??source;
