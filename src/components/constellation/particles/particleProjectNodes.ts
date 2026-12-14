import * as THREE from 'three';
import type { ConstellationProject } from '../constellationData';
import { createSeededRandom, sampleMeshSurfaceUniform } from './surfaceSampler';

export interface ParticleProjectNodeHandle {
  group: THREE.Group;
  update: (ctx: {
    elapsed: number;
    pixelRatio: number;
    viewportHeight: number;
    cameraFovDeg: number;
    reducedMotion: boolean;
    assembleProgress: number; // 0 = dispersed at org origin, 1 = assembled project sculpture
    burstProgress: number; // 0..1 instant burst when clicking project -> PR cards coalesce
    isHovered: boolean;
    isSelected: boolean;
  }) => void;
  dispose: () => void;
}

/**
 * Builds a secondary particle-assembled 3D project sculpture:
 * - Launches from the parent org's particle cloud and coalesces into a crystalline 3D particle organism.
 * - Lead / Maintainer projects shine with higher particle density and warm-gold energy halo.
 * - Other projects scale particle density & color by real PR count gradient.
 */
export function createParticleProjectNode(
  project: ConstellationProject,
  index: number
): ParticleProjectNodeHandle {
  const rand = createSeededRandom(20260600 + index * 37);
  const isLead = project.role === 'lead' || project.role === 'maintainer';

  const coreGeo = isLead
    ? new THREE.IcosahedronGeometry(0.38, 1)
    : new THREE.OctahedronGeometry(0.34, 1);
  const ringGeo = new THREE.TorusGeometry(0.56, 0.032, 10, 48);
  const tmpCoreMesh = new THREE.Mesh(coreGeo);
  const tmpRingMesh = new THREE.Mesh(ringGeo);
  tmpRingMesh.rotation.set(0.65, 0.35, 0);
  tmpRingMesh.updateMatrix();

  const densityFactor = isLead ? 1.0 : Math.min(1.0, 0.58 + project.prs.length * 0.04);
  const coreSamples = sampleMeshSurfaceUniform(
    tmpCoreMesh,
    Math.round(520 * densityFactor),
    isLead ? 0.048 : 0.056,
    rand
  );
  const ringSamples = sampleMeshSurfaceUniform(
    tmpRingMesh,
    Math.round(240 * densityFactor),
    0.042,
    rand
  );
  coreGeo.dispose();
  ringGeo.dispose();

  const cBase = new THREE.Color(project.colorHex);
  const cGlow = isLead
    ? new THREE.Color('#FFE49C')
    : cBase.clone().lerp(new THREE.Color('#E0F4FF'), 0.45);
  const tmpC = new THREE.Color();

  const total = coreSamples.length + ringSamples.length;
  const targets = new Float32Array(total * 3);
  const starts = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const sizes = new Float32Array(total);
  const seeds = new Float32Array(total);

  let idx = 0;
  const pushSample = (p: THREE.Vector3, isRing: boolean) => {
    const i3 = idx * 3;
    targets[i3] = p.x;
    targets[i3 + 1] = p.y;
    targets[i3 + 2] = p.z;

    // Dispersed launch cloud around local origin before coalescing
    starts[i3] = (rand() - 0.5) * 1.45;
    starts[i3 + 1] = (rand() - 0.5) * 1.45;
    starts[i3 + 2] = (rand() - 0.5) * 1.1;

    if (isRing) {
      tmpC.copy(cGlow);
    } else {
      tmpC.copy(cBase).lerp(cGlow, Math.max(0, p.y + 0.35) * 0.55);
    }
    colors[i3] = tmpC.r;
    colors[i3 + 1] = tmpC.g;
    colors[i3 + 2] = tmpC.b;

    sizes[idx] = isRing ? 0.022 + rand() * 0.012 : (isLead ? 0.032 : 0.028) * (0.85 + rand() * 0.35);
    seeds[idx] = rand();
    idx++;
  };

  coreSamples.forEach((s) => pushSample(s.position, false));
  ringSamples.forEach((s) => pushSample(s.position, true));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(targets, 3));
  geo.setAttribute('aStart', new THREE.BufferAttribute(starts, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.computeBoundingSphere();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uAssemble: { value: 0 },
      uBurst: { value: 0 },
      uHighlight: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aStart;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uAssemble;
      uniform float uBurst;
      uniform float uHighlight;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        // Staggered organic coalescence per particle from burst cloud -> project orb
        float delay = aSeed * 0.24;
        float t = clamp((uAssemble - delay) / max(0.1, 1.0 - delay), 0.0, 1.0);
        float ease = 1.0 - pow(1.0 - t, 3.0);

        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        vec3 swirl = vec3(
          sin(uTime * 1.4 + p1),
          cos(uTime * 1.2 + p1 * 1.3),
          sin(uTime * 1.1 + p1 * 0.7)
        ) * ((1.0 - ease) * 0.42 + 0.014) * rm;

        // Instant burst toward PR card zone (+X right) when project is clicked
        vec3 radial = normalize(position + vec3(0.001));
        vec3 projBurst = (radial * (1.2 + fract(aSeed * 7.3) * 0.9) + vec3(1.6, (aSeed - 0.5) * 1.1, 0.3)) * (uBurst * rm);

        vec3 pos = mix(aStart, position, ease) + swirl + projBurst;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float dist = max(0.6, -mvPosition.z);
        float pxSize = (aSize * (1.0 + uHighlight * 0.2 + uBurst * 0.28) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 2.0, 34.0);

        vColor = aColor;
        vAlpha = smoothstep(0.0, 0.22, t);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uHighlight;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 0.96) discard;

        float nz = sqrt(max(0.0, 1.0 - r2));
        float spec = pow(max(nz, 0.0), 10.0) * 0.42;
        vec3 col = vColor * (0.88 + 0.26 * nz + uHighlight * 0.18) + vec3(1.0) * spec;

        gl_FragColor = vec4(col, vAlpha);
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

  // Clean invisible hit volume for reliable raycasting
  const hitGeo = new THREE.SphereGeometry(0.58, 12, 12);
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
