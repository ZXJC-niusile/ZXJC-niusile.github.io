import * as THREE from 'three';
import { CONSTELLATION_THEME } from '../constellationTheme';
import { createProceduralDatawhale } from '../proceduralDatawhale';
import {
  createBodyBeadMaterial,
  createStardustMaterial,
  createSurfaceSparkleMaterial,
} from './particleMaterials';
import { createSeededRandom, sampleMeshSurfaceUniform } from './surfaceSampler';
import type {
  DatawhaleParticleConfig,
  DatawhaleRegion,
  ParticleQuality,
  ParticleQualityPreset,
  ParticleRecord,
  ParticleSculptureHandle,
  ParticleUpdateContext,
} from './types';

const QUALITY_PRESETS: Record<ParticleQuality, ParticleQualityPreset> = {
  high: {
    bodyTargetCount: 5200,
    bodyMinSpacing: 0.0295,
    bodyBaseSize: 0.0255,
    spoutTargetCount: 420,
    spoutMinSpacing: 0.02,
    spoutBaseSize: 0.0195,
    smileTargetCount: 420,
    smileMinSpacing: 0.0165,
    smileBaseSize: 0.0185,
    eyeTargetCount: 110,
    eyeMinSpacing: 0.0135,
    eyeBaseSize: 0.016,
    sparkleCount: 1650,
    sparkleBaseSize: 0.0135,
    stardustCount: 260,
    stardustBaseSize: 0.0185,
  },
  medium: {
    bodyTargetCount: 3600,
    bodyMinSpacing: 0.036,
    bodyBaseSize: 0.0295,
    spoutTargetCount: 280,
    spoutMinSpacing: 0.025,
    spoutBaseSize: 0.0225,
    smileTargetCount: 300,
    smileMinSpacing: 0.021,
    smileBaseSize: 0.0215,
    eyeTargetCount: 75,
    eyeMinSpacing: 0.017,
    eyeBaseSize: 0.0185,
    sparkleCount: 1100,
    sparkleBaseSize: 0.015,
    stardustCount: 185,
    stardustBaseSize: 0.02,
  },
  low: {
    bodyTargetCount: 2400,
    bodyMinSpacing: 0.046,
    bodyBaseSize: 0.036,
    spoutTargetCount: 180,
    spoutMinSpacing: 0.032,
    spoutBaseSize: 0.027,
    smileTargetCount: 200,
    smileMinSpacing: 0.027,
    smileBaseSize: 0.025,
    eyeTargetCount: 50,
    eyeMinSpacing: 0.022,
    eyeBaseSize: 0.022,
    sparkleCount: 680,
    sparkleBaseSize: 0.017,
    stardustCount: 120,
    stardustBaseSize: 0.022,
  },
};

const DW_P = CONSTELLATION_THEME.sculptures.datawhaleParticles;

export const DEFAULT_DATAWHALE_PARTICLE_CONFIG: DatawhaleParticleConfig = {
  quality: 'high',
  scale: 1.06,
  seed: 20260401,
  bodyDeepColor: DW_P.bodyDeep,
  bodyMidColor: DW_P.bodyMid,
  bodyLightColor: DW_P.bodyLight,
  spoutBaseColor: DW_P.spoutBase,
  spoutTipColor: DW_P.spoutTip,
  pearlColor: DW_P.pearl,
  motionAmpBody: 0.0065,
  motionAmpSparkle: 0.011,
  motionAmpStardust: 0.042,
};

function regionToCode(region: DatawhaleRegion): number {
  if (region === 'body') return 0;
  if (region === 'spout') return 1;
  if (region === 'eye') return 2;
  return 3;
}

/**
 * Checks whether a 2D (x, y) point on the whale body falls inside the front/back Eye or Smile
 * cutout zones so blue body beads leave a crisp, uncluttered bed for the white pearl beads.
 */
