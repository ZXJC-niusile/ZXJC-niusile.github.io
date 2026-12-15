import * as THREE from 'three';

/**
 * Shared GLSL helpers injected into all 3 particle layer vertex shaders:
 * 1. Smooth, divergence-free procedural 3D curl-like noise (continuous, organic, zero jitter).
 * 2. Continuous C-infinity per-particle activation dynamics:
 *    - Staggered wave release (aPhaseDelay): stardust -> sparkles/rim -> body surface
 *    - Smooth Gamma-pulse expansion (zero hard stage cuts)
 *    - Directional migration pull along uBurstFlowDir
 *    - Magnetic settling with subtle under-damped overshoot rebound
 */
const SHARED_GLSL_DYNAMICS = /* glsl */ `
  vec3 smoothCurlNoise(vec3 p, float t) {
    vec3 q = p * 2.4 + vec3(t * 0.42, -t * 0.35, t * 0.29);
    float nx = sin(q.y * 1.7 + cos(q.z * 1.3)) - cos(q.z * 1.5 + sin(q.x * 1.1));
    float ny = sin(q.z * 1.6 + cos(q.x * 1.4)) - cos(q.x * 1.3 + sin(q.y * 1.2));
    float nz = sin(q.x * 1.5 + cos(q.y * 1.6)) - cos(q.y * 1.4 + sin(q.z * 1.1));
    return vec3(nx, ny, nz) * 0.5;
  }

  // True C-infinity smooth Gamma-pulse burst -> continuous magnetic coalescence (ZERO stall, ZERO kink!)
  // Returns vec2(displacementFactor, glowIntensity)
  vec2 evalContinuousBurst(float actTime, float delay, float seed) {
    if (actTime < 0.0) return vec2(0.0, 0.0);
    // Subtle micro-stagger (0..0.032s) so burst erupts on frame 1 with fluid wave depth
    float localT = max(0.0, actTime - delay * 0.09);
    if (localT <= 0.0001 || localT > 1.85) return vec2(0.0, 0.0);

    float speedVar = 0.90 + fract(seed * 9.17) * 0.22;
    float u = localT * speedVar;

    // C-infinity Gamma pulse: maximal initial velocity at u=0, smooth peak at tau=0.20s, fluid tail into coalescence
    float tau = 0.20;
    float r = u / tau;
    float burstOut = r * exp(1.0 - r) * 1.48;

    // Gentle magnetic snap-in overshoot as particles re-crystallize (u > 0.78s)
    float settleT = max(0.0, u - 0.78);
    float overshoot = -0.07 * exp(-4.0 * settleT) * sin(settleT * 8.5 + seed * 3.14159) * smoothstep(0.0, 0.18, settleT);

    float disp = burstOut + overshoot;
    float glow = clamp(burstOut * 0.92, 0.0, 1.25);
    return vec2(disp, glow);
  }
`;

