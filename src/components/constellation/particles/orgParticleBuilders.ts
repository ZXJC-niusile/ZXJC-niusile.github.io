import * as THREE from 'three';
import { createProceduralDatawhale } from '../proceduralDatawhale';
import {
  createProceduralBuptGamma,
  createProceduralStepFun,
  createProceduralTensorLayer,
  createProceduralTsinghuaC3I,
} from '../proceduralOrgSculptures';
import { ORG_PARTICLE_PALETTES, srgb255ToLinear } from './orgColorProfiles';
import {
  createBodyBeadMaterial,
  createStardustMaterial,
  createSurfaceSparkleMaterial,
} from './particleMaterials';
import { createSeededRandom, sampleMeshSurfaceUniform } from './surfaceSampler';
import type {
  DatawhaleRegion,
  ParticleQuality,
  ParticleRecord,
  ParticleSculptureHandle,
  ParticleUpdateContext,
} from './types';

function regionToCode(region: DatawhaleRegion): number {
  if (region === 'body') return 0;
  if (region === 'spout') return 1;
  if (region === 'eye') return 2;
  return 3;
}

function makeBurstVec(
  pos: [number, number, number],
  normal: [number, number, number],
  strength: number,
  rand: () => number
): [number, number, number] {
  const r = Math.hypot(pos[0], pos[1], pos[2]) || 0.1;
  const rx = pos[0] / r;
  const ry = pos[1] / r;
  const rz = pos[2] / r;
  // Combine outward radial + normal + gentle tangential spiral for organic reorganization (not firework)
  const tx = -ry;
  const ty = rx;
  const s = strength * (0.65 + rand() * 0.75);
  return [
    (rx * 0.65 + normal[0] * 0.35 + tx * 0.32 + (rand() - 0.5) * 0.25) * s,
    (ry * 0.65 + normal[1] * 0.35 + ty * 0.32 + (rand() - 0.5) * 0.25) * s,
    (rz * 0.65 + normal[2] * 0.35 + (rand() - 0.5) * 0.3) * s,
  ];
}

function buildPointsGeometry(
  records: ParticleRecord[],
  fades?: Float32Array
): THREE.BufferGeometry {
  const count = records.length;
  const positions = new Float32Array(count * 3);
  const targets = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const bursts = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const motionAmps = new Float32Array(count);
  const regions = new Float32Array(count);
  const gems = new Float32Array(count);
  const mobilities = new Float32Array(count);
  const phaseDelays = new Float32Array(count);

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

    bursts[i3] = rec.burst[0];
    bursts[i3 + 1] = rec.burst[1];
    bursts[i3 + 2] = rec.burst[2];

    colors[i3] = rec.color[0];
    colors[i3 + 1] = rec.color[1];
    colors[i3 + 2] = rec.color[2];

    sizes[i] = rec.size;
    seeds[i] = rec.seed;
    motionAmps[i] = rec.motionAmp;
    regions[i] = regionToCode(rec.region);
    gems[i] = rec.gemHighlight ?? 0;
    mobilities[i] =
      rec.mobility ??
      (rec.layer === 'stardust'
        ? 1.65
        : rec.layer === 'sparkle'
          ? 1.15
          : rec.region === 'eye' || rec.region === 'smile'
            ? 0.08
            : rec.region === 'spout'
              ? 0.95
              : 0.62);
    phaseDelays[i] =
      rec.phaseDelay ??
      (rec.layer === 'stardust'
        ? rec.seed * 0.11
        : rec.layer === 'sparkle'
          ? 0.05 + rec.seed * 0.16
          : 0.14 + rec.seed * 0.22);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aTarget', new THREE.BufferAttribute(targets, 3));
  geo.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aBurst', new THREE.BufferAttribute(bursts, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aMotionAmp', new THREE.BufferAttribute(motionAmps, 1));
  geo.setAttribute('aRegion', new THREE.BufferAttribute(regions, 1));
  geo.setAttribute('aGem', new THREE.BufferAttribute(gems, 1));
  geo.setAttribute('aMobility', new THREE.BufferAttribute(mobilities, 1));
  geo.setAttribute('aPhaseDelay', new THREE.BufferAttribute(phaseDelays, 1));
  if (fades) {
    geo.setAttribute('aFade', new THREE.BufferAttribute(fades, 1));
  }
  geo.computeBoundingSphere();
  return geo;
}