function isInsideFeatureCutout(x: number, y: number): boolean {
  // Eye cutout (slightly padded around official EYE_SPEC {0.504, -0.301, r: 0.062})
  const dxEye = x - 0.504;
  const dyEye = y - -0.301;
  if (dxEye * dxEye + dyEye * dyEye < 0.068 * 0.068) return true;

  // Crescent smile cutout bounding approximation (x in [0.06, 0.77], between upper & lower smile arcs)
  if (x >= 0.06 && x <= 0.77 && y <= -0.445 && y >= -0.745) {
    const t = (x - 0.06) / (0.77 - 0.06);
    const yLower = -0.733 - 0.045 * Math.sin(t * Math.PI * 0.72) + 0.278 * Math.pow(t, 2.05);
    const yUpper = -0.72 + 0.272 * Math.pow(t, 1.48) + 0.022 * Math.sin(t * Math.PI);
    if (y >= yLower - 0.008 && y <= yUpper + 0.008) return true;
  }
  return false;
}

function buildPointsGeometry(
  records: ParticleRecord[],
  fades?: Float32Array
): THREE.BufferGeometry {
  const count = records.length;
  const positions = new Float32Array(count * 3);
  const targets = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const motionAmps = new Float32Array(count);
  const regions = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const rec = records[i];
    const i3 = i * 3;
    positions[i3] = rec.origin[0];
    positions[i3 + 1] = rec.origin[1];
    positions[i3 + 2] = rec.origin[2];

    targets[i3] = rec.target[0];
    targets[i3 + 1] = rec.target[1];
    targets[i3 + 2] = rec.target[2];

    normals[i3] = rec.normal[0];
    normals[i3 + 1] = rec.normal[1];
    normals[i3 + 2] = rec.normal[2];

    colors[i3] = rec.color[0];
    colors[i3 + 1] = rec.color[1];
    colors[i3 + 2] = rec.color[2];

    sizes[i] = rec.size;
    seeds[i] = rec.seed;
    motionAmps[i] = rec.motionAmp;
    regions[i] = regionToCode(rec.region);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aTarget', new THREE.BufferAttribute(targets, 3));
  geo.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aMotionAmp', new THREE.BufferAttribute(motionAmps, 1));
  geo.setAttribute('aRegion', new THREE.BufferAttribute(regions, 1));
  if (fades) {
    geo.setAttribute('aFade', new THREE.BufferAttribute(fades, 1));
  }
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds the 3-Layer Datawhale Particle Sculpture directly from the authentic
 * procedural Datawhale geometry (no solid surface rendered; temporary template disposed immediately).
 */
export function createDatawhaleParticleSculpture(
  overrides: Partial<DatawhaleParticleConfig> = {}
): ParticleSculptureHandle {
  const t0 = performance.now();
  const config: DatawhaleParticleConfig = { ...DEFAULT_DATAWHALE_PARTICLE_CONFIG, ...overrides };
  const preset = QUALITY_PRESETS[config.quality];
  const rand = createSeededRandom(config.seed);

  // Build authentic Datawhale geometry at unit scale strictly as surface-sampling template
  const template = createProceduralDatawhale({ quality: 'high', scale: 1.0 });

  const bodyMesh = template.group.getObjectByName('DW_WhaleBody') as THREE.Mesh | undefined;
  const spoutLMesh = template.group.getObjectByName('DW_WaterSpout_L') as THREE.Mesh | undefined;
  const spoutRMesh = template.group.getObjectByName('DW_WaterSpout_R') as THREE.Mesh | undefined;
  const eyeFront = template.group.getObjectByName('DW_Eye_Front') as THREE.Mesh | undefined;
  const eyeBack = template.group.getObjectByName('DW_Eye_Back') as THREE.Mesh | undefined;
  const smileFront = template.group.getObjectByName('DW_Smile_Front') as THREE.Mesh | undefined;
  const smileBack = template.group.getObjectByName('DW_Smile_Back') as THREE.Mesh | undefined;

  const cDeep = new THREE.Color(config.bodyDeepColor);
  const cMid = new THREE.Color(config.bodyMidColor);
  const cLight = new THREE.Color(config.bodyLightColor);
  const cSpoutBase = new THREE.Color(config.spoutBaseColor);
  const cSpoutTip = new THREE.Color(config.spoutTipColor);
  const cPearl = new THREE.Color(config.pearlColor);
  const tmpColor = new THREE.Color();

  // Spatial color gradient for body beads:
  // Upper-back & head transition toward clear sky-blue; lower belly stays rich brand cobalt (never black).
  const computeBodyColor = (p: THREE.Vector3, n: THREE.Vector3, jitter: number): [number, number, number] => {
    const yNorm = THREE.MathUtils.clamp((p.y + 0.82) / 1.32, 0, 1);
    const xNorm = THREE.MathUtils.clamp((p.x + 0.96) / 1.92, 0, 1);
    const lightBias = THREE.MathUtils.clamp(yNorm * 0.62 + n.y * 0.24 + xNorm * 0.14 + jitter * 0.08, 0, 1);
    if (lightBias < 0.45) {
      tmpColor.copy(cDeep).lerp(cMid, lightBias / 0.45);
    } else {
      tmpColor.copy(cMid).lerp(cLight, (lightBias - 0.45) / 0.55);
    }
    return [tmpColor.r, tmpColor.g, tmpColor.b];
  };

  const computeSpoutColor = (p: THREE.Vector3, jitter: number): [number, number, number] => {
    const h = THREE.MathUtils.clamp((p.y - 0.52) / 0.34 + jitter * 0.1, 0, 1);
    tmpColor.copy(cSpoutBase).lerp(cSpoutTip, h);
    return [tmpColor.r, tmpColor.g, tmpColor.b];
  };

  const bodyRecords: ParticleRecord[] = [];
  const sparkleRecords: ParticleRecord[] = [];
  const stardustRecords: ParticleRecord[] = [];
  const stardustFades: number[] = [];

  // ---------------------------------------------------------------------------
  // LAYER 01: Primary Sculpted Micro-Beads (Body, Spouts, Eyes, Smiles)
  // ---------------------------------------------------------------------------
  if (bodyMesh) {
    const bodySamples = sampleMeshSurfaceUniform(
      bodyMesh,
      preset.bodyTargetCount,
      preset.bodyMinSpacing,
      rand
    );
    for (const s of bodySamples) {
      if (isInsideFeatureCutout(s.position.x, s.position.y)) continue;
      const seed = rand();
      const jitter = rand() - 0.5;
      // Restrained size variation (0.82x .. 1.18x) for organic digital glass-bead texture
      const size = preset.bodyBaseSize * (0.82 + rand() * 0.36);
      const col = computeBodyColor(s.position, s.normal, jitter);
      const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: [s.normal.x, s.normal.y, s.normal.z],
        color: col,
        size,
        seed,
        layer: 'body',
        region: 'body',
        motionAmp: config.motionAmpBody * (0.75 + rand() * 0.5),
      });
    }
  }

  for (const spoutMesh of [spoutLMesh, spoutRMesh]) {
    if (!spoutMesh) continue;
    const isRight = spoutMesh === spoutRMesh;
    const count = Math.round(preset.spoutTargetCount * (isRight ? 0.66 : 0.34));
    const samples = sampleMeshSurfaceUniform(spoutMesh, count, preset.spoutMinSpacing, rand);
    for (const s of samples) {
      const seed = rand();
      const col = computeSpoutColor(s.position, rand() - 0.5);
      const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: [s.normal.x, s.normal.y, s.normal.z],
        color: col,
        size: preset.spoutBaseSize * (0.82 + rand() * 0.34),
        seed,
        layer: 'body',
        region: 'spout',
        motionAmp: config.motionAmpBody * 1.35,
      });
    }
  }

  for (const eyeMesh of [eyeFront, eyeBack]) {
    if (!eyeMesh) continue;
    const samples = sampleMeshSurfaceUniform(
      eyeMesh,
      Math.round(preset.eyeTargetCount * 0.5),
      preset.eyeMinSpacing,
      rand
    );
    for (const s of samples) {
      const pos: [number, number, number] = [
        s.position.x + s.normal.x * 0.004,
        s.position.y + s.normal.y * 0.004,
        s.position.z + s.normal.z * 0.004,
      ];
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: [s.normal.x, s.normal.y, s.normal.z],
        color: [cPearl.r, cPearl.g, cPearl.b],
        size: preset.eyeBaseSize * (0.88 + rand() * 0.24),
        seed: rand(),
        layer: 'body',
        region: 'eye',
        motionAmp: config.motionAmpBody * 0.55,
      });
    }
  }

  for (const smileMesh of [smileFront, smileBack]) {
    if (!smileMesh) continue;
    const samples = sampleMeshSurfaceUniform(
      smileMesh,
      Math.round(preset.smileTargetCount * 0.5),
      preset.smileMinSpacing,
      rand
    );
    for (const s of samples) {
      const pos: [number, number, number] = [
        s.position.x + s.normal.x * 0.004,
        s.position.y + s.normal.y * 0.004,
        s.position.z + s.normal.z * 0.004,
      ];
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: [s.normal.x, s.normal.y, s.normal.z],
        color: [cPearl.r, cPearl.g, cPearl.b],
        size: preset.smileBaseSize * (0.85 + rand() * 0.28),
        seed: rand(),
        layer: 'body',
        region: 'smile',
        motionAmp: config.motionAmpBody * 0.6,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // LAYER 02: Surface Luminous Micro-Particles (between & just above Layer 01)
  // ---------------------------------------------------------------------------
  const bodyTotal = bodyRecords.length;
  for (let i = 0; i < preset.sparkleCount && bodyTotal > 0; i++) {
    const parent = bodyRecords[Math.floor(rand() * bodyTotal)];
    // Offset slightly tangentially + outward so sparkles nestle between beads without filling micro-gaps
    const outDist = 0.006 + rand() * 0.022;
    const jx = (rand() - 0.5) * 0.024;
    const jy = (rand() - 0.5) * 0.024;
    const jz = (rand() - 0.5) * 0.024;
    const pos: [number, number, number] = [
      parent.origin[0] + parent.normal[0] * outDist + jx,
      parent.origin[1] + parent.normal[1] * outDist + jy,
      parent.origin[2] + parent.normal[2] * outDist + jz,
    ];
    sparkleRecords.push({
      origin: pos,
      target: [pos[0], pos[1], pos[2]],
      normal: [parent.normal[0], parent.normal[1], parent.normal[2]],
      color: [parent.color[0], parent.color[1], parent.color[2]],
      size: preset.sparkleBaseSize * (0.68 + rand() * 0.64),
      seed: rand(),
      layer: 'sparkle',
      region: parent.region,
      motionAmp: config.motionAmpSparkle * (0.7 + rand() * 0.6),
    });
  }

  // ---------------------------------------------------------------------------
  // LAYER 03: Outer Weightless Stardust Aura (sparse, natural distance falloff)
  // ---------------------------------------------------------------------------
  for (let i = 0; i < preset.stardustCount && bodyTotal > 0; i++) {
    const parent = bodyRecords[Math.floor(rand() * bodyTotal)];
    // Power-law distance distribution: denser softly near the contour, very sparse further out
    const u = rand();
    const dist = 0.065 + Math.pow(u, 1.55) * 0.34;
    const spread = 0.04 + dist * 0.45;
    const pos: [number, number, number] = [
      parent.origin[0] + parent.normal[0] * dist + (rand() - 0.5) * spread,
      parent.origin[1] + parent.normal[1] * dist + (rand() - 0.5) * spread,
      parent.origin[2] + parent.normal[2] * dist + (rand() - 0.5) * spread,
    ];
    // Natural visibility falloff with distance from the sculpture
    const fade = THREE.MathUtils.clamp(0.76 * (1 - u * 0.72), 0.14, 0.78);
    stardustFades.push(fade);

    stardustRecords.push({
      origin: pos,
      target: [pos[0], pos[1], pos[2]],
      normal: [parent.normal[0], parent.normal[1], parent.normal[2]],
      color: [parent.color[0], parent.color[1], parent.color[2]],
      size: preset.stardustBaseSize * (0.65 + (1 - u * 0.45) * 0.65),
      seed: rand(),
      layer: 'stardust',
      region: parent.region,
      motionAmp: config.motionAmpStardust * (0.65 + u * 0.9),
    });
  }

  // Dispose temporary solid geometry immediately — only discrete particles remain
  template.dispose();

  // Build 3 lightweight GPU Points draw calls
  const bodyGeo = buildPointsGeometry(bodyRecords);
  const sparkleGeo = buildPointsGeometry(sparkleRecords);
  const stardustGeo = buildPointsGeometry(stardustRecords, new Float32Array(stardustFades));

  const bodyMat = createBodyBeadMaterial();
  const sparkleMat = createSurfaceSparkleMaterial();
  const stardustMat = createStardustMaterial();

  const bodyPoints = new THREE.Points(bodyGeo, bodyMat);
  bodyPoints.name = 'DW_Particles_Layer01_BodyBeads';
  bodyPoints.frustumCulled = false;

  const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  sparklePoints.name = 'DW_Particles_Layer02_SurfaceSparkles';
  sparklePoints.frustumCulled = false;
  sparklePoints.renderOrder = 2;

  const stardustPoints = new THREE.Points(stardustGeo, stardustMat);
  stardustPoints.name = 'DW_Particles_Layer03_OuterStardust';
  stardustPoints.frustumCulled = false;
  stardustPoints.renderOrder = 3;

  const group = new THREE.Group();
  group.name = 'DatawhaleParticleSculptureRoot';
  group.scale.setScalar(config.scale);
  group.add(bodyPoints, sparklePoints, stardustPoints);

  const allParticles = [...bodyRecords, ...sparkleRecords, ...stardustRecords];
  const buildMs = Number((performance.now() - t0).toFixed(2));

  const update = (ctx: ParticleUpdateContext) => {
    const halfFovRad = THREE.MathUtils.degToRad(ctx.cameraFovDeg * 0.5);
    const scaleFactor = (ctx.viewportHeight * ctx.pixelRatio) / (2 * Math.tan(halfFovRad));
    const rmVal = ctx.reducedMotion ? 1.0 : 0.0;
    const focusVal = ctx.isFocused ? 1.0 : 0.0;

    bodyMat.uniforms.uTime.value = ctx.elapsed;
    bodyMat.uniforms.uScaleFactor.value = scaleFactor;
    bodyMat.uniforms.uReducedMotion.value = rmVal;
    bodyMat.uniforms.uRimBoost.value = ctx.isDragging ? 0.65 : ctx.proximity * 0.45;
    bodyMat.uniforms.uFocusLift.value = focusVal;

    sparkleMat.uniforms.uTime.value = ctx.elapsed;
    sparkleMat.uniforms.uScaleFactor.value = scaleFactor;
    sparkleMat.uniforms.uReducedMotion.value = rmVal;
    sparkleMat.uniforms.uFocusLift.value = focusVal;

    stardustMat.uniforms.uTime.value = ctx.elapsed;
    stardustMat.uniforms.uScaleFactor.value = scaleFactor;
    stardustMat.uniforms.uReducedMotion.value = rmVal;
    stardustMat.uniforms.uFocusLift.value = focusVal;
  };

  return {
    group,
    particles: allParticles,
    stats: {
      bodyCount: bodyRecords.length,
      sparkleCount: sparkleRecords.length,
      stardustCount: stardustRecords.length,
      totalCount: allParticles.length,
      drawCalls: 3,
      buildMs,
    },
    update,
    dispose: () => {
      bodyGeo.dispose();
      sparkleGeo.dispose();
      stardustGeo.dispose();
      bodyMat.dispose();
      sparkleMat.dispose();
      stardustMat.dispose();
    },
  };
}