export function createBodyBeadMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScaleFactor: { value: 600 },
      uReducedMotion: { value: 0 },
      uMorph: { value: 0 },
      uActivationTime: { value: -1 },
      uBurstFlowDir: { value: new THREE.Vector3(1, 0, 0) },
      uMouseLocal: { value: new THREE.Vector3(99, 99, 0) },
      uMouseVelLocal: { value: new THREE.Vector3(0, 0, 0) },
      uMouseActive: { value: 0 },
      uDragAngularVel: { value: new THREE.Vector3(0, 0, 0) },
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
      attribute float aMobility;
      attribute float aPhaseDelay;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;
      uniform float uActivationTime;
      uniform vec3 uBurstFlowDir;
      uniform vec3 uMouseLocal;
      uniform vec3 uMouseVelLocal;
      uniform float uMouseActive;
      uniform vec3 uDragAngularVel;

      varying vec3 vColor;
      varying vec3 vMacroNormal;
      varying float vSeed;
      varying float vRegion;
      varying float vGem;
      varying float vEnergy;
      varying float vBurstGlow;

      ${SHARED_GLSL_DYNAMICS}

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;

        // 1. Continuous organic breathing + curl-noise micro-drift (protected key features stay razor-steady)
        vec3 curl = smoothCurlNoise(basePos, uTime + aSeed * 4.0);
        float breath = sin(uTime * 1.1 + length(basePos) * 2.0 + p1 * 0.25) * 0.011 * aMobility * rm;
        vec3 drift = curl * (aMotionAmp * 1.15 * rm) + aNormal * breath;

        // 2. Viscous mouse attraction + velocity wake (scaled by per-particle aMobility)
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float influence = exp(-distM * distM * 1.85) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 attract = (dirM * (influence * 0.165) + uMouseVelLocal * (influence * 0.14)) * aMobility;

        // 3. Physical 3D rotational drag-lag (tangential inertia cross(-omega, r) + organic curl perturbation)
        float angSpeed = length(uDragAngularVel);
        float indLag = 0.62 + fract(aSeed * 7.73) * 0.78;
        vec3 tangentialLag = cross(-uDragAngularVel, basePos) * (0.055 * aMobility * indLag * rm);
        vec3 dragCurl = curl * (min(angSpeed, 5.0) * 0.022 * aMobility * rm);

        // 4. Instant explosive click burst -> directional streaming -> magnetic coalescence
        // Even protected core/feature beads participate cleanly in the instant burst (burstMob >= 0.78)
        // so the ENTIRE sculpture explodes on click rather than leaving a static frozen center!
        vec2 burstRes = evalContinuousBurst(uActivationTime, aPhaseDelay, aSeed);
        float bDisp = burstRes.x * rm;
        float bGlow = burstRes.y * rm;
        float burstMob = max(0.82, aMobility * 1.15);
        float streamWeight = smoothstep(0.38, 0.88, fract(aSeed * 11.3));
        vec3 flowPull = uBurstFlowDir * (max(0.0, bDisp) * streamWeight * 1.35);
        vec3 burstCurl = curl * (max(0.0, bDisp) * 0.36 * burstMob);
        vec3 burstOffset = (aBurst * (2.35 * burstMob) * bDisp) + flowPull + burstCurl;

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + attract + tangentialLag + dragCurl + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float energy = clamp(influence * 0.85 + bGlow * 0.9, 0.0, 1.4);
        float dist = max(0.55, -mvPosition.z);
        float pxSize = (aSize * (1.0 + max(0.0, bDisp) * 0.15 + influence * 0.12 * aMobility) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 2.0, 48.0);

        vColor = aColor;
        vMacroNormal = normalize(normalMatrix * aNormal);
        vSeed = aSeed;
        vRegion = aRegion;
        vGem = aGem;
        vEnergy = energy;
        vBurstGlow = bGlow;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uLightDir;
      uniform float uRimBoost;
      uniform float uFocusLift;

      varying vec3 vColor;
      varying vec3 vMacroNormal;
      varying float vSeed;
      varying float vRegion;
      varying float vGem;
      varying float vEnergy;
      varying float vBurstGlow;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 0.96) discard;

        float nz = sqrt(max(0.0, 1.0 - r2));
        vec3 nBead = normalize(vec3(uv.x, -uv.y, nz));
        vec3 nMacro = normalize(vMacroNormal);

        bool isFeature = vRegion > 1.5;
        vec3 nCombined = normalize(mix(nBead, nMacro, isFeature ? 0.14 : 0.34));

        float ndl = dot(nCombined, uLightDir);
        float diff = clamp(ndl * 0.50 + 0.58, 0.35, 1.0);
        float microDiff = clamp(dot(nBead, uLightDir) * 0.46 + 0.60, 0.42, 1.0);

        float fresnel = pow(1.0 - nz, 2.1);
        float rimTerm = fresnel * (isFeature ? 0.12 : (0.30 + uRimBoost * 0.22 + vEnergy * 0.18));

        vec3 halfVec = normalize(uLightDir + vec3(0.0, 0.0, 1.0));
        float specPow = mix(28.0, 48.0, fract(vSeed * 7.13));
        float spec = pow(max(dot(nBead, halfVec), 0.0), specPow);

        float gemPulse = 0.72 + 0.28 * sin(uTime * (1.8 + fract(vSeed * 6.3) * 1.4) + vSeed * 6.2831);
        float specStrength = (isFeature ? 0.14 : 0.32) + vGem * 0.42 * gemPulse;

        float beadEdge = smoothstep(0.96, 0.70, r2);
        float shade = mix(0.85, 1.08, diff * 0.62 + microDiff * 0.38);

        vec3 deepTint = isFeature ? vColor * 0.92 : vColor * vec3(0.80, 0.88, 1.06);
        vec3 litBase = mix(deepTint, vColor * (isFeature ? 1.06 : 1.16), clamp(diff, 0.0, 1.0));
        vec3 rimColor = isFeature ? vec3(1.0) : mix(vColor, vec3(0.78, 0.94, 1.0), 0.58);

        vec3 col = litBase * shade + rimColor * rimTerm + vec3(1.0, 0.99, 0.98) * spec * specStrength;
        col += vColor * (vGem * 0.18 * gemPulse) + mix(vColor, vec3(0.92, 0.98, 1.0), 0.5) * (vBurstGlow * 0.22);
        col *= (1.0 + uFocusLift * 0.12 + vEnergy * 0.08);
        // Subtle cool-graphite contour on bright/white beads so they stay crisp on Silver White (#F2F3F5)
        float luma = dot(vColor, vec3(0.299, 0.587, 0.114));
        float lightEdgeContrast = mix(0.90, 0.58, smoothstep(0.62, 0.95, luma));
        col *= mix(lightEdgeContrast, 1.0, beadEdge);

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
      uActivationTime: { value: -1 },
      uBurstFlowDir: { value: new THREE.Vector3(1, 0, 0) },
      uMouseLocal: { value: new THREE.Vector3(99, 99, 0) },
      uMouseVelLocal: { value: new THREE.Vector3(0, 0, 0) },
      uMouseActive: { value: 0 },
      uDragAngularVel: { value: new THREE.Vector3(0, 0, 0) },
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
      attribute float aMobility;
      attribute float aPhaseDelay;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;
      uniform float uActivationTime;
      uniform vec3 uBurstFlowDir;
      uniform vec3 uMouseLocal;
      uniform vec3 uMouseVelLocal;
      uniform float uMouseActive;
      uniform vec3 uDragAngularVel;

      varying vec3 vColor;
      varying float vPulse;

      ${SHARED_GLSL_DYNAMICS}

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;

        vec3 curl = smoothCurlNoise(basePos, uTime * 1.15 + aSeed * 5.0);
        vec3 drift = curl * (aMotionAmp * 1.3 * rm) + aNormal * (sin(uTime * 1.3 + p1) * aMotionAmp * 0.7 * rm);

        // Strong viscous attraction + wake trailing + micro-swirl
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float inf = exp(-distM * distM * 1.25) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 tangent = normalize(vec3(-dirM.y, dirM.x, 0.2));
        vec3 mousePull = dirM * (inf * 0.36) + tangent * (inf * 0.18 * sin(uTime * 2.4 + p1)) + uMouseVelLocal * (inf * 0.34);

        // Organic rotational lag + curl wake when dragging org
        float angSpeed = length(uDragAngularVel);
        float indLag = 0.65 + fract(aSeed * 5.13) * 0.85;
        vec3 dragLag = cross(-uDragAngularVel, basePos) * (0.11 * aMobility * indLag * rm)
                     + curl * (min(angSpeed, 5.0) * 0.048 * rm);

        // Continuous wave burst + directional flow + magnetic settling
        vec2 burstRes = evalContinuousBurst(uActivationTime, aPhaseDelay, aSeed);
        float bDisp = burstRes.x * rm;
        float bGlow = burstRes.y * rm;
        float streamBias = smoothstep(0.42, 0.9, fract(aSeed * 13.7));
        vec3 burstOffset = aBurst * (1.8 * bDisp)
                         + uBurstFlowDir * (max(0.0, bDisp) * streamBias * 1.25)
                         + curl * (max(0.0, bDisp) * 0.28);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + mousePull + dragLag + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float freq = 1.45 + fract(aSeed * 9.7) * 1.9;
        float breath = 0.5 + 0.5 * sin(uTime * freq + p1);
        vPulse = mix(0.65, 1.05, rm * breath + uReducedMotion * 0.82) + inf * 0.55 + bGlow * 0.65;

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
      uActivationTime: { value: -1 },
      uBurstFlowDir: { value: new THREE.Vector3(1, 0, 0) },
      uMouseLocal: { value: new THREE.Vector3(99, 99, 0) },
      uMouseVelLocal: { value: new THREE.Vector3(0, 0, 0) },
      uMouseActive: { value: 0 },
      uDragAngularVel: { value: new THREE.Vector3(0, 0, 0) },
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
      attribute float aMobility;
      attribute float aPhaseDelay;

      uniform float uTime;
      uniform float uScaleFactor;
      uniform float uReducedMotion;
      uniform float uMorph;
      uniform float uActivationTime;
      uniform vec3 uBurstFlowDir;
      uniform vec3 uMouseLocal;
      uniform vec3 uMouseVelLocal;
      uniform float uMouseActive;
      uniform vec3 uDragAngularVel;

      varying vec3 vColor;
      varying float vAlpha;

      ${SHARED_GLSL_DYNAMICS}

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;

        vec3 curl = smoothCurlNoise(basePos * 0.85, uTime * 0.72 + aSeed * 6.0);
        vec3 drift = curl * (aMotionAmp * 1.4 * rm);

        // Most responsive layer: fluid orbital vortex + viscous pull + wake trailing
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float inf = exp(-distM * distM * 0.78) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 swirl = normalize(vec3(-dirM.y, dirM.x, sin(p1 + uTime * 1.4) * 0.45));
        vec3 mouseForce = dirM * (inf * 0.68) + swirl * (inf * 0.50) + uMouseVelLocal * (inf * 0.48);

        // Expressive outer-stardust rotational fling & fluid curl wake when dragging org
        float angSpeed = length(uDragAngularVel);
        float indLag = 0.6 + fract(aSeed * 9.31) * 0.95;
        vec3 dragLag = cross(-uDragAngularVel, basePos) * (0.19 * indLag * rm)
                     + curl * (min(angSpeed, 5.0) * 0.095 * rm);

        // Earliest wave release -> wide suspension -> directional migration -> elastic settling
        vec2 burstRes = evalContinuousBurst(uActivationTime, aPhaseDelay, aSeed);
        float bDisp = burstRes.x * rm;
        float bGlow = burstRes.y * rm;
        float streamBias = smoothstep(0.32, 0.85, fract(aSeed * 17.9));
        vec3 burstOffset = aBurst * (2.5 * bDisp)
                         + uBurstFlowDir * (max(0.0, bDisp) * streamBias * 1.75)
                         + curl * (max(0.0, bDisp) * 0.42);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + mouseForce + dragLag + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float shimmer = 0.74 + 0.26 * sin(uTime * (0.85 + fract(aSeed * 5.3)) + p1);
        float dist = max(0.55, -mvPosition.z);
        float pxSize = (aSize * (1.0 + inf * 0.55 + bGlow * 0.35) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.6, 28.0);

        vColor = aColor;
        vAlpha = clamp(aFade * mix(shimmer, 0.85, uReducedMotion) + inf * 0.42 + bGlow * 0.38, 0.0, 0.98);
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