function finalizeParticleSculpture(
  name: string,
  scale: number,
  bodyRecords: ParticleRecord[],
  sparkleRecords: ParticleRecord[],
  stardustRecords: ParticleRecord[],
  stardustFades: number[],
  t0: number
): ParticleSculptureHandle {
  const bodyGeo = buildPointsGeometry(bodyRecords);
  const sparkleGeo = buildPointsGeometry(sparkleRecords);
  const stardustGeo = buildPointsGeometry(stardustRecords, new Float32Array(stardustFades));

  const bodyMat = createBodyBeadMaterial();
  const sparkleMat = createSurfaceSparkleMaterial();
  const stardustMat = createStardustMaterial();

  const bodyPoints = new THREE.Points(bodyGeo, bodyMat);
  bodyPoints.name = `${name}_LayerA_Body`;
  bodyPoints.frustumCulled = false;

  const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  sparklePoints.name = `${name}_LayerB_Sparkles`;
  sparklePoints.frustumCulled = false;
  sparklePoints.renderOrder = 2;

  const stardustPoints = new THREE.Points(stardustGeo, stardustMat);
  stardustPoints.name = `${name}_LayerC_Stardust`;
  stardustPoints.frustumCulled = false;
  stardustPoints.renderOrder = 3;

  const group = new THREE.Group();
  group.name = `${name}_ParticleRoot`;
  group.scale.setScalar(scale);
  group.add(bodyPoints, sparklePoints, stardustPoints);

  const allParticles = [...bodyRecords, ...sparkleRecords, ...stardustRecords];
  const buildMs = Number((performance.now() - t0).toFixed(2));

  const update = (ctx: ParticleUpdateContext) => {
    const halfFovRad = THREE.MathUtils.degToRad(ctx.cameraFovDeg * 0.5);
    const scaleFactor = (ctx.viewportHeight * ctx.pixelRatio) / (2 * Math.tan(halfFovRad));
    const rmVal = ctx.reducedMotion ? 1.0 : 0.0;
    const focusVal = ctx.isFocused ? 1.0 : 0.0;

    for (const mat of [bodyMat, sparkleMat, stardustMat]) {
      mat.uniforms.uTime.value = ctx.elapsed;
      mat.uniforms.uScaleFactor.value = scaleFactor;
      mat.uniforms.uReducedMotion.value = rmVal;
      mat.uniforms.uFocusLift.value = focusVal;
      mat.uniforms.uMouseLocal.value.copy(ctx.mouseLocal);
      mat.uniforms.uMouseVelLocal.value.copy(ctx.mouseVelLocal);
      mat.uniforms.uMouseActive.value = ctx.mouseActive;
      mat.uniforms.uDragAngularVel.value.copy(ctx.dragAngularVel);
      mat.uniforms.uActivationTime.value = ctx.activationTime;
      mat.uniforms.uBurstFlowDir.value.copy(ctx.burstFlowDir);
    }
    bodyMat.uniforms.uRimBoost.value = ctx.isDragging ? 0.72 : ctx.proximity * 0.65;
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

function appendSparklesAndStardust(
  bodyRecords: ParticleRecord[],
  sparkleRecords: ParticleRecord[],
  stardustRecords: ParticleRecord[],
  stardustFades: number[],
  sparkleCount: number,
  stardustCount: number,
  sparkleBaseSize: number,
  stardustBaseSize: number,
  sparkleTintHex: string,
  rand: () => number
) {
  const total = bodyRecords.length;
  if (total === 0) return;
  const cSparkle = new THREE.Color(sparkleTintHex);
  const tmp = new THREE.Color();

  for (let i = 0; i < sparkleCount; i++) {
    const parent = bodyRecords[Math.floor(rand() * total)];
    const outDist = 0.008 + rand() * 0.026;
    const pos: [number, number, number] = [
      parent.origin[0] + parent.normal[0] * outDist + (rand() - 0.5) * 0.022,
      parent.origin[1] + parent.normal[1] * outDist + (rand() - 0.5) * 0.022,
      parent.origin[2] + parent.normal[2] * outDist + (rand() - 0.5) * 0.022,
    ];
    tmp.setRGB(parent.color[0], parent.color[1], parent.color[2]).lerp(cSparkle, 0.38);
    sparkleRecords.push({
      origin: pos,
      target: [pos[0], pos[1], pos[2]],
      normal: [parent.normal[0], parent.normal[1], parent.normal[2]],
      burst: makeBurstVec(pos, parent.normal, 0.58, rand),
      color: [tmp.r, tmp.g, tmp.b],
      size: sparkleBaseSize * (0.7 + rand() * 0.65),
      seed: rand(),
      layer: 'sparkle',
      region: parent.region,
      motionAmp: 0.013 * (0.7 + rand() * 0.6),
    });
  }

  for (let i = 0; i < stardustCount; i++) {
    const parent = bodyRecords[Math.floor(rand() * total)];
    const u = rand();
    const dist = 0.075 + Math.pow(u, 1.5) * 0.38;
    const spread = 0.045 + dist * 0.45;
    const pos: [number, number, number] = [
      parent.origin[0] + parent.normal[0] * dist + (rand() - 0.5) * spread,
      parent.origin[1] + parent.normal[1] * dist + (rand() - 0.5) * spread,
      parent.origin[2] + parent.normal[2] * dist + (rand() - 0.5) * spread,
    ];
    stardustFades.push(THREE.MathUtils.clamp(0.8 * (1 - u * 0.72), 0.16, 0.82));
    stardustRecords.push({
      origin: pos,
      target: [pos[0], pos[1], pos[2]],
      normal: [parent.normal[0], parent.normal[1], parent.normal[2]],
      burst: makeBurstVec(pos, parent.normal, 0.92, rand),
      color: [parent.color[0], parent.color[1], parent.color[2]],
      size: stardustBaseSize * (0.68 + (1 - u * 0.42) * 0.68),
      seed: rand(),
      layer: 'stardust',
      region: parent.region,
      motionAmp: 0.045 * (0.65 + u * 0.95),
    });
  }
}

/**
 * Pronounced 3-tier particle scale system:
 * - ~11% Hero Large Gem Beads (1.55x .. 1.92x) for bold 3D volume rhythm
 * - ~60% Medium Structural Beads (0.92x .. 1.15x) for crisp silhouette
 * - ~29% Fine Mist Dust (0.48x .. 0.70x) for airy digital-matter richness
 */
function tieredSize(base: number, rand: () => number, ridgeBias = 0): { size: number; gem: number } {
  const r = rand();
  const largeCutoff = 0.10 + ridgeBias * 0.14;
  if (r < largeCutoff) {
    return { size: base * (1.52 + rand() * 0.38), gem: 0.75 + rand() * 0.25 };
  }
  if (r < largeCutoff + 0.6) {
    return { size: base * (0.9 + rand() * 0.24), gem: ridgeBias > 0.4 && rand() < 0.18 ? 0.65 : 0 };
  }
  return { size: base * (0.48 + rand() * 0.22), gem: rand() < 0.14 ? 0.55 : 0 };
}

// =============================================================================
// 1. DATAWHALE — Iconic Living Particle Whale (Hero Sculpture)
// =============================================================================

function isInsideDatawhaleCutout(x: number, y: number): boolean {
  const dxE = x - 0.504;
  const dyE = y - -0.301;
  if (dxE * dxE + dyE * dyE < 0.072 * 0.072) return true;

  if (x >= 0.055 && x <= 0.778 && y <= -0.44 && y >= -0.75) {
    const t = (x - 0.055) / (0.778 - 0.055);
    const yLower = -0.734 - 0.046 * Math.sin(t * Math.PI * 0.72) + 0.28 * Math.pow(t, 2.05);
    const yUpper = -0.718 + 0.274 * Math.pow(t, 1.48) + 0.022 * Math.sin(t * Math.PI);
    if (y >= yLower - 0.01 && y <= yUpper + 0.01) return true;
  }
  return false;
}

function isNearDatawhaleFeatureRim(x: number, y: number): boolean {
  const dxE = x - 0.504;
  const dyE = y - -0.301;
  const dEye = Math.hypot(dxE, dyE);
  if (dEye >= 0.068 && dEye <= 0.115) return true;

  if (x >= 0.04 && x <= 0.80 && y <= -0.42 && y >= -0.78) {
    const t = Math.max(0, Math.min(1, (x - 0.055) / (0.778 - 0.055)));
    const yLower = -0.734 - 0.046 * Math.sin(t * Math.PI * 0.72) + 0.28 * Math.pow(t, 2.05);
    const yUpper = -0.718 + 0.274 * Math.pow(t, 1.48) + 0.022 * Math.sin(t * Math.PI);
    if (Math.abs(y - yLower) < 0.036 || Math.abs(y - yUpper) < 0.036) return true;
  }
  return false;
}

export function createDatawhaleLivingParticles(quality: ParticleQuality): ParticleSculptureHandle {
  const t0 = performance.now();
  const qScale = quality === 'high' ? 1 : quality === 'medium' ? 0.72 : 0.48;
  const rand = createSeededRandom(20260401);
  const pal = ORG_PARTICLE_PALETTES.datawhalechina;

  const template = createProceduralDatawhale({ quality: 'high', scale: 1.0 });
  const bodyMesh = template.group.getObjectByName('DW_WhaleBody') as THREE.Mesh | undefined;
  const spoutL = template.group.getObjectByName('DW_WaterSpout_L') as THREE.Mesh | undefined;
  const spoutR = template.group.getObjectByName('DW_WaterSpout_R') as THREE.Mesh | undefined;
  const eyeF = template.group.getObjectByName('DW_Eye_Front') as THREE.Mesh | undefined;
  const eyeB = template.group.getObjectByName('DW_Eye_Back') as THREE.Mesh | undefined;
  const smileF = template.group.getObjectByName('DW_Smile_Front') as THREE.Mesh | undefined;
  const smileB = template.group.getObjectByName('DW_Smile_Back') as THREE.Mesh | undefined;

  const cDeep = new THREE.Color(pal.deep);
  const cMid = new THREE.Color(pal.mid);
  const cLight = new THREE.Color(pal.light);
  const cSpoutA = new THREE.Color('#2786DE');
  const cSpoutB = new THREE.Color('#70BCEB');
  const cPearl = new THREE.Color('#F7F7F2');
  const tmp = new THREE.Color();

  const bodyRecords: ParticleRecord[] = [];
  const sparkleRecords: ParticleRecord[] = [];
  const stardustRecords: ParticleRecord[] = [];
  const stardustFades: number[] = [];

  if (bodyMesh) {
    const spacing = quality === 'high' ? 0.0275 : quality === 'medium' ? 0.034 : 0.043;
    const samples = sampleMeshSurfaceUniform(bodyMesh, Math.round(5800 * qScale), spacing, rand);
    for (const s of samples) {
      if (isInsideDatawhaleCutout(s.position.x, s.position.y)) continue;
      const yNorm = THREE.MathUtils.clamp((s.position.y + 0.82) / 1.32, 0, 1);
      const xNorm = THREE.MathUtils.clamp((s.position.x + 0.96) / 1.92, 0, 1);
      const isTail = s.position.x < -0.45;
      const isFeatureHalo = isNearDatawhaleFeatureRim(s.position.x, s.position.y);

      // Rich crystal-glass blue concentration: deep underside (#1756B5) -> mid body (#2786DE), light (#70BCEB) only on upper crown
      const lightBias = isFeatureHalo
        ? 0.08
        : THREE.MathUtils.clamp(yNorm * 0.58 + s.normal.y * 0.28 + xNorm * 0.10 + (rand() - 0.5) * 0.06, 0, 1);
      if (lightBias < 0.68) tmp.copy(cDeep).lerp(cMid, lightBias / 0.68);
      else tmp.copy(cMid).lerp(cLight, (lightBias - 0.68) / 0.32);

      const isRim = Math.abs(s.normal.z) < 0.45 || yNorm > 0.72;
      const ts = tieredSize(quality === 'high' ? 0.0255 : 0.031, rand, isRim ? 0.55 : 0.0);
      if (ts.gem > 0.72 && !isFeatureHalo && yNorm > 0.55) {
        tmp.lerp(new THREE.Color(pal.gem), 0.18);
      }

      const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
      const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: norm,
        burst: makeBurstVec(pos, norm, isTail ? 0.78 : isRim ? 0.58 : 0.34, rand),
        color: [tmp.r, tmp.g, tmp.b],
        size: ts.size,
        gemHighlight: ts.gem,
        seed: rand(),
        layer: 'body',
        region: 'body',
        motionAmp: (isTail ? 0.016 : isRim ? 0.01 : 0.0065) * (0.75 + rand() * 0.5),
      });
    }
  }

  // Light, airy, mist-like water spouts + rising mist droplets
  for (const sm of [spoutL, spoutR]) {
    if (!sm) continue;
    const isR = sm === spoutR;
    const samples = sampleMeshSurfaceUniform(
      sm,
      Math.round((isR ? 320 : 170) * qScale),
      quality === 'high' ? 0.019 : 0.024,
      rand
    );
    for (const s of samples) {
      const h = THREE.MathUtils.clamp((s.position.y - 0.52) / 0.34, 0, 1);
      tmp.copy(cSpoutA).lerp(cSpoutB, h);
      const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
      const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
      const ts = tieredSize(0.02, rand, 0.5);
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: norm,
        burst: makeBurstVec(pos, norm, 0.85, rand),
        color: [tmp.r, tmp.g, tmp.b],
        size: ts.size,
        gemHighlight: Math.max(0.45, ts.gem),
        seed: rand(),
        layer: 'body',
        region: 'spout',
        motionAmp: 0.018 * (0.8 + h * 0.6),
      });
    }
  }

  // High-density crisp bright-white pearl clusters for Eyes & Smile (protected key-feature anchors!)
  for (const em of [eyeF, eyeB]) {
    if (!em) continue;
    const samples = sampleMeshSurfaceUniform(em, Math.round(135 * qScale), 0.0088, rand);
    for (const s of samples) {
      const pos: [number, number, number] = [
        s.position.x + s.normal.x * 0.012,
        s.position.y + s.normal.y * 0.012,
        s.position.z + s.normal.z * 0.012,
      ];
      const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: norm,
        burst: makeBurstVec(pos, norm, 0.16, rand),
        color: [cPearl.r, cPearl.g, cPearl.b],
        size: 0.0225 * (0.92 + rand() * 0.18),
        seed: rand(),
        layer: 'body',
        region: 'eye',
        motionAmp: 0.0022,
        mobility: 0.07,
        phaseDelay: 0.34,
      });
    }
  }

  for (const sm of [smileF, smileB]) {
    if (!sm) continue;
    const samples = sampleMeshSurfaceUniform(sm, Math.round(480 * qScale), 0.0108, rand);
    for (const s of samples) {
      const pos: [number, number, number] = [
        s.position.x + s.normal.x * 0.012,
        s.position.y + s.normal.y * 0.012,
        s.position.z + s.normal.z * 0.012,
      ];
      const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: norm,
        burst: makeBurstVec(pos, norm, 0.18, rand),
        color: [cPearl.r, cPearl.g, cPearl.b],
        size: 0.0235 * (0.9 + rand() * 0.2),
        seed: rand(),
        layer: 'body',
        region: 'smile',
        motionAmp: 0.0024,
        mobility: 0.07,
        phaseDelay: 0.34,
      });
    }
  }

  template.dispose();

  appendSparklesAndStardust(
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    Math.round(1800 * qScale),
    Math.round(320 * qScale),
    0.0145,
    0.021,
    pal.sparkle,
    rand
  );

  return finalizeParticleSculpture(
    'Datawhale',
    1.08,
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    t0
  );
}

