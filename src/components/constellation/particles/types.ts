import * as THREE from 'three';

export type ParticleQuality = 'high' | 'medium' | 'low';

export type ParticleLayer = 'body' | 'sparkle' | 'stardust';

export type DatawhaleRegion = 'body' | 'spout' | 'eye' | 'smile';

/**
 * Structured per-particle record designed for future phases:
 * - Phase 02: mouse attraction / viscous following
 * - Phase 03: inter-org gradient particle streams
 * - Phase 04: click dispersion, migration & morphing
 */
export interface ParticleRecord {
  origin: [number, number, number];
  target: [number, number, number];
  normal: [number, number, number];
  color: [number, number, number];
  size: number;
  seed: number;
  layer: ParticleLayer;
  region: DatawhaleRegion;
  motionAmp: number;
}

export interface ParticleQualityPreset {
  bodyTargetCount: number;
  bodyMinSpacing: number;
  bodyBaseSize: number;
  spoutTargetCount: number;
  spoutMinSpacing: number;
  spoutBaseSize: number;
  smileTargetCount: number;
  smileMinSpacing: number;
  smileBaseSize: number;
  eyeTargetCount: number;
  eyeMinSpacing: number;
  eyeBaseSize: number;
  sparkleCount: number;
  sparkleBaseSize: number;
  stardustCount: number;
  stardustBaseSize: number;
}

export interface DatawhaleParticleConfig {
  quality: ParticleQuality;
  scale: number;
  seed: number;
  bodyDeepColor: string;
  bodyMidColor: string;
  bodyLightColor: string;
  spoutBaseColor: string;
  spoutTipColor: string;
  pearlColor: string;
  motionAmpBody: number;
  motionAmpSparkle: number;
  motionAmpStardust: number;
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
}

export interface ParticleSculptureHandle {
  group: THREE.Group;
  stats: ParticleSculptureStats;
  particles: ParticleRecord[];
  update: (ctx: ParticleUpdateContext) => void;
  dispose: () => void;
}
