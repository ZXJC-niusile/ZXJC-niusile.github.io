import * as THREE from 'three';
import type { ConstellationOrg } from '../constellationData';
import { lerpColorOKLab, ORG_PARTICLE_PALETTES } from './orgColorProfiles';
import { createSeededRandom } from './surfaceSampler';
import type { ParticleQuality } from './types';

export interface ParticleFlowSystemHandle {
  group: THREE.Group;
  particleCount: number;
  update: (ctx: {
    elapsed: number;
    pixelRatio: number;
    viewportHeight: number;
    cameraFovDeg: number;
    reducedMotion: boolean;
    hoveredOrgId: string | null;
    selectedOrgId: string | null;
    theaterProgress: number;
    visibilityScale?: number;
    mouseWorld?: THREE.Vector3;
    mouseActive?: number;
  }) => void;
  dispose: () => void;
}

interface SemanticFlowEdge {
  aId: string;
  bId: string;
  kind: 'contribution' | 'framework-dependency';
  arcY: number;
  arcZ: number;
}

/**
 * Strictly 6 authentic semantic connections:
 * - 5 direct personal open-source contribution streams radiating from ZXJC
 * - 1 technical framework dependency stream (TensorLayerX -> GammaGL) forming the bottom triangle
 */
const FLOW_EDGES: SemanticFlowEdge[] = [
  { aId: 'ZXJC', bId: 'datawhalechina', kind: 'contribution', arcY: 0.52, arcZ: -0.55 },
  { aId: 'ZXJC', bId: 'stepfun-ai', kind: 'contribution', arcY: 0.25, arcZ: -0.65 },
  { aId: 'ZXJC', bId: 'TsinghuaC3I', kind: 'contribution', arcY: 0.45, arcZ: -0.55 },
  { aId: 'ZXJC', bId: 'tensorlayer', kind: 'contribution', arcY: -0.35, arcZ: -0.6 },
  { aId: 'ZXJC', bId: 'BUPT-GAMMA', kind: 'contribution', arcY: -0.32, arcZ: -0.5 },
  { aId: 'tensorlayer', bId: 'BUPT-GAMMA', kind: 'framework-dependency', arcY: -0.48, arcZ: -0.45 },
];

/**
 * Full Inter-Organization OKLab Gradient Particle Flow Network (Single Draw Call).
 * Each connection path streams particles bidirectionally between Org A and Org B:
 * - Color transitions smoothly in perceptually uniform OKLab space from Brand A -> Brand B.
 * - Particles contract and merge smoothly as they enter each organization's aura.
 * - Calm at rest, energized on hover/focus.
 */