// =============================================================================
// 2. STEPFUN — High-Density True Obsidian Black Emblem + Crisp Pure-White Steps
// =============================================================================

export function createStepFunLivingParticles(quality: ParticleQuality): ParticleSculptureHandle {
  const t0 = performance.now();
  const qScale = quality === 'high' ? 1 : quality === 'medium' ? 0.72 : 0.48;
  const rand = createSeededRandom(20260402);
  const pal = ORG_PARTICLE_PALETTES['stepfun-ai'];

  const template = createProceduralStepFun('high', 1.0);
  const cDeep = new THREE.Color(pal.deep);
  const cMid = new THREE.Color(pal.mid);
  const cLight = new THREE.Color(pal.light);
  const cWhite = new THREE.Color('#FFFFFF');
  const cRim = new THREE.Color('#303540');
  const tmp = new THREE.Color();

  const bodyRecords: ParticleRecord[] = [];
  const sparkleRecords: ParticleRecord[] = [];
  const stardustRecords: ParticleRecord[] = [];
  const stardustFades: number[] = [];

  const meshes: THREE.Mesh[] = [];
  template.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshes.push(obj);
  });

  const stepBoxes: Array<[number, number]> = [
    [-1, -1],
    [0, -1],
    [0, 0],
    [0, 1],
    [1, 1],
  ];
  const isInsideStepTile = (x: number, y: number, z: number): boolean => {
    const zSign = z >= 0 ? 1 : -1;
    for (const [cx, cy] of stepBoxes) {
      // Leave crisp jet-black obsidian particles inside the gutters between the 5 white squares
      if (Math.abs(x - cx * zSign * 0.375) < 0.142 && Math.abs(y - cy * 0.375) < 0.142) {
        return true;
      }
    }
    return false;
  };

  // meshes[0] = obsidian disc, meshes[1] = equator band, meshes[2..11] = 10 raised porcelain staircase blocks
  meshes.forEach((mesh, idx) => {
    if (idx === 0) {
      const samples = sampleMeshSurfaceUniform(mesh, Math.round(3800 * qScale), quality === 'high' ? 0.028 : 0.036, rand);
      for (const s of samples) {
        if (Math.abs(s.position.z) > 0.09 && isInsideStepTile(s.position.x, s.position.y, s.position.z)) {
          continue;
        }
        const yN = THREE.MathUtils.clamp((s.position.y + 0.9) / 1.8, 0, 1);
        tmp.copy(cDeep).lerp(cMid, yN * 0.55).lerp(cLight, Math.max(0, s.normal.y) * 0.14);
        const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
        const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
        const ts = tieredSize(0.03, rand, Math.abs(s.normal.z) < 0.4 ? 0.35 : 0);
        bodyRecords.push({
          origin: pos,
          target: [pos[0], pos[1], pos[2]],
          normal: norm,
          burst: makeBurstVec(pos, norm, 0.34, rand),
          color: [tmp.r, tmp.g, tmp.b],
          size: ts.size,
          gemHighlight: ts.gem * 0.35,
          seed: rand(),
          layer: 'body',
          region: 'body',
          motionAmp: 0.004,
        });
      }
    } else if (idx === 1) {
      const samples = sampleMeshSurfaceUniform(mesh, Math.round(540 * qScale), 0.024, rand);
      for (const s of samples) {
        const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
        const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
        bodyRecords.push({
          origin: pos,
          target: [pos[0], pos[1], pos[2]],
          normal: norm,
          burst: makeBurstVec(pos, norm, 0.55, rand),
          color: [cRim.r, cRim.g, cRim.b],
          size: 0.024,
          seed: rand(),
          layer: 'body',
          region: 'spout',
          motionAmp: 0.0055,
        });
      }
    } else {
      const samples = sampleMeshSurfaceUniform(mesh, Math.round(300 * qScale), 0.013, rand);
      for (const s of samples) {
        const pos: [number, number, number] = [
          s.position.x + s.normal.x * 0.008,
          s.position.y + s.normal.y * 0.008,
          s.position.z + s.normal.z * 0.008,
        ];
        const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
        bodyRecords.push({
          origin: pos,
          target: [pos[0], pos[1], pos[2]],
          normal: norm,
          burst: makeBurstVec(pos, norm, 0.22, rand),
          color: [cWhite.r, cWhite.g, cWhite.b],
          size: 0.025,
          gemHighlight: 0.88,
          seed: rand(),
          layer: 'body',
          region: 'eye',
          motionAmp: 0.002,
          mobility: 0.07,
          phaseDelay: 0.34,
        });
      }
    }
  });

  template.dispose();

  appendSparklesAndStardust(
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    Math.round(360 * qScale),
    Math.round(140 * qScale),
    0.011,
    0.017,
    pal.sparkle,
    rand
  );

  const handle = finalizeParticleSculpture(
    'StepFun',
    0.98,
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    t0
  );

  // Invisible depth-only inner occluder disc prevents the back-side white blocks from bleeding through the front!
  const occGeo = new THREE.CylinderGeometry(0.86, 0.86, 0.09, 36);
  occGeo.rotateX(Math.PI / 2);
  const occMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true });
  const occMesh = new THREE.Mesh(occGeo, occMat);
  occMesh.name = 'StepFunDepthOccluder';
  occMesh.renderOrder = -1;
  handle.group.add(occMesh);

  const origDispose = handle.dispose;
  handle.dispose = () => {
    origDispose();
    occGeo.dispose();
    occMat.dispose();
  };

  return handle;
}

