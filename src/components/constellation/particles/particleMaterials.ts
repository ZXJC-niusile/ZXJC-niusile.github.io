import * as THREE from 'three';

/**
 * Layer 01: Sculpted Micro-Bead ShaderMaterial
 * - Single draw call for all 3,000-6,000 discrete body/spout/eye/smile beads.
 * - Opaque depth-writing sphere impostors (zero transparency sorting artifacts when rotating 360deg).
 * - Analytical micro-sphere normal + macro whale surface normal for crisp 3D volume,
 *   luminous blue shadows (never black), translucent glass-resin rim wrap, and restrained jewel glints.
 * - GPU-driven resting micro-drift using per-particle origin, target, seed, and motionAmp
 *   (pre-wired for Phase 02-04 attraction, streams, and morphing).
 */
export function createBodyBeadMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uMorph: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.52, 0.7, 0.62).normalize() },
      uRimBoost: { value: 0 },
      uFocusLift: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      attribute float aMotionAmp;
      attribute float aRegion;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;

      varying vec3 vColor;
      varying vec3 vMacroNormal;
      varying float vSeed;
      varying float vRegion;
      varying float vPointPx;

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);

        // Asynchronous, restrained zero-gravity micro-drift (preserves exact Logo silhouette)
        float motionScale = (1.0 - uReducedMotion) * aMotionAmp;
        float p1 = aSeed * 6.2831853;
        float p2 = fract(aSeed * 13.37) * 6.2831853;
        float p3 = fract(aSeed * 29.71) * 6.2831853;
        vec3 drift = vec3(
          sin(uTime * 0.72 + p1) * 0.6 + cos(uTime * 0.41 + p2) * 0.4,
          cos(uTime * 0.64 + p2) * 0.65 + sin(uTime * 0.37 + p3) * 0.35,
          sin(uTime * 0.55 + p3) * 0.55
        ) * motionScale;

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        // Perspective-accurate diameter in device pixels
        float dist = max(0.6, -mvPosition.z);
        float pxSize = (aSize * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 2.2, 42.0);

        vColor = aColor;
        vMacroNormal = normalize(normalMatrix * aNormal);
        vSeed = aSeed;
        vRegion = aRegion;
        vPointPx = gl_PointSize;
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
      varying float vPointPx;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 0.96) discard;

        // Analytical micro-sphere normal in view space
        float nz = sqrt(max(0.0, 1.0 - r2));
        vec3 nBead = normalize(vec3(uv.x, -uv.y, nz));

        // Combine micro-bead curvature with macro whale surface orientation for true 3D volume
        vec3 nMacro = normalize(vMacroNormal);
        vec3 nCombined = normalize(mix(nBead, nMacro, 0.38));

        // Unified studio key light + soft sky hemisphere fill (keeps shadows luminous blue, never black)
        float ndl = dot(nCombined, uLightDir);
        float diff = clamp(ndl * 0.55 + 0.52, 0.24, 1.0);
        float microDiff = clamp(dot(nBead, uLightDir) * 0.5 + 0.55, 0.32, 1.0);

        // Subtle cool-sky wrap illumination for glass-resin translucency
        float fresnel = pow(1.0 - nz, 2.3);
        float rimTerm = fresnel * (0.28 + uRimBoost * 0.16);

        // Restrained jewel-like specular highlight on each bead
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        vec3 halfVec = normalize(uLightDir + viewDir);
        float specPow = mix(34.0, 52.0, fract(vSeed * 7.13));
        float spec = pow(max(dot(nBead, halfVec), 0.0), specPow);
        // Selective subtle sparkle on ~22% of beads for crisp glass-bead vitality
        float glintMask = smoothstep(0.76, 0.95, fract(vSeed * 19.31));
        float specStrength = (vRegion > 1.5 ? 0.16 : 0.34) + glintMask * 0.22;

        // Ambient occlusion darkening right at the outer silhouette of each micro-bead to accentuate micro-gaps
        float beadEdge = smoothstep(0.96, 0.72, r2);
        float shade = mix(0.76, 1.06, diff * 0.65 + microDiff * 0.35);

        // Keep darks richly chromatic (shift shadow slightly toward deeper cobalt rather than gray/black)
        vec3 deepTint = vColor * vec3(0.72, 0.80, 1.02);
        vec3 litBase = mix(deepTint, vColor * 1.12, clamp(diff, 0.0, 1.0));

        // Subtle light-blue translucent inner glow on rim (keeps pearls clean white)
        vec3 rimColor = vRegion > 1.5 ? vec3(0.98, 0.99, 1.0) : mix(vColor, vec3(0.68, 0.89, 1.0), 0.55);
        vec3 col = litBase * shade + rimColor * rimTerm + vec3(1.0, 0.99, 0.97) * spec * specStrength;

        // Gentle focus lift when organization is spotlighted
        col *= (1.0 + uFocusLift * 0.10);
        // Subtle edge crispness on micro-bead border
        col *= mix(0.88, 1.0, beadEdge);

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

