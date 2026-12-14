import * as THREE from 'three';

export type ParticleQuality = 'high' | 'medium' | 'low';

export type ParticleLayer = 'body' | 'sparkle' | 'stardust';

export type DatawhaleRegion = 'body' | 'spout' | 'eye' | 'smile';

export interface ParticleRecord {
  origin: [number, number, number];
  target: [number, number, number];
  normal: [number, number, number];
  burst: [number, number, number];
  color: [number, number, number];
  size: number;
  seed: number;
  layer: ParticleLayer;
  region: DatawhaleRegion;
  motionAmp: number;
  /** 0..1 digital gem highlight shimmer weight */
  gemHighlight?: number;
}

export interface ParticleSculptureStats {
  bodyCount: number;
  sparkleCount: number;
  stardustCount: number;
  totalCount: number;
  drawCalls: number;
  buildMs: number;
}

export interface ParticleUpdateContext {
  elapsed: number;
  dt: number;
  pixelRatio: number;
  viewportHeight: number;
  cameraFovDeg: number;
  reducedMotion: boolean;
  proximity: number;
  isFocused: boolean;
  isDragging: boolean;
  mouseLocal: THREE.Vector3;
  mouseVelLocal: THREE.Vector3;
  mouseActive: number;
  dragLagLocal: THREE.Vector3;
  burstAmount: number;
  burstGlow: number;
  burstFlowDir: THREE.Vector3;
}

export interface ParticleSculptureHandle {
  group: THREE.Group;
  stats: ParticleSculptureStats;
  particles: ParticleRecord[];
  update: (ctx: ParticleUpdateContext) => void;
  dispose: () => void;
}
