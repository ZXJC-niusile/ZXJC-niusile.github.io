import * as THREE from 'three';

/**
 * Upgraded Living Particle Universe Shaders (Layers A, B, C)
 * Supports:
 * - Multi-scale 3D analytical micro-bead shading with crisp depth occlusion
 * - GPU mouse viscous attraction / tangential swirl ("Core Stable, Edges Alive")
 * - GPU click activation burst & graceful reassembly (uBurst + per-particle aBurst)
 * - Unified ACES tone-mapping & sRGB color-space fidelity
 */

export function createBodyBeadMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uMorph: { value: 0 },
      uBurst: { value: 0 },
      uMouseLocal: { value: new THREE.Vector3(99, 99, 0) },
      uMouseActive: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.5, 0.72, 0.62).normalize() },
      uRimBoost: { value: 0 },
      uFocusLift: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute vec3 aBurst;
      attribute float aSize;
      attribute float aSeed;
      attribute float aMotionAmp;
      attribute float aRegion;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;
      uniform float uBurst;
      uniform vec3 uMouseLocal;
      uniform float uMouseActive;

      varying vec3 vColor;
      varying vec3 vMacroNormal;
      varying float vSeed;
      varying float vRegion;

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);

        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        float p2 = fract(aSeed * 13.37) * 6.2831853;
        float p3 = fract(aSeed * 29.71) * 6.2831853;

        // 1. Organic asynchronous zero-gravity micro-drift
        vec3 drift = vec3(
          sin(uTime * 0.78 + p1) * 0.6 + cos(uTime * 0.43 + p2) * 0.4,
          cos(uTime * 0.68 + p2) * 0.65 + sin(uTime * 0.39 + p3) * 0.35,
          sin(uTime * 0.58 + p3) * 0.55
        ) * (aMotionAmp * rm);

        // 2. Subtle viscous mouse attraction (Core stays stable; edges/spouts respond more gracefully)
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float influence = exp(-distM * distM * 2.4) * uMouseActive * rm;
        // Features (eye/smile: aRegion >= 2.0) stay ultra-crisp; spouts (aRegion == 1.0) are livelier
        float mobility = aRegion > 1.5 ? 0.18 : (aRegion > 0.5 ? 1.45 : 0.65);
        vec3 attract = (distM > 0.001 ? normalize(toMouse) : vec3(0.0)) * (influence * 0.062 * mobility);

        // 3. Click activation burst & smooth reassembly (aBurst encodes outward + swirl impulse)
        vec3 burstOffset = aBurst * (uBurst * rm);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + attract + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float dist = max(0.55, -mvPosition.z);
        float pxSize = (aSize * (1.0 + uBurst * 0.12) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 2.0, 44.0);

        vColor = aColor;
        vMacroNormal = normalize(normalMatrix * aNormal);
        vSeed = aSeed;
        vRegion = aRegion;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLightDir;
      uniform float uRimBoost;
      uniform float uFocusLift;

      varying vec3 vColor;
      varying vec3 vMacroNormal;
      varying float vSeed;
      varying float vRegion;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 0.96) discard;

        float nz = sqrt(max(0.0, 1.0 - r2));
        vec3 nBead = normalize(vec3(uv.x, -uv.y, nz));
        vec3 nMacro = normalize(vMacroNormal);

        // Region >= 2.5 marks crisp artwork/enamel beads (e.g. ZXJC avatar, StepFun white tiles, Datawhale eye/smile)
        bool isFeature = vRegion > 1.5;
        vec3 nCombined = normalize(mix(nBead, nMacro, isFeature ? 0.18 : 0.36));

        float ndl = dot(nCombined, uLightDir);
        float diff = clamp(ndl * 0.52 + 0.56, 0.30, 1.0);
        float microDiff = clamp(dot(nBead, uLightDir) * 0.48 + 0.58, 0.38, 1.0);

        float fresnel = pow(1.0 - nz, 2.2);
        float rimTerm = fresnel * (isFeature ? 0.14 : (0.28 + uRimBoost * 0.18));

        vec3 halfVec = normalize(uLightDir + vec3(0.0, 0.0, 1.0));
        float specPow = mix(32.0, 54.0, fract(vSeed * 7.13));
        float spec = pow(max(dot(nBead, halfVec), 0.0), specPow);
        float glintMask = smoothstep(0.74, 0.95, fract(vSeed * 19.31));
        float specStrength = (isFeature ? 0.14 : 0.30) + glintMask * 0.24;

        float beadEdge = smoothstep(0.96, 0.72, r2);
        float shade = mix(0.80, 1.06, diff * 0.62 + microDiff * 0.38);

        // Luminous shadows: never muddy gray or dead black
        vec3 deepTint = isFeature ? vColor * 0.88 : vColor * vec3(0.76, 0.84, 1.04);
        vec3 litBase = mix(deepTint, vColor * (isFeature ? 1.05 : 1.14), clamp(diff, 0.0, 1.0));
        vec3 rimColor = isFeature ? vec3(1.0) : mix(vColor, vec3(0.74, 0.92, 1.0), 0.52);

        vec3 col = litBase * shade + rimColor * rimTerm + vec3(1.0, 0.99, 0.98) * spec * specStrength;
        col *= (1.0 + uFocusLift * 0.12);
        col *= mix(0.90, 1.0, beadEdge);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: false,
    depthWrite: true,
    depthTest: true,
  });
}

