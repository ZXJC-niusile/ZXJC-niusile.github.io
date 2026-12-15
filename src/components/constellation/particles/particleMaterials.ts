import * as THREE from 'three';

/**
 * Shared GLSL helpers injected into all 3 particle layer vertex shaders:
 * 1. Smooth, divergence-free procedural 3D curl-like noise (continuous, organic, zero jitter).
 * 2. Continuous C-infinity per-particle activation dynamics:
 *    - Staggered wave release (aPhaseDelay): stardust -> sparkles/rim -> body surface
 *    - Smooth Gamma-pulse expansion (zero hard stage cuts)
 *    - Curved tangential vortex during convergence -> exact restoration of original sculpture
 *    - Velocity magnitude & direction output for screen-space elliptical stretching
 */
const SHARED_GLSL_DYNAMICS = /* glsl */ `
  vec3 smoothCurlNoise(vec3 p, float t) {
    vec3 q = p * 2.4 + vec3(t * 0.42, -t * 0.35, t * 0.29);
    float nx = sin(q.y * 1.7 + cos(q.z * 1.3)) - cos(q.z * 1.5 + sin(q.x * 1.1));
    float ny = sin(q.z * 1.6 + cos(q.x * 1.4)) - cos(q.x * 1.3 + sin(q.y * 1.2));
    float nz = sin(q.x * 1.5 + cos(q.y * 1.6)) - cos(q.y * 1.4 + sin(q.z * 1.1));
    return vec3(nx, ny, nz) * 0.5;
  }

  // Returns vec4(displacementFactor, glowIntensity, convergenceSpiral, burstSpeed)
  vec4 evalContinuousBurst(float actTime, float delay, float seed) {
    if (actTime < 0.0) return vec4(0.0);
    float localT = max(0.0, actTime - delay * 0.09);
    if (localT <= 0.0001 || localT > 1.85) return vec4(0.0);

    float speedVar = 0.90 + fract(seed * 9.17) * 0.22;
    float u = localT * speedVar;

    // C-infinity Gamma pulse: maximal initial velocity at u=0, smooth peak at tau=0.20s, fluid tail into coalescence
    float tau = 0.20;
    float r = u / tau;
    float burstOut = r * exp(1.0 - r) * 1.48;
    // Analytical derivative magnitude of burstOut for directional stretching during eruption & return
    float dBurst = abs((1.0 - r) * exp(1.0 - r)) * 1.48;

    // Decaying tangential spiral during migration & convergence (peaks mid-return, vanishes at rest)
    float spiral = smoothstep(0.10, 0.38, u) * exp(-max(0.0, u - 0.32) * 2.35) * 0.85;

    // Gentle magnetic snap-in overshoot as particles re-crystallize (u > 0.78s)
    float settleT = max(0.0, u - 0.78);
    float overshoot = -0.07 * exp(-4.0 * settleT) * sin(settleT * 8.5 + seed * 3.14159) * smoothstep(0.0, 0.18, settleT);

    float disp = burstOut + overshoot;
    float glow = clamp(burstOut * 0.92, 0.0, 1.25);
    return vec4(disp, glow, spiral, dBurst);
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
      varying vec2 vStretchDir;
      varying float vStretch;

      ${SHARED_GLSL_DYNAMICS}

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;

        // 3-tier stratification within existing particle budget:
        // ~75% Core (protected structure), ~20% Surface Active, ~5% Free curved-excursion particles
        bool isProtectedFeature = aRegion > 1.5;
        float tierHash = fract(aSeed * 23.173);
        float isSurfaceActive = (!isProtectedFeature && tierHash >= 0.75 && tierHash < 0.95) ? 1.0 : 0.0;
        float isFreeParticle = (!isProtectedFeature && tierHash >= 0.95) ? 1.0 : 0.0;
        float tierResponsiveness = isProtectedFeature
          ? 0.28
          : (0.48 + isSurfaceActive * 0.72 + isFreeParticle * 1.42);
        float maxStretch = isProtectedFeature
          ? 1.12
          : (1.15 + isSurfaceActive * 0.65 + isFreeParticle * 1.45); // 1.15 core / 1.80 surface / 2.60 free

        // 1. Continuous organic breathing + curl-noise micro-drift
        vec3 curl = smoothCurlNoise(basePos, uTime + aSeed * 4.0);
        float breath = sin(uTime * 1.1 + length(basePos) * 2.0 + p1 * 0.25) * 0.011 * aMobility * rm;
        vec3 drift = curl * (aMotionAmp * (1.05 + isFreeParticle * 1.35) * rm) + aNormal * breath;

        // 2. Local mouse attraction + tangential vortex swirl + directional fluid wake
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float gaussWidth = mix(1.95, 1.15, isSurfaceActive * 0.6 + isFreeParticle);
        float influence = exp(-distM * distM * gaussWidth) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        float mouseSpeed = length(uMouseVelLocal);
        // Local tangent around pointer creates subtle orbital swirl on hover & curved wake on swipe
        vec3 swirlDir = normalize(vec3(-dirM.y, dirM.x, sin(p1 + uTime * 1.6) * 0.28));
        float swirlSign = fract(aSeed * 3.7) > 0.5 ? 1.0 : -1.0;
        vec3 vortexVec = swirlDir * (influence * (0.085 + min(mouseSpeed, 2.5) * 0.09) * swirlSign);
        vec3 attract = (
          dirM * (influence * 0.145)
          + uMouseVelLocal * (influence * (0.14 + isSurfaceActive * 0.12 + isFreeParticle * 0.22))
          + vortexVec
        ) * aMobility * tierResponsiveness;

        // Free 5% particles trace a brief curved loop when stirred by mouse, then return home
        if (isFreeParticle > 0.5 && influence > 0.02) {
          float arcPhase = sin(uTime * 2.6 + p1);
          attract += cross(dirM, vec3(0.0, 0.0, 1.0)) * (influence * 0.18 * arcPhase * aMobility);
        }

        // 3. Physical 3D rotational drag-lag (surface lags slightly behind core, decays along curl arcs)
        float angSpeed = length(uDragAngularVel);
        float indLag = (0.58 + fract(aSeed * 7.73) * 0.78) * (0.72 + isSurfaceActive * 0.55 + isFreeParticle * 0.95);
        vec3 tangentialLag = cross(-uDragAngularVel, basePos) * (0.058 * aMobility * indLag * rm);
        vec3 dragCurl = curl * (min(angSpeed, 5.0) * (0.02 + isSurfaceActive * 0.022 + isFreeParticle * 0.04) * aMobility * rm);

        // 4. Click burst -> curved migration -> decaying tangential convergence spiral
        vec4 burstRes = evalContinuousBurst(uActivationTime, aPhaseDelay, aSeed);
        float bDisp = burstRes.x * rm;
        float bGlow = burstRes.y * rm;
        float bSpiral = burstRes.z * rm;
        float bSpeed = burstRes.w * rm;
        float burstMob = max(0.82, aMobility * 1.15);
        float streamWeight = smoothstep(0.38, 0.88, fract(aSeed * 11.3));
        vec3 flowPull = uBurstFlowDir * (max(0.0, bDisp) * streamWeight * 1.35);
        vec3 spiralTangent = normalize(cross(uBurstFlowDir, aBurst + vec3(0.0, 0.01, 0.02)));
        vec3 burstVortex = spiralTangent * (bSpiral * 0.44 * burstMob * swirlSign);
        vec3 burstCurl = curl * (max(0.0, bDisp) * 0.34 * burstMob);
        vec3 burstOffset = (aBurst * (2.35 * burstMob) * bDisp) + flowPull + burstVortex + burstCurl;

        vec3 displacedPos = basePos + drift + attract + tangentialLag + dragCurl + burstOffset;
        vec4 mvPosition = modelViewMatrix * vec4(displacedPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        // 5. Screen-space velocity projection for directional elliptical particle stretching
        vec3 burstVelDir = aBurst * bSpeed + uBurstFlowDir * (bSpeed * streamWeight * 0.75) + spiralTangent * (bSpiral * 0.85 * swirlSign);
        vec3 localVel = (uMouseVelLocal * (influence * 0.95) + vortexVec * 1.65) * tierResponsiveness
                      + tangentialLag * 4.2
                      + burstVelDir * (0.95 * burstMob);
        vec3 viewVel = mat3(modelViewMatrix) * localVel;
        float speed2D = length(viewVel.xy);
        vec2 stretchDir = speed2D > 0.0015 ? normalize(vec2(viewVel.x, -viewVel.y)) : vec2(1.0, 0.0);
        float stretchAmt = mix(1.0, maxStretch, smoothstep(0.035, 0.85, speed2D) * rm);

        float energy = clamp(influence * 0.85 + bGlow * 0.9 + min(angSpeed, 4.0) * 0.1, 0.0, 1.4);
        float dist = max(0.55, -mvPosition.z);
        // Compensate point sprite size when stretched so elongated particles are never clipped
        float sizeComp = mix(1.0, sqrt(stretchAmt), 0.78);
        float pxSize = (aSize * sizeComp * (1.0 + max(0.0, bDisp) * 0.14 + influence * 0.12 * aMobility) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 2.0, 54.0);

        vColor = aColor;
        vMacroNormal = normalize(normalMatrix * aNormal);
        vSeed = aSeed;
        vRegion = aRegion;
        vGem = aGem;
        vEnergy = energy;
        vBurstGlow = bGlow;
        vStretchDir = stretchDir;
        vStretch = stretchAmt;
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
      varying vec2 vStretchDir;
      varying float vStretch;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;

        // Rotate gl_PointCoord into screen-space motion frame & evaluate elliptical bead distance
        vec2 dir = vStretchDir;
        vec2 perp = vec2(-dir.y, dir.x);
        float stretchNorm = clamp((vStretch - 1.0) / 1.6, 0.0, 1.0);
        float minorScale = mix(1.0, 1.24, stretchNorm);
        vec2 ellipUv = vec2(dot(uv, dir) / vStretch, dot(uv, perp) * minorScale);

        float r2 = dot(ellipUv, ellipUv);
        if (r2 > 0.96) discard;

        float nz = sqrt(max(0.0, 1.0 - r2));
        vec3 nBead = normalize(vec3(ellipUv.x, -ellipUv.y, nz));
        vec3 nMacro = normalize(vMacroNormal);

        bool isFeature = vRegion > 1.5;
        vec3 nCombined = normalize(mix(nBead, nMacro, isFeature ? 0.14 : 0.34));

        float ndl = dot(nCombined, uLightDir);
        float diff = clamp(ndl * 0.60 + 0.44, 0.18, 1.0);
        float microDiff = clamp(dot(nBead, uLightDir) * 0.52 + 0.50, 0.24, 1.0);

        float fresnel = pow(1.0 - nz, 2.4);
        float rimTerm = fresnel * (isFeature ? 0.10 : (0.24 + uRimBoost * 0.20 + vEnergy * 0.16));

        vec3 halfVec = normalize(uLightDir + vec3(0.0, 0.0, 1.0));
        float specPow = mix(46.0, 84.0, fract(vSeed * 7.13));
        float spec = pow(max(dot(nBead, halfVec), 0.0), specPow);

        float gemPulse = 0.76 + 0.24 * sin(uTime * (1.8 + fract(vSeed * 6.3) * 1.4) + vSeed * 6.2831);
        float specStrength = (isFeature ? 0.12 : 0.28) + vGem * 0.36 * gemPulse;

        float beadEdge = smoothstep(0.96, 0.72, r2);
        float shade = mix(0.64, 1.06, diff * 0.68 + microDiff * 0.32);

        vec3 deepTint = isFeature ? vColor * 0.88 : vColor * vec3(0.66, 0.70, 0.80);
        vec3 litBase = mix(deepTint, vColor * (isFeature ? 1.02 : 1.06), clamp(diff, 0.0, 1.0));
        vec3 rimColor = isFeature ? vec3(0.98) : mix(vColor, vec3(0.86, 0.93, 0.99), 0.42);

        vec3 col = litBase * shade + rimColor * rimTerm + vec3(1.0, 0.99, 0.96) * spec * specStrength;
        col += vColor * (vGem * 0.10 * gemPulse) + mix(vColor, vec3(0.95, 0.98, 1.0), 0.45) * (vBurstGlow * 0.18);
        col *= (1.0 + uFocusLift * 0.10 + vEnergy * 0.06);
        // Crisp ink contour on bright/white beads so they stand out cleanly on Gallery Ivory (#F8F6F0)
        float luma = dot(vColor, vec3(0.299, 0.587, 0.114));
        float lightEdgeContrast = mix(0.88, 0.56, smoothstep(0.62, 0.95, luma));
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
      varying vec2 vStretchDir;
      varying float vStretch;

      ${SHARED_GLSL_DYNAMICS}

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        float swirlSign = fract(aSeed * 5.9) > 0.5 ? 1.0 : -1.0;

        vec3 curl = smoothCurlNoise(basePos, uTime * 1.15 + aSeed * 5.0);
        vec3 drift = curl * (aMotionAmp * 1.3 * rm) + aNormal * (sin(uTime * 1.3 + p1) * aMotionAmp * 0.7 * rm);

        // Surface active layer: viscous attraction + wake trailing + tangential micro-vortex
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float inf = exp(-distM * distM * 1.25) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 tangent = normalize(vec3(-dirM.y, dirM.x, 0.22));
        vec3 mousePull = dirM * (inf * 0.36)
                       + tangent * (inf * (0.20 + length(uMouseVelLocal) * 0.14) * swirlSign)
                       + uMouseVelLocal * (inf * 0.36);

        // Organic rotational lag + curl wake when dragging org
        float angSpeed = length(uDragAngularVel);
        float indLag = 0.65 + fract(aSeed * 5.13) * 0.85;
        vec3 dragLag = cross(-uDragAngularVel, basePos) * (0.115 * aMobility * indLag * rm)
                     + curl * (min(angSpeed, 5.0) * 0.052 * rm);

        // Continuous wave burst + directional flow + spiral convergence
        vec4 burstRes = evalContinuousBurst(uActivationTime, aPhaseDelay, aSeed);
        float bDisp = burstRes.x * rm;
        float bGlow = burstRes.y * rm;
        float bSpiral = burstRes.z * rm;
        float bSpeed = burstRes.w * rm;
        float streamBias = smoothstep(0.42, 0.9, fract(aSeed * 13.7));
        vec3 spiralTangent = normalize(cross(uBurstFlowDir, aBurst + vec3(0.01, 0.0, 0.02)));
        vec3 burstOffset = aBurst * (1.8 * bDisp)
                         + uBurstFlowDir * (max(0.0, bDisp) * streamBias * 1.25)
                         + spiralTangent * (bSpiral * 0.52 * swirlSign)
                         + curl * (max(0.0, bDisp) * 0.28);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + mousePull + dragLag + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        // Screen-space velocity stretch (1.0..1.85 for surface active sparkles)
        vec3 localVel = mousePull * 1.8 + dragLag * 3.8 + (aBurst * bSpeed + spiralTangent * bSpiral) * 1.1;
        vec3 viewVel = mat3(modelViewMatrix) * localVel;
        float speed2D = length(viewVel.xy);
        vStretchDir = speed2D > 0.0015 ? normalize(vec2(viewVel.x, -viewVel.y)) : vec2(1.0, 0.0);
        vStretch = mix(1.0, 1.85, smoothstep(0.04, 0.82, speed2D) * rm);

        float freq = 1.45 + fract(aSeed * 9.7) * 1.9;
        float breath = 0.5 + 0.5 * sin(uTime * freq + p1);
        vPulse = mix(0.65, 1.05, rm * breath + uReducedMotion * 0.82) + inf * 0.55 + bGlow * 0.65;

        float dist = max(0.55, -mvPosition.z);
        float sizeComp = mix(1.0, sqrt(vStretch), 0.78);
        float pxSize = (aSize * sizeComp * mix(0.9, 1.32, clamp(vPulse, 0.0, 1.4)) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.6, 32.0);
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFocusLift;
      varying vec3 vColor;
      varying float vPulse;
      varying vec2 vStretchDir;
      varying float vStretch;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        vec2 dir = vStretchDir;
        vec2 perp = vec2(-dir.y, dir.x);
        float stretchNorm = clamp((vStretch - 1.0) / 1.5, 0.0, 1.0);
        vec2 ellipUv = vec2(dot(uv, dir) / vStretch, dot(uv, perp) * mix(1.0, 1.25, stretchNorm));
        float r2 = dot(ellipUv, ellipUv);
        if (r2 > 1.0) discard;

        float core = exp(-r2 * 4.0);
        float soft = smoothstep(1.0, 0.10, r2);
        vec3 col = mix(vColor * 1.24, vec3(0.98, 0.99, 1.0), core * 0.72);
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
      varying vec2 vStretchDir;
      varying float vStretch;

      ${SHARED_GLSL_DYNAMICS}

      void main() {
        vec3 basePos = mix(position, aTarget, uMorph);
        float rm = 1.0 - uReducedMotion;
        float p1 = aSeed * 6.2831853;
        float swirlSign = fract(aSeed * 7.1) > 0.5 ? 1.0 : -1.0;

        vec3 curl = smoothCurlNoise(basePos * 0.85, uTime * 0.72 + aSeed * 6.0);
        vec3 drift = curl * (aMotionAmp * 1.45 * rm);

        // Free outer stardust: fluid orbital vortex + viscous pull + curved wake
        vec3 toMouse = uMouseLocal - basePos;
        float distM = length(toMouse);
        float inf = exp(-distM * distM * 0.78) * uMouseActive * rm;
        vec3 dirM = distM > 0.001 ? normalize(toMouse) : vec3(0.0);
        vec3 swirl = normalize(vec3(-dirM.y, dirM.x, sin(p1 + uTime * 1.4) * 0.45));
        vec3 mouseForce = dirM * (inf * 0.68) + swirl * (inf * 0.54 * swirlSign) + uMouseVelLocal * (inf * 0.52);

        // Expressive outer-stardust rotational fling & fluid curl wake when dragging org
        float angSpeed = length(uDragAngularVel);
        float indLag = 0.6 + fract(aSeed * 9.31) * 0.95;
        vec3 dragLag = cross(-uDragAngularVel, basePos) * (0.20 * indLag * rm)
                     + curl * (min(angSpeed, 5.0) * 0.10 * rm);

        // Earliest wave release -> wide suspension -> curved spiral migration -> elastic settling
        vec4 burstRes = evalContinuousBurst(uActivationTime, aPhaseDelay, aSeed);
        float bDisp = burstRes.x * rm;
        float bGlow = burstRes.y * rm;
        float bSpiral = burstRes.z * rm;
        float bSpeed = burstRes.w * rm;
        float streamBias = smoothstep(0.32, 0.85, fract(aSeed * 17.9));
        vec3 spiralTangent = normalize(cross(uBurstFlowDir, aBurst + vec3(0.02, 0.01, 0.0)));
        vec3 burstOffset = aBurst * (2.5 * bDisp)
                         + uBurstFlowDir * (max(0.0, bDisp) * streamBias * 1.75)
                         + spiralTangent * (bSpiral * 0.68 * swirlSign)
                         + curl * (max(0.0, bDisp) * 0.42);

        vec4 mvPosition = modelViewMatrix * vec4(basePos + drift + mouseForce + dragLag + burstOffset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        // Free / fast-moving particles stretch up to 2.55x along screen-space velocity
        vec3 localVel = mouseForce * 1.65 + dragLag * 3.4 + (aBurst * bSpeed + spiralTangent * bSpiral) * 1.25;
        vec3 viewVel = mat3(modelViewMatrix) * localVel;
        float speed2D = length(viewVel.xy);
        vStretchDir = speed2D > 0.0015 ? normalize(vec2(viewVel.x, -viewVel.y)) : vec2(1.0, 0.0);
        vStretch = mix(1.0, 2.55, smoothstep(0.04, 0.90, speed2D) * rm);

        float shimmer = 0.74 + 0.26 * sin(uTime * (0.85 + fract(aSeed * 5.3)) + p1);
        float dist = max(0.55, -mvPosition.z);
        float sizeComp = mix(1.0, sqrt(vStretch), 0.78);
        float pxSize = (aSize * sizeComp * (1.0 + inf * 0.55 + bGlow * 0.35) * uScaleFactor) / dist;
        gl_PointSize = clamp(pxSize, 1.6, 36.0);

        vColor = aColor;
        vAlpha = clamp(aFade * mix(shimmer, 0.85, uReducedMotion) + inf * 0.42 + bGlow * 0.38, 0.0, 0.98);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFocusLift;
      varying vec3 vColor;
      varying float vAlpha;
      varying vec2 vStretchDir;
      varying float vStretch;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        vec2 dir = vStretchDir;
        vec2 perp = vec2(-dir.y, dir.x);
        float stretchNorm = clamp((vStretch - 1.0) / 1.6, 0.0, 1.0);
        vec2 ellipUv = vec2(dot(uv, dir) / vStretch, dot(uv, perp) * mix(1.0, 1.32, stretchNorm));
        float r2 = dot(ellipUv, ellipUv);
        if (r2 > 1.0) discard;

        float core = exp(-r2 * 3.5);
        float edge = smoothstep(1.0, 0.08, r2);
        vec3 col = mix(vColor * 1.18, vec3(0.96, 0.99, 1.0), core * 0.48);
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
