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
  /**
   * 0.05..2.0 mobility weight:
   * - 0.06..0.18: protected key features (eye, smile, logo tiles, avatar face, letter edges)
   * - 0.55..0.95: surface living particles
   * - 1.35..2.00: rim mist & outer stardust
   */
  mobility?: number;
  /** Per-particle activation delay in seconds (0.0..0.42s) for organic staggered wave */
  phaseDelay?: number;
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
  /** Smoothed 3D angular velocity vector (velPitch, velYaw, 0) for physical rotational drag-lag */
  dragAngularVel: THREE.Vector3;
  /** Continuous activation elapsed time in seconds (-1 when inactive, 0..3.2s during activation) */
  activationTime: number;
  /** Continuous directional flow vector toward connected paths / projects */
  burstFlowDir: THREE.Vector3;
}

export interface ParticleSculptureHandle {
  group: THREE.Group;
  stats: ParticleSculptureStats;
  particles: ParticleRecord[];
  update: (ctx: ParticleUpdateContext) => void;
  dispose: () => void;
}