// =============================================================================
// 3. ZXJC — High-Density Pixel-Sampled Avatar Particle Medallion + Jade/Gold Ring
// =============================================================================

export function createZXJCLivingParticles(quality: ParticleQuality): ParticleSculptureHandle {
  const t0 = performance.now();
  const qScale = quality === 'high' ? 1 : quality === 'medium' ? 0.72 : 0.5;
  const rand = createSeededRandom(20260403);
  const pal = ORG_PARTICLE_PALETTES.ZXJC;

  const cTealA = new THREE.Color(pal.deep);
  const cTealB = new THREE.Color(pal.light);
  const cGold = new THREE.Color(pal.accent);
  const cPlaceholder = new THREE.Color('#E8F5F3');
  const tmp = new THREE.Color();

  const bodyRecords: ParticleRecord[] = [];
  const sparkleRecords: ParticleRecord[] = [];
  const stardustRecords: ParticleRecord[] = [];
  const stardustFades: number[] = [];

  // Record index range of front & back avatar beads so we can color them live when /img/avatar.jpg loads!
  const avatarMappings: Array<{ recordIdx: number; u: number; v: number }> = [];

  // 1. Ultra-crisp golden-angle Vogel spiral avatar disc (front & back, zero orthogonal grid moire!)
  const discSamplesPerSide = quality === 'high' ? 2450 : quality === 'medium' ? 1550 : 920;
  const rad = 0.785;
  const goldenAngle = 2.3999632297286533;
  const meanSpacing = (rad * 1.77) / Math.sqrt(discSamplesPerSide);

  for (const zSign of [1, -1] as const) {
    for (let i = 0; i < discSamplesPerSide; i++) {
      const frac = (i + 0.5) / discSamplesPerSide;
      const baseR = rad * Math.sqrt(frac);
      const baseAng = i * goldenAngle + (zSign < 0 ? 1.1 : 0);
      const jx = (rand() - 0.5) * meanSpacing * 0.24;
      const jy = (rand() - 0.5) * meanSpacing * 0.24;
      const x = baseR * Math.cos(baseAng) + jx;
      const y = baseR * Math.sin(baseAng) + jy;
      const r = Math.hypot(x, y);
      if (r > rad) continue;

      const rNorm = r / rad;
      const z = zSign * (0.11 + 0.055 * Math.cos(rNorm * Math.PI * 0.5));
      const nx = (x / (rad + 1e-4)) * 0.22;
      const ny = (y / (rad + 1e-4)) * 0.22;
      const nz = zSign * 0.95;
      const nLen = Math.hypot(nx, ny, nz);
      const pos: [number, number, number] = [x, y, z];
      const norm: [number, number, number] = [nx / nLen, ny / nLen, nz / nLen];

      const recIdx = bodyRecords.length;
      // UV mapped identically to upright circular avatar
      const u = zSign > 0 ? 0.5 + x / (rad * 2) : 0.5 - x / (rad * 2);
      const v = 0.5 - y / (rad * 2);
      avatarMappings.push({ recordIdx: recIdx, u, v });

      const baseSize = quality === 'high' ? 0.0275 : quality === 'medium' ? 0.0345 : 0.0435;
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: norm,
        burst: makeBurstVec(pos, norm, 0.22, rand),
        color: [cPlaceholder.r, cPlaceholder.g, cPlaceholder.b],
        size: baseSize * (0.94 + rand() * 0.14),
        seed: rand(),
        layer: 'body',
        region: 'eye', // crisp enamel artwork shading
        motionAmp: 0.002,
        mobility: 0.07,
        phaseDelay: 0.35,
      });
    }
  }

  // 2. Clean luminous pine-teal particle ring housing + delicate gold inner hairline ring
  const ringCount = Math.round(780 * qScale);
  for (let i = 0; i < ringCount; i++) {
    const ang = (i / ringCount) * Math.PI * 2 + (rand() - 0.5) * 0.02;
    const tubeAng = rand() * Math.PI * 2;
    const majorR = 0.875;
    const minorR = 0.085;
    const x = (majorR + minorR * Math.cos(tubeAng)) * Math.cos(ang);
    const y = (majorR + minorR * Math.cos(tubeAng)) * Math.sin(ang);
    const z = minorR * Math.sin(tubeAng) * 1.45;
    const nx = Math.cos(tubeAng) * Math.cos(ang);
    const ny = Math.cos(tubeAng) * Math.sin(ang);
    const nz = Math.sin(tubeAng);
    const pos: [number, number, number] = [x, y, z];
    const norm: [number, number, number] = [nx, ny, nz];

    const isGoldTrim = i % 7 === 0;
    if (isGoldTrim) tmp.copy(cGold);
    else tmp.copy(cTealA).lerp(cTealB, 0.5 + 0.5 * Math.sin(ang));

    const ts = tieredSize(0.0235, rand, isGoldTrim ? 0.65 : 0.2);
    bodyRecords.push({
      origin: pos,
      target: [pos[0], pos[1], pos[2]],
      normal: norm,
      burst: makeBurstVec(pos, norm, 0.58, rand),
      color: [tmp.r, tmp.g, tmp.b],
      size: ts.size,
      gemHighlight: isGoldTrim ? 0.85 : ts.gem,
      seed: rand(),
      layer: 'body',
      region: 'spout',
      motionAmp: 0.005,
    });
  }

  appendSparklesAndStardust(
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    Math.round(420 * qScale),
    Math.round(95 * qScale),
    0.012,
    0.017,
    pal.sparkle,
    rand
  );

  const handle = finalizeParticleSculpture(
    'ZXJC',
    1.0,
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    t0
  );

  // Asynchronously sample true pixel colors from /img/avatar.jpg into the GPU aColor attribute!
  if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx2d = canvas.getContext('2d');
      if (!ctx2d) return;
      ctx2d.drawImage(img, 0, 0, size, size);
      const data = ctx2d.getImageData(0, 0, size, size).data;

      const bodyPts = handle.group.getObjectByName('ZXJC_LayerA_Body') as THREE.Points | undefined;
      const colorAttr = bodyPts?.geometry.getAttribute('aColor') as THREE.BufferAttribute | undefined;
      if (!colorAttr) return;

      for (const m of avatarMappings) {
        const px = Math.max(0, Math.min(size - 1, Math.floor(m.u * (size - 1))));
        const py = Math.max(0, Math.min(size - 1, Math.floor(m.v * (size - 1))));
        const off = (py * size + px) * 4;
        const lr = srgb255ToLinear(data[off]);
        const lg = srgb255ToLinear(data[off + 1]);
        const lb = srgb255ToLinear(data[off + 2]);
        colorAttr.setXYZ(m.recordIdx, lr, lg, lb);
      }
      colorAttr.needsUpdate = true;
    };
    img.src = '/img/avatar.jpg';
  }

  return handle;
}

