import * as THREE from 'three';
import type { ConstellationProject } from '../constellationData';
import { lerpColorOKLab } from './orgColorProfiles';
import { createSeededRandom, sampleMeshSurfaceUniform } from './surfaceSampler';

export interface ParticleProjectNodeHandle {
  group: THREE.Group;
  update: (ctx: {
    elapsed: number;
    pixelRatio: number;
    viewportHeight: number;
    cameraFovDeg: number;
    reducedMotion: boolean;
    assembleProgress: number; // 0 = dispersed in burst cloud, 1 = coalesced project sculpture
    burstProgress: number; // 0..1 instant burst when clicking project -> PR cards coalesce
    isHovered: boolean;
    isSelected: boolean;
  }) => void;
  dispose: () => void;
}

export interface ProjectParticleStreamHandle {
  points: THREE.Points;
  update: (ctx: {
    elapsed: number;
    pixelRatio: number;
    viewportHeight: number;
    cameraFovDeg: number;
    reducedMotion: boolean;
    reveal: number; // 0..1 smooth stream ignition synchronized with burst
    dimFactor: number; // 1 = full focus, 0.15 = dimmed when a PR is open
  }) => void;
  dispose: () => void;
}

/**
 * Builds an inner 3D particle project sculpture that shares the EXACT visual language
 * of the outer organization sculptures:
 * - Spherical micro-bead PBR shading (micro normal + macro normal + Fresnel rim + gem specular)
 * - 3-tier particle sizing (hero gem beads, medium structural beads, fine stardust aura)
 * - Distinct silhouette per role/tier (Lead star-core + twin rings, High-PR bipyramid + ribbon, Standard crystal)
 * - Pre-built at init time so clicking an organization has ZERO frame hitch or shader compile stall.
 */