/**
 * Layer 02: Surface Luminous Micro-Particles
 * - Smaller, delicate digital light-specks nestled between and just above the Layer 01 beads.
 * - Gentle breathing luminance and tiny localized drift; zero excessive bloom or gap-cluttering.
 */
export function createSurfaceSparkleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uMorph: { value: 0 },
      uFocusLift: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      attribute float aMotionAmp;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;

      varying vec3 vColor;
      varying float vPulse;

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float mScale = (1.0 - uReducedMotion) * aMotionAmp;
        float p1 = aSeed * 6.2831853;
        float p2 = fract(aSeed * 17.19) * 6.2831853;

        vec3 drift = vec3(
          sin(uTime * 1.05 + p1),
          cos(uTime * 0.88 + p2),
          sin(uTime * 0.95 + p1 + p2)
        ) * mScale + aNormal * (sin(uTime * 1.15 + p2) * mScale * 0.6);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float freq = 1.25 + fract(aSeed * 9.7) * 1.6;
        float breath = 0.5 + 0.5 * sin(uTime * freq + p1);
        vPulse = mix(0.62, 1.0, (1.0 - uReducedMotion) * breath + uReducedMotion * 0.8);

        float dist = max(0.6, -mvPosition.z);
        float pxSize = (aSize * mix(0.88, 1.16, vPulse) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.4, 18.0);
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

        // Crisp glowing core with soft falloff (no bloated bloom halo)
        float core = exp(-r2 * 4.4);
        float soft = smoothstep(1.0, 0.15, r2);
        vec3 col = mix(vColor * 1.15, vec3(0.95, 0.98, 1.0), core * 0.65);
        col *= (1.0 + uFocusLift * 0.15);

        float alpha = soft * (0.48 + 0.34 * core) * vPulse;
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

/**
 * Layer 03: Outer Weightless Floating Stardust
 * - Sparse micro-particles drifting in an organic aura around the sculpture silhouette.
 * - Inherits local whale color, fades gracefully with distance, slow asynchronous orbital drift.
 */
export function createStardustMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uMorph: { value: 0 },
      uFocusLift: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      attribute float aMotionAmp;
      attribute float aFade;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float mScale = (1.0 - uReducedMotion) * aMotionAmp;
        float p1 = aSeed * 6.2831853;
        float p2 = fract(aSeed * 23.41) * 6.2831853;
        float p3 = fract(aSeed * 41.13) * 6.2831853;

        // Slow, weightless asynchronous 3D drift
        vec3 drift = vec3(
          sin(uTime * 0.36 + p1) * 0.75 + cos(uTime * 0.21 + p2) * 0.35,
          cos(uTime * 0.31 + p2) * 0.70 + sin(uTime * 0.19 + p3) * 0.30,
          sin(uTime * 0.27 + p3) * 0.65
        ) * mScale;

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float shimmer = 0.72 + 0.28 * sin(uTime * (0.7 + fract(aSeed * 5.3)) + p1);
        float dist = max(0.6, -mvPosition.z);
        float pxSize = (aSize * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.4, 20.0);

        vColor = aColor;
        vAlpha = aFade * mix(shimmer, 0.85, uReducedMotion);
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

        float core = exp(-r2 * 3.8);
        float edge = smoothstep(1.0, 0.1, r2);
        vec3 col = mix(vColor * 1.08, vec3(0.94, 0.98, 1.0), core * 0.45);
        col *= (1.0 + uFocusLift * 0.14);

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