export function createSurfaceSparkleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uMorph: { value: 0 },
      uBurst: { value: 0 },
      uMouseLocal: { value: new THREE.Vector3(99, 99, 0) },
      uMouseActive: { value: 0 },
      uFocusLift: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute vec3 aBurst;
      attribute float aSize;
      attribute float aSeed;
      attribute float aMotionAmp;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;
      uniform float uBurst;
      uniform vec3 uMouseLocal;
      uniform float uMouseActive;

      varying vec3 vColor;
      varying float vPulse;

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        float p2 = fract(aSeed * 17.19) * 6.2831853;

        vec3 drift = vec3(
          sin(uTime * 1.15 + p1),
          cos(uTime * 0.95 + p2),
          sin(uTime * 1.05 + p1 + p2)
        ) * (aMotionAmp * rm) + aNormal * (sin(uTime * 1.2 + p2) * aMotionAmp * 0.65 * rm);

        // Livelier mouse attraction & subtle tangential follow on Layer B sparkles
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float inf = exp(-distM * distM * 1.65) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 tangent = normalize(vec3(-dirM.y, dirM.x, 0.15));
        vec3 mousePull = dirM * (inf * 0.16) + tangent * (inf * 0.07 * sin(uTime * 2.2 + p1));

        vec3 burstOffset = aBurst * (uBurst * 1.35 * rm);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + mousePull + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float freq = 1.35 + fract(aSeed * 9.7) * 1.75;
        float breath = 0.5 + 0.5 * sin(uTime * freq + p1);
        vPulse = mix(0.64, 1.0, rm * breath + uReducedMotion * 0.82) + inf * 0.35 + uBurst * 0.3;

        float dist = max(0.55, -mvPosition.z);
        float pxSize = (aSize * mix(0.88, 1.22, clamp(vPulse, 0.0, 1.3)) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.5, 22.0);
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFocusLift;
      varying vec3 vColor;
      varying float vPulse;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 1.0) discard;

        float core = exp(-r2 * 4.2);
        float soft = smoothstep(1.0, 0.12, r2);
        vec3 col = mix(vColor * 1.2, vec3(0.97, 0.99, 1.0), core * 0.72);
        col *= (1.0 + uFocusLift * 0.18);

        float alpha = soft * (0.52 + 0.38 * core) * clamp(vPulse, 0.0, 1.25);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
}

export function createStardustMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uMorph: { value: 0 },
      uBurst: { value: 0 },
      uMouseLocal: { value: new THREE.Vector3(99, 99, 0) },
      uMouseActive: { value: 0 },
      uFocusLift: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute vec3 aBurst;
      attribute float aSize;
      attribute float aSeed;
      attribute float aMotionAmp;
      attribute float aFade;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;
      uniform float uBurst;
      uniform vec3 uMouseLocal;
      uniform float uMouseActive;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        float p2 = fract(aSeed * 23.41) * 6.2831853;
        float p3 = fract(aSeed * 41.13) * 6.2831853;

        vec3 drift = vec3(
          sin(uTime * 0.38 + p1) * 0.75 + cos(uTime * 0.22 + p2) * 0.35,
          cos(uTime * 0.33 + p2) * 0.70 + sin(uTime * 0.20 + p3) * 0.30,
          sin(uTime * 0.29 + p3) * 0.65
        ) * (aMotionAmp * rm);

        // Most responsive layer: local orbital swirl + viscous attraction around pointer!
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float inf = exp(-distM * distM * 1.05) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 swirl = normalize(vec3(-dirM.y, dirM.x, sin(p1) * 0.4));
        vec3 mouseForce = dirM * (inf * 0.32) + swirl * (inf * 0.22);

        // Graceful outer expansion during click activation burst
        vec3 burstOffset = aBurst * (uBurst * 1.95 * rm);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + mouseForce + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float shimmer = 0.74 + 0.26 * sin(uTime * (0.75 + fract(aSeed * 5.3)) + p1);
        float dist = max(0.55, -mvPosition.z);
        float pxSize = (aSize * (1.0 + inf * 0.35) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.5, 24.0);

        vColor = aColor;
        vAlpha = clamp(aFade * mix(shimmer, 0.85, uReducedMotion) + inf * 0.28 + uBurst * 0.2, 0.0, 0.95);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFocusLift;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 1.0) discard;

        float core = exp(-r2 * 3.6);
        float edge = smoothstep(1.0, 0.08, r2);
        vec3 col = mix(vColor * 1.12, vec3(0.95, 0.98, 1.0), core * 0.48);
        col *= (1.0 + uFocusLift * 0.16);

        gl_FragColor = vec4(col, edge * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
}
