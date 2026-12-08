import type { Home3DHotspot } from '../../../data/home3d';
export type XYZ = [number, number, number];
export type Organ = Home3DHotspot['id'];
type Anchor = {node?: string; position?: XYZ};
const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string,unknown> : {};
const number = (value:unknown, fallback:number, min:number, max:number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max,Math.max(min,value)) : fallback;
const validVector = (value:unknown): value is XYZ => Array.isArray(value) && value.length===3 && value.every(Number.isFinite);
const vector = (value:unknown, fallback:XYZ): XYZ => validVector(value) ? value : fallback;
const names = (value:unknown):string[] => Array.isArray(value) ? value.filter((v):v is string=>typeof v==='string' && v.length>0) : [];
const url = (value:unknown) => typeof value==='string' && value.trim() ? value : null;
export function readManifest(input:unknown) {
  const raw=record(input), p=record(raw.portrait), b=record(raw.brain), e=record(raw.eyes), c=record(raw.cranium);
  const anchors:Partial<Record<Organ,Anchor>>={};
  for (const id of ['experience','research','projects','life'] as const) {
    const item=record(record(raw.anchors)[id]);
    anchors[id]={node:url(item.node) ?? undefined,position:validVector(item.position) ? item.position : undefined};
  }
  return {
    model:url(raw.model), brainModel:url(raw.brainModel), xray:raw.translucentHeadOnBrainFocus!==false,
    portrait:{height:number(p.height,1.86,.1,10),position:vector(p.position,[0,-.12,0]),rotation:vector(p.rotation,[0,0,0])},
    brain:{width:number(b.width,.46,.02,3),position:vector(b.position,[0,.55,.02]),rotation:vector(b.rotation,[0,0,0])},
    eyes:{names:names(e.names),yaw:number(e.yaw,14,0,45),pitch:number(e.pitch,9,0,45)},
    cranium:{names:names(c.names),center:vector(c.center,[0,.57,.02]),radii:vector(c.radii,[.4,.28,.41]).map(v=>Math.max(.001,v)) as XYZ,opacity:number(c.focusOpacity,.21,0,1)},
    anchors,
  };
}
export type Manifest=ReturnType<typeof readManifest>;
