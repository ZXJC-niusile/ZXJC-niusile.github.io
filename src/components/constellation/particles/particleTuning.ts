import { DEFAULT_BACKDROP_TONE, type BackdropTone } from '../constellationTheme';

/**
 * Centralized tunable parameters for the V2 Particle Universe.
 * Exposed via live controls ONLY when `?debug=1` is present in the URL.
 */
export interface ParticleTuningConfig {
  backdropTone: BackdropTone;
  /** Multiplier for mouse attraction & velocity wake (default 1.0) */
  mouseAttract: number;
  /** Multiplier for 3D rotational drag-lag inertia (default 1.0) */
  dragLag: number;
  /** Multiplier for click-burst expansion speed/amplitude (default 1.0) */
  burstScale: number;
  /** Multiplier for inter-org OKLab particle flow visibility (default 1.0) */
  flowVisibility: number;
}

export const DEFAULT_PARTICLE_TUNING: ParticleTuningConfig = {
  backdropTone: DEFAULT_BACKDROP_TONE,
  mouseAttract: 1.0,
  dragLag: 1.0,
  burstScale: 1.0,
  flowVisibility: 1.0,
};
