import * as THREE from 'three';

/**
 * Enhanced Living Particle Universe Shaders (Layers A, B, C)
 * Upgrades:
 * - Strong, fluid-viscous mouse attraction + velocity trailing + orbital stardust swirl + damped spring rebound
 * - Drag-rotation internal matter lag ("whole moves, local particles lag & elastically catch up")
 * - Dramatic 5-stage directional click burst & reassembly (uBurst + uBurstGlow + uBurstFlowDir)
 * - Digital gem highlight shimmer particles (aGem) & luminous translucent shading
 */

export function createBodyBeadMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uMorph: { value: 0 },
      uBurst: { value: 0 },
      uBurstGlow: { value: 0 },
      uBurstFlowDir: { value: new THREE.Vector3(1, 0, 0) },
      uMouseLocal: { value: new THREE.Vector3(99, 99, 0) },
      uMouseVelLocal: { value: new THREE.Vector3(0, 0, 0) },
      uMouseActive: { value: 0 },
      uDragLagLocal: { value: new THREE.Vector3(0, 0, 0) },
      uLightDir: { value: new THREE.Vector3(0.48, 0.74, 0.62).normalize() },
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
      attribute float aGem;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;
      uniform float uBurst;
      uniform float uBurstGlow;
      uniform vec3 uBurstFlowDir;
      uniform vec3 uMouseLocal;
      uniform vec3 uMouseVelLocal;
      uniform float uMouseActive;
      uniform vec3 uDragLagLocal;

      varying vec3 vColor;
      varying vec3 vMacroNormal;
      varying float vSeed;
      varying float vRegion;
      varying float vGem;
      varying float vEnergy;

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);

        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        float p2 = fract(aSeed * 13.37) * 6.2831853;
        float p3 = fract(aSeed * 29.71) * 6.2831853;

        // 1. Living breathing + asynchronous zero-gravity micro-drift
        float breath = sin(uTime * 1.1 + length(basePos) * 2.2) * 0.012 * rm;
        vec3 drift = vec3(
          sin(uTime * 0.85 + p1) * 0.6 + cos(uTime * 0.48 + p2) * 0.4,
          cos(uTime * 0.76 + p2) * 0.65 + sin(uTime * 0.42 + p3) * 0.35,
          sin(uTime * 0.64 + p3) * 0.55
        ) * (aMotionAmp * rm) + aNormal * breath;

        // 2. Strong, localized viscous mouse attraction + velocity drag (Logo stays crisp, local patch yields!)
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float influence = exp(-distM * distM * 1.85) * uMouseActive * rm;
        // Eye/smile/tiles (aRegion >= 2.0) stay tight; spouts/edges (aRegion == 1.0) are very lively
        float mobility = aRegion > 1.5 ? 0.24 : (aRegion > 0.5 ? 1.85 : 1.0);
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 attract = dirM * (influence * 0.165 * mobility) + uMouseVelLocal * (influence * 0.14 * mobility);

        // 3. Internal matter drag-lag during 360deg rotation (outer particles lag behind & catch up elastically)
        float radWeight = clamp(length(basePos) * 0.9, 0.2, 1.3) * (aRegion > 1.5 ? 0.3 : 1.0);
        vec3 dragLag = uDragLagLocal * (radWeight * (0.65 + fract(aSeed * 7.7) * 0.7) * rm);

        // 4. Dramatic directional click burst & reassembly (core stays grounded; edge/stream particles expand + flow)
        float isStreamCandidate = smoothstep(0.62, 0.92, fract(aSeed * 11.3));
        vec3 directionalPull = uBurstFlowDir * (uBurst * isStreamCandidate * 0.68 * mobility);
        vec3 burstOffset = (aBurst * (1.25 * mobility) + directionalPull) * (uBurst * rm);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + attract + dragLag + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float energy = clamp(influence * 0.9 + uBurstGlow * 0.85, 0.0, 1.4);
        float dist = max(0.55, -mvPosition.z);
        float pxSize = (aSize * (1.0 + uBurst * 0.16 + influence * 0.14) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 2.0, 48.0);

        vColor = aColor;
        vMacroNormal = normalize(normalMatrix * aNormal);
        vSeed = aSeed;
        vRegion = aRegion;
        vGem = aGem;
        vEnergy = energy;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uLightDir;
      uniform float uRimBoost;
      uniform float uFocusLift;
      uniform float uBurstGlow;

      varying vec3 vColor;
      varying vec3 vMacroNormal;
      varying float vSeed;
      varying float vRegion;
      varying float vGem;
      varying float vEnergy;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 0.96) discard;

        float nz = sqrt(max(0.0, 1.0 - r2));
        vec3 nBead = normalize(vec3(uv.x, -uv.y, nz));
        vec3 nMacro = normalize(vMacroNormal);

        bool isFeature = vRegion > 1.5;
        vec3 nCombined = normalize(mix(nBead, nMacro, isFeature ? 0.16 : 0.34));

        float ndl = dot(nCombined, uLightDir);
        float diff = clamp(ndl * 0.50 + 0.58, 0.34, 1.0);
        float microDiff = clamp(dot(nBead, uLightDir) * 0.46 + 0.60, 0.40, 1.0);

        float fresnel = pow(1.0 - nz, 2.1);
        float rimTerm = fresnel * (isFeature ? 0.14 : (0.30 + uRimBoost * 0.22 + vEnergy * 0.18));

        vec3 halfVec = normalize(uLightDir + vec3(0.0, 0.0, 1.0));
        float specPow = mix(28.0, 48.0, fract(vSeed * 7.13));
        float spec = pow(max(dot(nBead, halfVec), 0.0), specPow);

        // Digital gem highlight shimmer on designated highlight beads
        float gemPulse = 0.72 + 0.28 * sin(uTime * (1.8 + fract(vSeed * 6.3) * 1.4) + vSeed * 6.2831);
        float specStrength = (isFeature ? 0.15 : 0.32) + vGem * 0.42 * gemPulse;

        float beadEdge = smoothstep(0.96, 0.70, r2);
        float shade = mix(0.84, 1.08, diff * 0.62 + microDiff * 0.38);

        // Clean, bright luminous shadows — never dark or muddy
        vec3 deepTint = isFeature ? vColor * 0.90 : vColor * vec3(0.80, 0.88, 1.06);
        vec3 litBase = mix(deepTint, vColor * (isFeature ? 1.06 : 1.16), clamp(diff, 0.0, 1.0));
        vec3 rimColor = isFeature ? vec3(1.0) : mix(vColor, vec3(0.78, 0.94, 1.0), 0.58);

        vec3 col = litBase * shade + rimColor * rimTerm + vec3(1.0, 0.99, 0.98) * spec * specStrength;
        // Digital gem inner clarity boost + activation burst glow
        col += vColor * (vGem * 0.18 * gemPulse) + mix(vColor, vec3(0.92, 0.98, 1.0), 0.5) * (uBurstGlow * 0.22);
        col *= (1.0 + uFocusLift * 0.12 + vEnergy * 0.08);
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
      uBurstGlow: { value: 0 },
      uBurstFlowDir: { value: new THREE.Vector3(1, 0, 0) },
      uMouseLocal: { value: new THREE.Vector3(99, 99, 0) },
      uMouseVelLocal: { value: new THREE.Vector3(0, 0, 0) },
      uMouseActive: { value: 0 },
      uDragLagLocal: { value: new THREE.Vector3(0, 0, 0) },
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
      uniform float uBurstGlow;
      uniform vec3 uBurstFlowDir;
      uniform vec3 uMouseLocal;
      uniform vec3 uMouseVelLocal;
      uniform float uMouseActive;
      uniform vec3 uDragLagLocal;

      varying vec3 vColor;
      varying float vPulse;

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        float p2 = fract(aSeed * 17.19) * 6.2831853;

        vec3 drift = vec3(
          sin(uTime * 1.25 + p1),
          cos(uTime * 1.05 + p2),
          sin(uTime * 1.15 + p1 + p2)
        ) * (aMotionAmp * rm) + aNormal * (sin(uTime * 1.3 + p2) * aMotionAmp * 0.75 * rm);

        // Pronounced viscous attraction + trailing wake + local micro-vortex
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float inf = exp(-distM * distM * 1.25) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 tangent = normalize(vec3(-dirM.y, dirM.x, 0.2));
        vec3 mousePull = dirM * (inf * 0.36) + tangent * (inf * 0.16 * sin(uTime * 2.6 + p1)) + uMouseVelLocal * (inf * 0.32);

        // Visible drag lag
        vec3 dragLag = uDragLagLocal * (1.35 * (0.6 + fract(aSeed * 5.1) * 0.8) * rm);

        // Dramatic directional burst
        float streamBias = smoothstep(0.45, 0.9, fract(aSeed * 13.7));
        vec3 burstOffset = (aBurst * 1.85 + uBurstFlowDir * (streamBias * 1.15)) * (uBurst * rm);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + mousePull + dragLag + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float freq = 1.45 + fract(aSeed * 9.7) * 1.9;
        float breath = 0.5 + 0.5 * sin(uTime * freq + p1);
        vPulse = mix(0.65, 1.05, rm * breath + uReducedMotion * 0.82) + inf * 0.55 + uBurstGlow * 0.65;

        float dist = max(0.55, -mvPosition.z);
        float pxSize = (aSize * mix(0.9, 1.32, clamp(vPulse, 0.0, 1.4)) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.6, 26.0);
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

        float core = exp(-r2 * 4.0);
        float soft = smoothstep(1.0, 0.10, r2);
        vec3 col = mix(vColor * 1.24, vec3(0.98, 0.99, 1.0), core * 0.76);
        col *= (1.0 + uFocusLift * 0.20);

        float alpha = soft * (0.56 + 0.40 * core) * clamp(vPulse, 0.0, 1.35);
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
      uBurstGlow: { value: 0 },
      uBurstFlowDir: { value: new THREE.Vector3(1, 0, 0) },
      uMouseLocal: { value: new THREE.Vector3(99, 99, 0) },
      uMouseVelLocal: { value: new THREE.Vector3(0, 0, 0) },
      uMouseActive: { value: 0 },
      uDragLagLocal: { value: new THREE.Vector3(0, 0, 0) },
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
      uniform float uBurstGlow;
      uniform vec3 uBurstFlowDir;
      uniform vec3 uMouseLocal;
      uniform vec3 uMouseVelLocal;
      uniform float uMouseActive;
      uniform vec3 uDragLagLocal;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        float p2 = fract(aSeed * 23.41) * 6.2831853;
        float p3 = fract(aSeed * 41.13) * 6.2831853;

        vec3 drift = vec3(
          sin(uTime * 0.44 + p1) * 0.78 + cos(uTime * 0.25 + p2) * 0.38,
          cos(uTime * 0.38 + p2) * 0.74 + sin(uTime * 0.23 + p3) * 0.34,
          sin(uTime * 0.33 + p3) * 0.68
        ) * (aMotionAmp * rm);

        // Most responsive layer: unmistakable orbital vortex + viscous pull + wake trailing!
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float inf = exp(-distM * distM * 0.78) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 swirl = normalize(vec3(-dirM.y, dirM.x, sin(p1 + uTime * 1.4) * 0.45));
        vec3 mouseForce = dirM * (inf * 0.68) + swirl * (inf * 0.48) + uMouseVelLocal * (inf * 0.46);

        // Strong fluid lag when dragging org
        vec3 dragLag = uDragLagLocal * (2.1 * (0.55 + fract(aSeed * 9.3) * 0.9) * rm);

        // Dramatic outer expansion + directional flow migration on click
        float streamBias = smoothstep(0.35, 0.85, fract(aSeed * 17.9));
        vec3 burstOffset = (aBurst * 2.55 + uBurstFlowDir * (streamBias * 1.65)) * (uBurst * rm);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + mouseForce + dragLag + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float shimmer = 0.74 + 0.26 * sin(uTime * (0.85 + fract(aSeed * 5.3)) + p1);
        float dist = max(0.55, -mvPosition.z);
        float pxSize = (aSize * (1.0 + inf * 0.55 + uBurstGlow * 0.35) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.6, 28.0);

        vColor = aColor;
        vAlpha = clamp(aFade * mix(shimmer, 0.85, uReducedMotion) + inf * 0.42 + uBurstGlow * 0.38, 0.0, 0.98);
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

        float core = exp(-r2 * 3.5);
        float edge = smoothstep(1.0, 0.08, r2);
        vec3 col = mix(vColor * 1.18, vec3(0.96, 0.99, 1.0), core * 0.55);
        col *= (1.0 + uFocusLift * 0.20);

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