// =============================================================================
// 4. TENSORLAYER — Modular Technical-Structure Particle "T/L" Sculpture
// =============================================================================

export function createTensorLayerLivingParticles(quality: ParticleQuality): ParticleSculptureHandle {
  const t0 = performance.now();
  const qScale = quality === 'high' ? 1 : quality === 'medium' ? 0.72 : 0.48;
  const rand = createSeededRandom(20260404);
  const pal = ORG_PARTICLE_PALETTES.tensorlayer;

  const template = createProceduralTensorLayer('high', 1.0);
  const cDeep = new THREE.Color(pal.deep);
  const cMid = new THREE.Color(pal.mid);
  const cLight = new THREE.Color(pal.light);
  const cSilver = new THREE.Color(pal.accent);
  const tmp = new THREE.Color();

  const bodyRecords: ParticleRecord[] = [];
  const sparkleRecords: ParticleRecord[] = [];
  const stardustRecords: ParticleRecord[] = [];
  const stardustFades: number[] = [];

  const meshes: THREE.Mesh[] = [];
  template.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshes.push(obj);
  });

  // meshes[0]=topBar, [1]=stem, [2]=foot, [3..7]=silver collars & caps
  meshes.forEach((mesh, idx) => {
    const isSilver = idx >= 3;
    const count = Math.round((isSilver ? 185 : idx === 1 ? 980 : 1180) * qScale);
    const spacing = quality === 'high' ? (isSilver ? 0.018 : 0.0245) : 0.033;
    const samples = sampleMeshSurfaceUniform(mesh, count, spacing, rand);

    for (const s of samples) {
      if (isSilver) {
        tmp.copy(cSilver);
      } else {
        const yN = THREE.MathUtils.clamp((s.position.y + 0.75) / 1.5, 0, 1);
        tmp.copy(idx === 1 ? cDeep : cMid).lerp(cLight, yN * 0.24 + Math.max(0, s.normal.y) * 0.14);
      }
      const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
      const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
      const ts = tieredSize(isSilver ? 0.021 : 0.025, rand, isSilver ? 0.65 : 0.2);
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: norm,
        burst: makeBurstVec(pos, norm, 0.42, rand),
        color: [tmp.r, tmp.g, tmp.b],
        size: ts.size,
        gemHighlight: isSilver ? 0.8 : ts.gem,
        seed: rand(),
        layer: 'body',
        region: isSilver ? 'eye' : 'body',
        motionAmp: isSilver ? 0.0025 : 0.0036,
        mobility: isSilver ? 0.12 : 0.42,
        phaseDelay: isSilver ? 0.3 : 0.16 + rand() * 0.18,
      });
    }
  });

  template.dispose();

  appendSparklesAndStardust(
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    Math.round(520 * qScale),
    Math.round(140 * qScale),
    0.0135,
    0.019,
    pal.sparkle,
    rand
  );

  return finalizeParticleSculpture(
    'TensorLayer',
    0.98,
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    t0
  );
}