export function createParticleProjectNode(
  project: ConstellationProject,
  index: number,
  orgAccentHex: string
): ParticleProjectNodeHandle {
  const rand = createSeededRandom(20260600 + index * 53);
  const isLead = project.role === 'lead' || project.role === 'maintainer';
  const isHighPr = !isLead && project.prs.length >= 5;

  const coreGeo = isLead
    ? new THREE.IcosahedronGeometry(0.36, 1)
    : isHighPr
      ? new THREE.OctahedronGeometry(0.35, 1)
      : new THREE.DodecahedronGeometry(0.32, 0);

  const ringGeoA = new THREE.TorusGeometry(isLead ? 0.56 : 0.50, isLead ? 0.036 : 0.026, 10, 44);
  const tmpCore = new THREE.Mesh(coreGeo);
  const tmpRingA = new THREE.Mesh(ringGeoA);
  tmpRingA.rotation.set(0.62, 0.34, 0.15);
  tmpRingA.updateMatrix();

  const densityFactor = isLead ? 1.0 : isHighPr ? 0.86 : 0.74;
  const coreSamples = sampleMeshSurfaceUniform(
    tmpCore,
    Math.round(440 * densityFactor),
    isLead ? 0.044 : 0.050,
    rand
  );
  const ringSamplesA = sampleMeshSurfaceUniform(
    tmpRingA,
    Math.round((isLead ? 220 : 150) * densityFactor),
    0.042,
    rand
  );

  let ringSamplesB: ReturnType<typeof sampleMeshSurfaceUniform> = [];
  if (isLead) {
    const ringGeoB = new THREE.TorusGeometry(0.47, 0.024, 8, 36);
    const tmpRingB = new THREE.Mesh(ringGeoB);
    tmpRingB.rotation.set(-0.78, -0.45, 0.4);
    tmpRingB.updateMatrix();
    ringSamplesB = sampleMeshSurfaceUniform(tmpRingB, 140, 0.046, rand);
    ringGeoB.dispose();
  }

  coreGeo.dispose();
  ringGeoA.dispose();

  const cBase = new THREE.Color(project.colorHex);
  const cGem = isLead
    ? new THREE.Color('#FFF0B8')
    : cBase.clone().lerp(new THREE.Color('#E8F7FF'), 0.55);
  const cBaseHex = `#${cBase.getHexString()}`;
  const cGemHex = `#${cGem.getHexString()}`;
  const tmpC = new THREE.Color();

  // Add subtle outer stardust particles so inner icons have the exact same "living organism" halo as outer orgs
  const stardustCount = isLead ? 68 : 42;
  const total = coreSamples.length + ringSamplesA.length + ringSamplesB.length + stardustCount;

  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const starts = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const sizes = new Float32Array(total);
  const gems = new Float32Array(total);
  const seeds = new Float32Array(total);
  const kinds = new Float32Array(total); // 0 = core bead, 1 = ring bead, 2 = outer stardust

  let idx = 0;
  const pushBead = (p: THREE.Vector3, n: THREE.Vector3, kind: number) => {
    const i3 = idx * 3;
    positions[i3] = p.x;
    positions[i3 + 1] = p.y;
    positions[i3 + 2] = p.z;

    normals[i3] = n.x;
    normals[i3 + 1] = n.y;
    normals[i3 + 2] = n.z;

    // Start inside a lively dispersed burst cloud near parent org origin
    const spread = kind === 2 ? 1.85 : 1.15;
    starts[i3] = (rand() - 0.5) * spread;
    starts[i3 + 1] = (rand() - 0.5) * spread;
    starts[i3 + 2] = (rand() - 0.5) * spread * 0.8;

    const rTier = rand();
    let sizeMul = 1.0;
    let gemVal = 0.0;
    if (kind === 2) {
      sizeMul = 0.52 + rand() * 0.25;
      gemVal = 0.5;
    } else if (rTier < 0.13) {
      // Hero gem bead
      sizeMul = 1.48 + rand() * 0.34;
      gemVal = 0.85;
    } else if (rTier < 0.72) {
      // Medium structural bead
      sizeMul = 0.90 + rand() * 0.24;
      gemVal = kind === 1 ? 0.35 : 0.08;
    } else {
      // Fine micro-dust bead
      sizeMul = 0.54 + rand() * 0.20;
      gemVal = 0.2;
    }

    if (kind === 1) {
      // Ring blends smoothly from project color -> gem highlight via OKLab
      lerpColorOKLab(cBaseHex, cGemHex, 0.35 + rand() * 0.45, tmpC);
    } else if (kind === 2) {
      lerpColorOKLab(orgAccentHex, cGemHex, 0.55 + rand() * 0.35, tmpC);
    } else {
      const yBias = THREE.MathUtils.clamp((p.y + 0.36) / 0.72, 0, 1);
      lerpColorOKLab(cBaseHex, cGemHex, yBias * 0.52 + (gemVal > 0.6 ? 0.24 : 0), tmpC);
    }

    colors[i3] = tmpC.r;
    colors[i3 + 1] = tmpC.g;
    colors[i3 + 2] = tmpC.b;

    const basePx = isLead ? 0.029 : 0.0265;
    sizes[idx] = basePx * sizeMul;
    gems[idx] = gemVal;
    seeds[idx] = rand();
    kinds[idx] = kind;
    idx++;
  };

  coreSamples.forEach((s) => pushBead(s.position, s.normal, 0));
  ringSamplesA.forEach((s) => pushBead(s.position, s.normal, 1));
  ringSamplesB.forEach((s) => pushBead(s.position, s.normal, 1));

  // Outer free-floating stardust halo
  const tmpP = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  for (let i = 0; i < stardustCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const rad = 0.54 + rand() * 0.34;
    tmpN.set(Math.sin(phi) * Math.cos(theta), Math.sin(phi) * Math.sin(theta), Math.cos(phi));
    tmpP.copy(tmpN).multiplyScalar(rad);
    pushBead(tmpP, tmpN, 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aStart', new THREE.BufferAttribute(starts, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aGem', new THREE.BufferAttribute(gems, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
  geo.computeBoundingSphere();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uAssemble: { value: 0 },
      uBurst: { value: 0 },
      uHighlight: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.48, 0.74, 0.62).normalize() },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aNormal;
      attribute vec3 aStart;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aGem;
      attribute float aSeed;
      attribute float aKind;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uAssemble;
      uniform float uBurst;
      uniform float uHighlight;

      varying vec3 vColor;
      varying vec3 vMacroNormal;
      varying float vGem;
      varying float vSeed;
      varying float vKind;
      varying float vAlpha;

      void main() {
        // Staggered organic coalescence: core crystallizes first, ring follows, stardust settles softly
        float kindDelay = aKind * 0.08;
        float delay = aSeed * 0.16 + kindDelay;
        float t = clamp((uAssemble - delay) / max(0.15, 1.0 - delay), 0.0, 1.0);
        // Smooth ease-out with gentle magnetic overshoot settle
        float ease = 1.0 - pow(1.0 - t, 3.0);

        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        float driftAmp = aKind > 1.5 ? 0.048 : (aKind > 0.5 ? 0.018 : 0.011);
        vec3 swirl = vec3(
          sin(uTime * 1.35 + p1),
          cos(uTime * 1.15 + p1 * 1.3),
          sin(uTime * 1.05 + p1 * 0.7)
        ) * ((1.0 - ease) * 0.36 + driftAmp) * rm;

        // Instant smooth burst toward PR card zone (+X right) when project is clicked
        vec3 radial = normalize(position + vec3(0.001));
        vec3 projBurst = (radial * (1.15 + fract(aSeed * 7.3) * 0.85) + vec3(1.55, (aSeed - 0.5) * 1.05, 0.25)) * (uBurst * rm);

        vec3 pos = mix(aStart, position, ease) + swirl + projBurst;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float dist = max(0.6, -mvPosition.z);
        float pxSize = (aSize * (1.0 + uHighlight * 0.18 + uBurst * 0.24) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 2.0, 38.0);

        vColor = aColor;
        vMacroNormal = normalize(normalMatrix * aNormal);
        vGem = aGem;
        vSeed = aSeed;
        vKind = aKind;
        float baseAlpha = aKind > 1.5 ? 0.72 : 1.0;
        vAlpha = smoothstep(0.0, 0.28, t) * baseAlpha;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uLightDir;
      uniform float uHighlight;

      varying vec3 vColor;
      varying vec3 vMacroNormal;
      varying float vGem;
      varying float vSeed;
      varying float vKind;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 0.96) discard;

        if (vKind > 1.5) {
          // Soft airy stardust halo particle
          float halo = exp(-r2 * 3.4);
          float pulse = 0.78 + 0.22 * sin(uTime * 2.1 + vSeed * 6.2831);
          gl_FragColor = vec4(vColor * (1.12 + uHighlight * 0.25), halo * vAlpha * pulse);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }

        // Identical spherical micro-bead PBR shading as outer organization sculptures
        float nz = sqrt(max(0.0, 1.0 - r2));
        vec3 nBead = normalize(vec3(uv.x, -uv.y, nz));
        vec3 nMacro = normalize(vMacroNormal);
        vec3 nCombined = normalize(mix(nBead, nMacro, 0.32));

        float ndl = dot(nCombined, uLightDir);
        float diff = clamp(ndl * 0.50 + 0.58, 0.36, 1.0);
        float microDiff = clamp(dot(nBead, uLightDir) * 0.46 + 0.60, 0.42, 1.0);

        float fresnel = pow(1.0 - nz, 2.1);
        float rimTerm = fresnel * (0.30 + uHighlight * 0.24);

        vec3 halfVec = normalize(uLightDir + vec3(0.0, 0.0, 1.0));
        float specPow = mix(28.0, 46.0, fract(vSeed * 7.13));
        float spec = pow(max(dot(nBead, halfVec), 0.0), specPow);
        float gemPulse = 0.74 + 0.26 * sin(uTime * 2.2 + vSeed * 6.2831);
        float specStrength = 0.30 + vGem * 0.44 * gemPulse;

        float shade = mix(0.86, 1.12, diff * 0.62 + microDiff * 0.38);
        vec3 col = vColor * (shade + uHighlight * 0.16)
                 + mix(vColor, vec3(1.0), 0.58) * rimTerm
                 + vec3(1.0) * (spec * specStrength);

        float edgeAlpha = smoothstep(0.96, 0.70, r2);
        gl_FragColor = vec4(col, vAlpha * edgeAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  const hitGeo = new THREE.SphereGeometry(0.60, 12, 12);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hit = new THREE.Mesh(hitGeo, hitMat);
  hit.userData = { nodeKind: 'project', nodeId: project.id };

  const group = new THREE.Group();
  group.userData = { nodeKind: 'project', nodeId: project.id };
  group.add(points, hit);

  return {
    group,
    update: (ctx) => {
      const halfFovRad = THREE.MathUtils.degToRad(ctx.cameraFovDeg * 0.5);
      const scaleFactor = (ctx.viewportHeight * ctx.pixelRatio) / (2 * Math.tan(halfFovRad));
      mat.uniforms.uTime.value = ctx.elapsed;
      mat.uniforms.uScaleFactor.value = scaleFactor;
      mat.uniforms.uReducedMotion.value = ctx.reducedMotion ? 1.0 : 0.0;
      mat.uniforms.uAssemble.value = ctx.assembleProgress;
      mat.uniforms.uBurst.value = ctx.burstProgress;
      mat.uniforms.uHighlight.value = ctx.isSelected ? 1.0 : ctx.isHovered ? 0.65 : 0.0;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
      hitGeo.dispose();
      hitMat.dispose();
    },
  };
}

/**
 * Replaces rigid solid TubeGeometry beams with genuine OKLab dual-end gradient
 * flowing particle streams from the focused org center -> each project node.
 */
export function createProjectParticleStream(
  orgColorHex: string,
  projectColorHex: string,
  startPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  index: number
): ProjectParticleStreamHandle {
  const rand = createSeededRandom(20260711 + index * 97);
  const count = 92;

  const mid = startPos.clone().lerp(targetPos, 0.5);
  mid.z += 0.45;
  mid.y += index % 2 === 0 ? 0.32 : -0.32;

  const cA = new THREE.Color(orgColorHex);
  const cB = new THREE.Color(projectColorHex);

  const pA = new Float32Array(count * 3);
  const pMid = new Float32Array(count * 3);
  const pB = new Float32Array(count * 3);
  const colA = new Float32Array(count * 3);
  const colB = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  const sizes = new Float32Array(count);
  const offsets = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    pA[i3] = startPos.x;
    pA[i3 + 1] = startPos.y;
    pA[i3 + 2] = startPos.z;

    pMid[i3] = mid.x;
    pMid[i3 + 1] = mid.y;
    pMid[i3 + 2] = mid.z;

    pB[i3] = targetPos.x;
    pB[i3 + 1] = targetPos.y;
    pB[i3 + 2] = targetPos.z;

    colA[i3] = cA.r;
    colA[i3 + 1] = cA.g;
    colA[i3 + 2] = cA.b;

    colB[i3] = cB.r;
    colB[i3 + 1] = cB.g;
    colB[i3 + 2] = cB.b;

    phases[i] = rand();
    speeds[i] = 0.20 + rand() * 0.16;
    sizes[i] = 0.017 + rand() * 0.016;

    const ang = rand() * Math.PI * 2;
    const rad = 0.02 + rand() * 0.075;
    offsets[i3] = Math.cos(ang) * rad;
    offsets[i3 + 1] = Math.sin(ang) * rad;
    offsets[i3 + 2] = (rand() - 0.5) * 0.07;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pA, 3));
  geo.setAttribute('aMid', new THREE.BufferAttribute(pMid, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(pB, 3));
  geo.setAttribute('aColorA', new THREE.BufferAttribute(colA, 3));
  geo.setAttribute('aColorB', new THREE.BufferAttribute(colB, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aOffset', new THREE.BufferAttribute(offsets, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uReveal: { value: 0 },
      uDimFactor: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMid;
      attribute vec3 aEnd;
      attribute vec3 aColorA;
      attribute vec3 aColorB;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;
      attribute vec3 aOffset;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uReveal;
      uniform float uDimFactor;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float rm = 1.0 - uReducedMotion;
        float t = fract(aPhase + uTime * aSpeed * rm);

        // Quadratic Bezier curve from org center -> project node
        float omt = 1.0 - t;
        vec3 base = omt * omt * position + 2.0 * omt * t * aMid + t * t * aEnd;

        // Gentle organic ribbon wave
        float arch = sin(t * 3.14159265);
        vec3 wave = aOffset * (0.45 + 0.85 * arch);
        wave.y += sin(uTime * 1.9 + aPhase * 12.0 + t * 5.0) * 0.025 * arch * rm;

        vec4 mvPos = modelViewMatrix * vec4(base + wave, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float dist = max(0.7, -mvPos.z);
        gl_PointSize = clamp((aSize * (0.78 + 0.42 * arch) * uScaleFactor) / dist, 2.0, 20.0);

        vColor = mix(aColorA, aColorB, smoothstep(0.08, 0.92, t));
        // Fade gracefully into parent org at t=0 and project node at t=1, gated by uReveal wave
        float streamGate = smoothstep(0.0, 0.14, t) * smoothstep(1.0, 0.86, t);
        float revealWave = smoothstep(t - 0.18, t + 0.05, uReveal);
        vAlpha = streamGate * revealWave * uDimFactor * 0.78;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 0.96) discard;
        float core = exp(-r2 * 2.8);
        vec3 col = mix(vColor, vec3(1.0), core * 0.25);
        gl_FragColor = vec4(col, vAlpha * core);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 2;

  return {
    points,
    update: (ctx) => {
      const halfFovRad = THREE.MathUtils.degToRad(ctx.cameraFovDeg * 0.5);
      const scaleFactor = (ctx.viewportHeight * ctx.pixelRatio) / (2 * Math.tan(halfFovRad));
      mat.uniforms.uTime.value = ctx.elapsed;
      mat.uniforms.uScaleFactor.value = scaleFactor;
      mat.uniforms.uReducedMotion.value = ctx.reducedMotion ? 1.0 : 0.0;
      mat.uniforms.uReveal.value = ctx.reveal;
      mat.uniforms.uDimFactor.value = ctx.dimFactor;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