export function createParticleFlowSystem(
  orgs: ConstellationOrg[],
  quality: ParticleQuality
): ParticleFlowSystemHandle {
  const orgMap = new Map<string, ConstellationOrg>();
  orgs.forEach((o) => orgMap.set(o.id, o));

  const rand = createSeededRandom(20260501);
  const perPair = quality === 'high' ? 260 : quality === 'medium' ? 180 : 115;
  const maxStreams = FLOW_EDGES.length;

  const p0Arr: number[] = [];
  const p1Arr: number[] = [];
  const p2Arr: number[] = [];
  const colAArr: number[] = [];
  const colMidArr: number[] = [];
  const colBArr: number[] = [];
  const phaseArr: number[] = [];
  const speedArr: number[] = [];
  const sizeArr: number[] = [];
  const spreadArr: number[] = [];
  const streamIdxArr: number[] = [];

  const streamMeta: Array<{ aId: string; bId: string; boost: number }> = [];
  const tmpMid = new THREE.Color();

  FLOW_EDGES.forEach((edge, sIdx) => {
    const { aId, bId, kind, arcY, arcZ } = edge;
    const a = orgMap.get(aId);
    const b = orgMap.get(bId);
    if (!a || !b) return;

    const palA = ORG_PARTICLE_PALETTES[aId];
    const palB = ORG_PARTICLE_PALETTES[bId];
    const hexA = palA?.flowHex ?? a.accentHex;
    const hexB = palB?.flowHex ?? b.accentHex;

    const cA = new THREE.Color(hexA);
    const cB = new THREE.Color(hexB);
    // Exact OKLab perceptual midpoint so mid-stream gradient stays luminous & clean
    lerpColorOKLab(hexA, hexB, 0.5, tmpMid);

    const v0 = new THREE.Vector3(...a.position);
    const v2 = new THREE.Vector3(...b.position);
    const v1 = v0.clone().add(v2).multiplyScalar(0.5);
    v1.z += arcZ;
    v1.y += arcY;

    const idx = streamMeta.length;
    streamMeta.push({ aId, bId, boost: 0 });
    const isDep = kind === 'framework-dependency';

    for (let i = 0; i < perPair; i++) {
      p0Arr.push(v0.x, v0.y, v0.z);
      p1Arr.push(v1.x, v1.y, v1.z);
      p2Arr.push(v2.x, v2.y, v2.z);

      colAArr.push(cA.r, cA.g, cA.b);
      colMidArr.push(tmpMid.r, tmpMid.g, tmpMid.b);
      colBArr.push(cB.r, cB.g, cB.b);

      phaseArr.push(rand());
      // Dependency flow (TensorLayerX -> GammaGL) runs tighter, directed & brisker; contribution flows are organic bidirectional exchange
      const dir = isDep ? (i % 5 === 0 ? -1 : 1) : i % 3 === 0 ? -1 : 1;
      const streamRhythm = isDep ? 1.28 : 0.78 + (sIdx % 4) * 0.15;
      const isEnergyCarrier = i % 8 === 0;
      speedArr.push(dir * (0.044 + rand() * 0.056) * streamRhythm * (isEnergyCarrier ? 1.25 : 1.0));
      sizeArr.push(isEnergyCarrier ? 0.046 + rand() * 0.022 : (isDep ? 0.017 : 0.02) + rand() * 0.024);
      const sc = isEnergyCarrier ? 0.085 : isDep ? 0.13 : 0.22;
      spreadArr.push((rand() - 0.5) * sc, (rand() - 0.5) * sc, (rand() - 0.5) * sc * 0.7);
      streamIdxArr.push(idx);
    }
  });

  const count = phaseArr.length;
  const geo = new THREE.BufferGeometry();
  // Position attribute required by Three.js (actual position computed on GPU from quadratic Bezier)
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p0Arr), 3));
  geo.setAttribute('aP1', new THREE.BufferAttribute(new Float32Array(p1Arr), 3));
  geo.setAttribute('aP2', new THREE.BufferAttribute(new Float32Array(p2Arr), 3));
  geo.setAttribute('aColA', new THREE.BufferAttribute(new Float32Array(colAArr), 3));
  geo.setAttribute('aColMid', new THREE.BufferAttribute(new Float32Array(colMidArr), 3));
  geo.setAttribute('aColB', new THREE.BufferAttribute(new Float32Array(colBArr), 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(phaseArr), 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(new Float32Array(speedArr), 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(sizeArr), 1));
  geo.setAttribute('aSpread', new THREE.BufferAttribute(new Float32Array(spreadArr), 3));
  geo.setAttribute('aStreamIdx', new THREE.BufferAttribute(new Float32Array(streamIdxArr), 1));

  const streamBoosts = new Float32Array(maxStreams);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uGlobalFade: { value: 1 },
      uConverge: { value: 0 },
      uFocusTarget: { value: new THREE.Vector3(0, 0.2, 0.75) },
      uStreamBoost: { value: streamBoosts },
      uMouseWorld: { value: new THREE.Vector3(99, 99, 0) },
      uMouseActive: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aP1;
      attribute vec3 aP2;
      attribute vec3 aColA;
      attribute vec3 aColMid;
      attribute vec3 aColB;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;
      attribute vec3 aSpread;
      attribute float aStreamIdx;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uGlobalFade;
      uniform float uConverge;
      uniform vec3 uFocusTarget;
      uniform float uStreamBoost[${maxStreams}];
      uniform vec3 uMouseWorld;
      uniform float uMouseActive;

      varying vec3 vColor;
      varying float vAlpha;
      varying vec2 vFlowDir;
      varying float vFlowStretch;

      void main() {
        int sIdx = int(aStreamIdx + 0.5);
        float boost = uStreamBoost[sIdx];
        float rm = 1.0 - uReducedMotion;

        float spd = aSpeed * (1.0 + boost * 1.15) * rm;
        float u = fract(aPhase + uTime * spd);
        float invU = 1.0 - u;

        // Quadratic Bezier point & analytical tangent along organic 3D stream
        vec3 curvePos = invU * invU * position + 2.0 * invU * u * aP1 + u * u * aP2;
        vec3 rawTan = 2.0 * invU * (aP1 - position) + 2.0 * u * (aP2 - aP1);
        vec3 curveTan = normalize(rawTan + vec3(0.0001)) * (aSpeed >= 0.0 ? 1.0 : -1.0);

        // Restrained local helical spiral around the Bezier tangent, tapering cleanly at both org endpoints
        float midBell = sin(u * 3.14159265);
        vec3 upRef = abs(curveTan.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 orthoA = normalize(cross(curveTan, upRef));
        vec3 orthoB = cross(curveTan, orthoA);
        float spiralAng = u * 12.56637 + aPhase * 18.85 - uTime * (1.45 + boost * 0.7) * rm;
        float spiralRad = (0.042 + 0.048 * midBell) * rm;
        vec3 helixOffset = (orthoA * cos(spiralAng) + orthoB * sin(spiralAng)) * spiralRad;

        vec3 pos = curvePos + aSpread * (0.18 + 0.88 * midBell) + helixOffset;

        // Gentle mouse-proximity bend & local clustering (smoothly returns when mouse leaves)
        vec3 toMouse = uMouseWorld - pos;
        float mDist2 = dot(toMouse, toMouse);
        float mInf = exp(-mDist2 * 0.42) * uMouseActive * rm;
        pos += toMouse * (mInf * 0.24 * midBell);

        // On org focus (or return), burst flow particles outward then rush them directly into the focused org!
        if (uConverge > 0.001 && uReducedMotion < 0.5) {
          float burstArc = sin(clamp(uConverge, 0.0, 1.0) * 3.14159265);
          vec3 burstDir = normalize(aSpread + vec3(sin(aPhase * 31.4), cos(aPhase * 19.7), sin(aPhase * 11.3)) * 0.08);
          float pullT = smoothstep(0.05, 0.88, uConverge);
          pos = mix(pos + burstDir * (burstArc * 1.35), uFocusTarget, pullT);
        }

        // Smooth OKLab-backed 3-stop perceptual color gradient (minimal white washout for crisp ivory contrast)
        vec3 col = u < 0.5
          ? mix(aColA, aColMid, u * 2.0)
          : mix(aColMid, aColB, (u - 0.5) * 2.0);
        float energyWave = 0.5 + 0.5 * sin(u * 12.566 - uTime * 2.2 + aPhase * 18.0);
        vColor = mix(col, col * 1.16, energyWave * (0.24 + boost * 0.22));

        // Seamless fade-in / merge-out at both org endpoints
        float endFade = smoothstep(0.01, 0.12, u) * smoothstep(0.99, 0.88, u);
        float baseOp = mix(0.76, 1.0, clamp(boost + mInf * 0.4, 0.0, 1.0)) * (0.86 + 0.20 * energyWave);
        vAlpha = endFade * baseOp * uGlobalFade;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        // Project Bezier tangent into screen space for directional fluid streak stretching
        vec3 viewTan = mat3(modelViewMatrix) * curveTan;
        float tanLen = length(viewTan.xy);
        vFlowDir = tanLen > 0.001 ? normalize(vec2(viewTan.x, -viewTan.y)) : vec2(1.0, 0.0);
        vFlowStretch = mix(1.0, 1.48 + boost * 0.42 + mInf * 0.28, midBell * rm);

        float dist = max(0.8, -mvPosition.z);
        float sizeComp = mix(1.0, sqrt(vFlowStretch), 0.78);
        float pxSize = (aSize * sizeComp * (1.0 + boost * 0.28 + mInf * 0.16) * (0.72 + 0.38 * midBell) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.8, 26.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      varying vec2 vFlowDir;
      varying float vFlowStretch;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        vec2 dir = vFlowDir;
        vec2 perp = vec2(-dir.y, dir.x);
        float stretchNorm = clamp((vFlowStretch - 1.0) / 1.2, 0.0, 1.0);
        vec2 ellipUv = vec2(dot(uv, dir) / vFlowStretch, dot(uv, perp) * mix(1.0, 1.32, stretchNorm));
        float r2 = dot(ellipUv, ellipUv);
        if (r2 > 1.0) discard;

        float core = exp(-r2 * 4.2);
        float soft = smoothstep(1.0, 0.08, r2);
        // Preserve saturated OKLab brand gradient with only subtle specular highlight (zero milky washout)
        vec3 col = mix(vColor, vec3(0.98, 0.97, 0.95), core * 0.16);

        gl_FragColor = vec4(col, soft * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'InterOrgParticleFlowNetwork';
  points.frustumCulled = false;
  points.renderOrder = 1;

  const group = new THREE.Group();
  group.name = 'ParticleFlowSystemGroup';
  group.add(points);

  const update: ParticleFlowSystemHandle['update'] = (ctx) => {
    const halfFovRad = THREE.MathUtils.degToRad(ctx.cameraFovDeg * 0.5);
    const scaleFactor = (ctx.viewportHeight * ctx.pixelRatio) / (2 * Math.tan(halfFovRad));

    for (let i = 0; i < streamMeta.length; i++) {
      const m = streamMeta[i];
      const isHovered = ctx.hoveredOrgId === m.aId || ctx.hoveredOrgId === m.bId;
      const isSelected = ctx.selectedOrgId === m.aId || ctx.selectedOrgId === m.bId;
      const target = isSelected ? 1.0 : isHovered ? 0.78 : 0.0;
      m.boost += (target - m.boost) * 0.1;
      streamBoosts[i] = m.boost;
    }

    mat.uniforms.uTime.value = ctx.elapsed;
    mat.uniforms.uScaleFactor.value = scaleFactor;
    mat.uniforms.uReducedMotion.value = ctx.reducedMotion ? 1.0 : 0.0;
    if (ctx.mouseWorld) {
      (mat.uniforms.uMouseWorld.value as THREE.Vector3).copy(ctx.mouseWorld);
    }
    mat.uniforms.uMouseActive.value = ctx.mouseActive ?? 0;
    mat.uniforms.uConverge.value = ctx.theaterProgress;
    // Dissolve completely to 0 once converged into the focused org so the backdrop stays 100% spotless!
    const visScale = ctx.visibilityScale ?? 1.0;
    mat.uniforms.uGlobalFade.value = Math.max(0.0, 1.0 - ctx.theaterProgress * 1.45) * visScale;
  };

  return {
    group,
    particleCount: count,
    update,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