// =============================================================================
// 5. BUPT-GAMMA — High-Tech Particle Graph Neural Network Core Sphere
// =============================================================================

export function createBuptGammaLivingParticles(quality: ParticleQuality): ParticleSculptureHandle {
  const t0 = performance.now();
  const qScale = quality === 'high' ? 1 : quality === 'medium' ? 0.72 : 0.48;
  const rand = createSeededRandom(20260405);
  const pal = ORG_PARTICLE_PALETTES['BUPT-GAMMA'];

  const template = createProceduralBuptGamma('high', 1.0);
  const cDeep = new THREE.Color(pal.deep);
  const cMid = new THREE.Color(pal.mid);
  const cLight = new THREE.Color(pal.light);
  const cCore = new THREE.Color(pal.accent);
  const cEdge = new THREE.Color('#648EE0');
  const tmp = new THREE.Color();

  const bodyRecords: ParticleRecord[] = [];
  const sparkleRecords: ParticleRecord[] = [];
  const stardustRecords: ParticleRecord[] = [];
  const stardustFades: number[] = [];

  const meshes: THREE.Mesh[] = [];
  template.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshes.push(obj);
  });

  // meshes[0]=core sphere, meshes[1..13]=13 graph nodes, meshes[14..]=36 connecting rods
  meshes.forEach((mesh, idx) => {
    if (idx === 0) {
      // High-density luminous core sphere
      const samples = sampleMeshSurfaceUniform(mesh, Math.round(1150 * qScale), quality === 'high' ? 0.025 : 0.032, rand);
      for (const s of samples) {
        tmp.copy(cCore).lerp(cLight, Math.max(0, s.normal.y) * 0.18);
        const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
        const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
        const ts = tieredSize(0.024, rand, 0.35);
        bodyRecords.push({
          origin: pos,
          target: [pos[0], pos[1], pos[2]],
          normal: norm,
          burst: makeBurstVec(pos, norm, 0.34, rand),
          color: [tmp.r, tmp.g, tmp.b],
          size: ts.size,
          gemHighlight: ts.gem,
          seed: rand(),
          layer: 'body',
          region: 'body',
          motionAmp: 0.0055,
        });
      }
    } else if (idx <= 13) {
      // Distinct larger-bead outer network nodes
      const nodePalette = [cMid, cDeep, cLight];
      const baseC = nodePalette[(idx - 1) % 3];
      const samples = sampleMeshSurfaceUniform(mesh, Math.round(92 * qScale), 0.021, rand);
      for (const s of samples) {
        const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
        const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
        bodyRecords.push({
          origin: pos,
          target: [pos[0], pos[1], pos[2]],
          normal: norm,
          burst: makeBurstVec(pos, norm, 0.58, rand),
          color: [baseC.r, baseC.g, baseC.b],
          size: 0.0275 * (0.9 + rand() * 0.25),
          seed: rand(),
          layer: 'body',
          region: 'spout',
          motionAmp: 0.0045,
        });
      }
    } else {
      // Crisp, continuous particle spine chains along every network connection rod
      const samples = sampleMeshSurfaceUniform(mesh, Math.round(52 * qScale), 0.0175, rand);
      for (const s of samples) {
        const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
        const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
        bodyRecords.push({
          origin: pos,
          target: [pos[0], pos[1], pos[2]],
          normal: norm,
          burst: makeBurstVec(pos, norm, 0.36, rand),
          color: [cEdge.r, cEdge.g, cEdge.b],
          size: 0.0195,
          seed: rand(),
          layer: 'body',
          region: 'body',
          motionAmp: 0.0028,
          mobility: 0.16,
          phaseDelay: 0.28,
        });
      }
    }
  });

  template.dispose();

  appendSparklesAndStardust(
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    Math.round(1050 * qScale),
    Math.round(240 * qScale),
    0.014,
    0.02,
    pal.sparkle,
    rand
  );

  return finalizeParticleSculpture(
    'BUPT-GAMMA',
    0.98,
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    t0
  );
}

// =============================================================================
// 6. TSINGHUAC3I — Bright Modern Purple "D" Particle Sculpture + Fine Gold Trim
// =============================================================================

export function createTsinghuaC3ILivingParticles(quality: ParticleQuality): ParticleSculptureHandle {
  const t0 = performance.now();
  const qScale = quality === 'high' ? 1 : quality === 'medium' ? 0.72 : 0.48;
  const rand = createSeededRandom(20260406);
  const pal = ORG_PARTICLE_PALETTES.TsinghuaC3I;

  const template = createProceduralTsinghuaC3I('high', 1.0);
  const cDeep = new THREE.Color(pal.deep);
  const cMid = new THREE.Color(pal.mid);
  const cLight = new THREE.Color(pal.light);
  const cGold = new THREE.Color(pal.accent);
  const tmp = new THREE.Color();

  const bodyRecords: ParticleRecord[] = [];
  const sparkleRecords: ParticleRecord[] = [];
  const stardustRecords: ParticleRecord[] = [];
  const stardustFades: number[] = [];

  const meshes: THREE.Mesh[] = [];
  template.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshes.push(obj);
  });

  // meshes[0]=D arch, [1]=amethyst spine, [2..4]=3 gold bars, [5]=inner gold trim, [6]=bottom gold triangle
  meshes.forEach((mesh, idx) => {
    const isGold = idx >= 2;
    const count = Math.round((idx === 0 ? 2250 : idx === 1 ? 940 : idx === 5 ? 390 : 230) * qScale);
    const spacing = quality === 'high' ? (isGold ? 0.0175 : 0.0255) : 0.034;
    const samples = sampleMeshSurfaceUniform(mesh, count, spacing, rand);

    for (const s of samples) {
      if (isGold) {
        tmp.copy(cGold);
      } else {
        const yN = THREE.MathUtils.clamp((s.position.y + 0.9) / 1.8, 0, 1);
        tmp.copy(idx === 0 ? cDeep : cMid).lerp(cLight, yN * 0.22 + Math.max(0, s.normal.y) * 0.12);
      }
      const pos: [number, number, number] = [s.position.x, s.position.y, s.position.z];
      const norm: [number, number, number] = [s.normal.x, s.normal.y, s.normal.z];
      const ts = tieredSize(isGold ? 0.022 : 0.026, rand, isGold ? 0.75 : 0.25);
      bodyRecords.push({
        origin: pos,
        target: [pos[0], pos[1], pos[2]],
        normal: norm,
        burst: makeBurstVec(pos, norm, isGold ? 0.35 : 0.38, rand),
        color: [tmp.r, tmp.g, tmp.b],
        size: ts.size,
        gemHighlight: isGold ? 0.88 : ts.gem,
        seed: rand(),
        layer: 'body',
        region: isGold ? 'eye' : 'body',
        motionAmp: isGold ? 0.0032 : 0.004,
        mobility: isGold ? 0.14 : 0.42,
        phaseDelay: isGold ? 0.3 : 0.18 + rand() * 0.16,
      });
    }
  });

  template.dispose();

  appendSparklesAndStardust(
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    Math.round(1050 * qScale),
    Math.round(220 * qScale),
    0.0135,
    0.0195,
    pal.sparkle,
    rand
  );

  return finalizeParticleSculpture(
    'TsinghuaC3I',
    0.98,
    bodyRecords,
    sparkleRecords,
    stardustRecords,
    stardustFades,
    t0
  );
}

// =============================================================================
// Unified Registry for All 6 Living Particle Sculptures
// =============================================================================

export function createLivingOrgParticles(
  orgId: string,
  quality: ParticleQuality
): ParticleSculptureHandle | null {
  switch (orgId) {
    case 'datawhalechina':
      return createDatawhaleLivingParticles(quality);
    case 'stepfun-ai':
      return createStepFunLivingParticles(quality);
    case 'ZXJC':
      return createZXJCLivingParticles(quality);
    case 'tensorlayer':
      return createTensorLayerLivingParticles(quality);
    case 'BUPT-GAMMA':
      return createBuptGammaLivingParticles(quality);
    case 'TsinghuaC3I':
      return createTsinghuaC3ILivingParticles(quality);
    default:
      return null;
  }
}
