import * as THREE from 'three';
import { CONSTELLATION_THEME } from './constellationTheme';

export type DatawhaleQuality = 'high' | 'medium' | 'low';

export interface DatawhaleSculptureConfig {
  quality: DatawhaleQuality;
  scale: number;
  spoutYOffset: number;
  bodyColor: string;
  bodyEmissive: string;
  bodyRoughness: number;
  bodyMetalness: number;
  bodyClearcoat: number;
  bodyClearcoatRoughness: number;
  bodyEnvIntensity: number;
  spoutColor: string;
  spoutEmissive: string;
  spoutRoughness: number;
  spoutEnvIntensity: number;
  pearlColor: string;
  chromeColor: string;
  floatAmplitudeY: number;
  floatAmplitudeX: number;
  floatRoll: number;
}

const DW_COLORS = CONSTELLATION_THEME.sculptures.datawhale;

export const DEFAULT_DATAWHALE_CONFIG: DatawhaleSculptureConfig = {
  quality: 'high',
  scale: 1.08,
  spoutYOffset: 0.045,
  bodyColor: DW_COLORS.bodyColor,
  bodyEmissive: DW_COLORS.bodyEmissive,
  bodyRoughness: 0.13,
  bodyMetalness: 0.04,
  bodyClearcoat: 0.88,
  bodyClearcoatRoughness: 0.055,
  bodyEnvIntensity: 0.96,
  spoutColor: DW_COLORS.spoutColor,
  spoutEmissive: DW_COLORS.spoutEmissive,
  spoutRoughness: 0.08,
  spoutEnvIntensity: 1.25,
  pearlColor: DW_COLORS.pearlColor,
  chromeColor: DW_COLORS.chromeColor,
  floatAmplitudeY: 0.068,
  floatAmplitudeX: 0.028,
  floatRoll: 0.024,
};

export interface ProceduralDatawhaleHandle {
  group: THREE.Group;
  config: DatawhaleSculptureConfig;
  buildMs: number;
  triangles: number;
  dispose: () => void;
}

type SdfFn = (x: number, y: number, z: number) => number;

// =============================================================================
// C2-Continuous Analytical 3D SDF Primitives (Zero Seams, Zero Faceting)
// =============================================================================

/** Cubic polynomial C2 smooth-minimum for seamless organic body-to-tail blending */
function sminCubic(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * h * k * (1 / 6);
}

/** Smooth ellipsoid SDF (exact on f = 0, C2 smooth everywhere) */
function sdEllipsoid(
  px: number,
  py: number,
  pz: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
): number {
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  const k0 = Math.hypot(dx / rx, dy / ry, dz / rz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
  return (k0 * (k0 - 1)) / k1;
}

/** Smoothly tapered 3D capsule segment with optional Z hydrodynamic flattening */
function sdTaperedCapsule(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r1: number,
  r2: number,
  zStretch = 1.0
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  const t =
    lenSq > 1e-8
      ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq))
      : 0;
  const qx = px - (ax + abx * t);
  const qy = py - (ay + aby * t);
  const qz = (pz - (az + abz * t)) * zStretch;
  // Smooth Hermite radius taper avoids sharp cone transitions
  const ts = t * t * (3 - 2 * t);
  const r = r1 + (r2 - r1) * ts;
  return Math.hypot(qx, qy, qz) - r;
}

/**
 * Exact C2-continuous 3D signed distance field of the Datawhale whale sculpture:
 * - Spherical-plump head & belly
 * - Smoothly curved, continuous tapering tail peduncle
 * - Iconic forked crescent tail flukes (left & upper lobes) fused via C2 smooth-min
 */
function whaleBodySDF(x: number, y: number, z: number): number {
  // 1. Main plump spherical whale body
  const dBody = sdEllipsoid(x, y, z, 0.25, -0.175, 0, 0.695, 0.648, 0.595);

  // 2. Sweeping lower-left body -> tail peduncle
  const dPed1 = sdTaperedCapsule(x, y, z, -0.06, -0.34, 0, -0.45, -0.345, 0, 0.365, 0.162, 1.05);
  const dPed2 = sdTaperedCapsule(x, y, z, -0.43, -0.34, 0, -0.655, -0.235, 0, 0.158, 0.088, 1.15);
  let d = sminCubic(dBody, dPed1, 0.24);
  d = sminCubic(d, dPed2, 0.16);

  // 3. Forked tail flukes (gentle hydrodynamic Z-flattening while keeping plump 3D volume)
  const dFlukeL1 = sdTaperedCapsule(x, y, z, -0.65, -0.235, 0, -0.81, -0.255, 0, 0.086, 0.068, 1.32);
  const dFlukeL2 = sdTaperedCapsule(x, y, z, -0.80, -0.255, 0, -0.955, -0.202, 0, 0.068, 0.036, 1.36);
  const dFlukeL = sminCubic(dFlukeL1, dFlukeL2, 0.065);

  const dFlukeU1 = sdTaperedCapsule(x, y, z, -0.65, -0.235, 0, -0.655, -0.105, 0, 0.086, 0.066, 1.32);
  const dFlukeU2 = sdTaperedCapsule(x, y, z, -0.655, -0.105, 0, -0.648, 0.032, 0, 0.066, 0.036, 1.36);
  const dFlukeU = sminCubic(dFlukeU1, dFlukeU2, 0.065);

  const dFlukes = sminCubic(dFlukeL, dFlukeU, 0.095);
  return sminCubic(d, dFlukes, 0.11);
}

/** Left translucent water spout teardrop SDF */
function spoutLeftSDF(x: number, y: number, z: number): number {
  const d1 = sdTaperedCapsule(x, y, z, 0.048, 0.692, 0, 0.125, 0.672, 0, 0.042, 0.046, 1.05);
  const d2 = sdTaperedCapsule(x, y, z, 0.122, 0.672, 0, 0.172, 0.59, 0, 0.044, 0.018, 1.08);
  return sminCubic(d1, d2, 0.045);
}

/** Right translucent water spout teardrop SDF */
function spoutRightSDF(x: number, y: number, z: number): number {
  const d1 = sdTaperedCapsule(x, y, z, 0.42, 0.772, 0, 0.315, 0.705, 0, 0.086, 0.072, 1.05);
  const d2 = sdTaperedCapsule(x, y, z, 0.315, 0.705, 0, 0.242, 0.545, 0, 0.07, 0.022, 1.08);
  return sminCubic(d1, d2, 0.065);
}

/** Exact analytical gradient of a C2 SDF via central difference */
function sdfGradient(
  sdf: SdfFn,
  x: number,
  y: number,
  z: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const e = 1e-4;
  const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
  const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
  const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
  return out.set(gx, gy, gz);
}

/**
 * Solves whaleBodySDF(x, y, z) = 0 along Z using Newton-Raphson for exact,
 * zero-clipping placement of surface-conforming eyes and smile.
 */
function solveWhaleSurfaceZ(x: number, y: number, zSign: 1 | -1): number {
  let z = zSign * 0.68;
  const e = 1e-4;
  for (let i = 0; i < 10; i++) {
    const f = whaleBodySDF(x, y, z);
    if (Math.abs(f) < 1e-5) break;
    const dfdz = (whaleBodySDF(x, y, z + e) - whaleBodySDF(x, y, z - e)) / (2 * e);
    if (Math.abs(dfdz) < 1e-5) break;
    z -= Math.max(-0.22, Math.min(0.22, f / dfdz));
  }
  return z;
}

// =============================================================================
// Watertight Surface Nets + Tangential Relaxation + Exact Newton Projection
// =============================================================================

const CUBE_EDGES: Array<[number, number]> = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

const CORNER_OFFSETS: Array<[number, number, number]> = [
  [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
  [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
];

function buildSmoothSurfaceNetsGeometry(
  sdf: SdfFn,
  bounds: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number },
  res: [number, number, number],
  relaxPasses: number
): THREE.BufferGeometry {
  const [nx, ny, nz] = res;
  const dx = (bounds.maxX - bounds.minX) / (nx - 1);
  const dy = (bounds.maxY - bounds.minY) / (ny - 1);
  const dz = (bounds.maxZ - bounds.minZ) / (nz - 1);

  const strideY = nx;
  const strideZ = nx * ny;
  const field = new Float32Array(nx * ny * nz);

  for (let iz = 0; iz < nz; iz++) {
    const z = bounds.minZ + iz * dz;
    for (let iy = 0; iy < ny; iy++) {
      const y = bounds.minY + iy * dy;
      const rowOffset = iz * strideZ + iy * strideY;
      for (let ix = 0; ix < nx; ix++) {
        field[rowOffset + ix] = sdf(bounds.minX + ix * dx, y, z);
      }
    }
  }

  const cnx = nx - 1;
  const cny = ny - 1;
  const cnz = nz - 1;
  const cStrideY = cnx;
  const cStrideZ = cnx * cny;
  const cellVert = new Int32Array(cnx * cny * cnz).fill(-1);
  const positions: number[] = [];

  const cornerVals = new Float32Array(8);

  // 1. Place 1 vertex per sign-changing cell at the centroid of its edge zero-crossings
  for (let iz = 0; iz < cnz; iz++) {
    for (let iy = 0; iy < cny; iy++) {
      for (let ix = 0; ix < cnx; ix++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const [ox, oy, oz] = CORNER_OFFSETS[c];
          const v = field[(iz + oz) * strideZ + (iy + oy) * strideY + (ix + ox)];
          cornerVals[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;

        let sx = 0;
        let sy = 0;
        let sz = 0;
        let count = 0;
        for (let e = 0; e < 12; e++) {
          const [c0, c1] = CUBE_EDGES[e];
          const v0 = cornerVals[c0];
          const v1 = cornerVals[c1];
          if ((v0 < 0) === (v1 < 0)) continue;
          const t = v0 / (v0 - v1);
          const [ox0, oy0, oz0] = CORNER_OFFSETS[c0];
          const [ox1, oy1, oz1] = CORNER_OFFSETS[c1];
          sx += ox0 + (ox1 - ox0) * t;
          sy += oy0 + (oy1 - oy0) * t;
          sz += oz0 + (oz1 - oz0) * t;
          count++;
        }

        if (count > 0) {
          const inv = 1 / count;
          const vIdx = positions.length / 3;
          positions.push(
            bounds.minX + (ix + sx * inv) * dx,
            bounds.minY + (iy + sy * inv) * dy,
            bounds.minZ + (iz + sz * inv) * dz
          );
          cellVert[iz * cStrideZ + iy * cStrideY + ix] = vIdx;
        }
      }
    }
  }

  // 2. Emit 1 watertight quad (2 triangles) for every sign-changing interior grid edge
  const indices: number[] = [];
  const emitQuad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) {
      indices.push(a, d, c, a, c, b);
    } else {
      indices.push(a, b, c, a, c, d);
    }
  };

  for (let iz = 1; iz < cnz; iz++) {
    for (let iy = 1; iy < cny; iy++) {
      for (let ix = 1; ix < cnx; ix++) {
        const v0 = field[iz * strideZ + iy * strideY + ix];
        const v0Neg = v0 < 0;

        // X-edge: (ix, iy, iz) -> (ix+1, iy, iz)
        const vxNeg = field[iz * strideZ + iy * strideY + (ix + 1)] < 0;
        if (v0Neg !== vxNeg) {
          emitQuad(
            cellVert[(iz - 1) * cStrideZ + (iy - 1) * cStrideY + ix],
            cellVert[(iz - 1) * cStrideZ + iy * cStrideY + ix],
            cellVert[iz * cStrideZ + iy * cStrideY + ix],
            cellVert[iz * cStrideZ + (iy - 1) * cStrideY + ix],
            vxNeg
          );
        }

        // Y-edge: (ix, iy, iz) -> (ix, iy+1, iz)
        const vyNeg = field[iz * strideZ + (iy + 1) * strideY + ix] < 0;
        if (v0Neg !== vyNeg) {
          emitQuad(
            cellVert[(iz - 1) * cStrideZ + iy * cStrideY + (ix - 1)],
            cellVert[iz * cStrideZ + iy * cStrideY + (ix - 1)],
            cellVert[iz * cStrideZ + iy * cStrideY + ix],
            cellVert[(iz - 1) * cStrideZ + iy * cStrideY + ix],
            vyNeg
          );
        }

        // Z-edge: (ix, iy, iz) -> (ix, iy, iz+1)
        const vzNeg = field[(iz + 1) * strideZ + iy * strideY + ix] < 0;
        if (v0Neg !== vzNeg) {
          emitQuad(
            cellVert[iz * cStrideZ + (iy - 1) * cStrideY + (ix - 1)],
            cellVert[iz * cStrideZ + (iy - 1) * cStrideY + ix],
            cellVert[iz * cStrideZ + iy * cStrideY + ix],
            cellVert[iz * cStrideZ + iy * cStrideY + (ix - 1)],
            vzNeg
          );
        }
      }
    }
  }

  // 3. Build vertex adjacency for tangential Laplacian relaxation
  const vCount = positions.length / 3;
  const neighbors: number[][] = Array.from({ length: vCount }, () => []);
  const addEdgePair = (u: number, v: number) => {
    if (!neighbors[u].includes(v)) neighbors[u].push(v);
    if (!neighbors[v].includes(u)) neighbors[v].push(u);
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    addEdgePair(a, b);
    addEdgePair(b, c);
    addEdgePair(c, a);
  }

  const posArr = new Float32Array(positions);
  const tmpArr = new Float32Array(positions.length);
  const grad = new THREE.Vector3();

  // Exact Newton projection onto f(p) = 0
  const projectOntoIsosurface = (steps: number) => {
    for (let v = 0; v < vCount; v++) {
      const vi = v * 3;
      let px = posArr[vi];
      let py = posArr[vi + 1];
      let pz = posArr[vi + 2];
      for (let s = 0; s < steps; s++) {
        const f = sdf(px, py, pz);
        if (Math.abs(f) < 1e-5) break;
        sdfGradient(sdf, px, py, pz, grad);
        const gLenSq = grad.lengthSq();
        if (gLenSq < 1e-10) break;
        // Central diff step factor: grad = 2*e * trueGrad
        const trueGradScale = 1 / (2e-4);
        const gx = grad.x * trueGradScale;
        const gy = grad.y * trueGradScale;
        const gz = grad.z * trueGradScale;
        const denom = gx * gx + gy * gy + gz * gz;
        if (denom < 1e-8) break;
        const step = Math.max(-0.08, Math.min(0.08, f / denom));
        px -= gx * step;
        py -= gy * step;
        pz -= gz * step;
      }
      posArr[vi] = px;
      posArr[vi + 1] = py;
      posArr[vi + 2] = pz;
    }
  };

  // Initial projection + tangential Laplacian relaxation passes (eliminates all slivers & grid bias)
  projectOntoIsosurface(2);
  for (let p = 0; p < relaxPasses; p++) {
    tmpArr.set(posArr);
    for (let v = 0; v < vCount; v++) {
      const nbrs = neighbors[v];
      if (nbrs.length === 0) continue;
      const vi = v * 3;
      const px = posArr[vi];
      const py = posArr[vi + 1];
      const pz = posArr[vi + 2];
      let ax = 0;
      let ay = 0;
      let az = 0;
      for (let k = 0; k < nbrs.length; k++) {
        const ni = nbrs[k] * 3;
        ax += posArr[ni];
        ay += posArr[ni + 1];
        az += posArr[ni + 2];
      }
      const inv = 1 / nbrs.length;
      const lx = ax * inv - px;
      const ly = ay * inv - py;
      const lz = az * inv - pz;

      // Project Laplacian displacement onto the exact tangent plane so volume never shrinks
      sdfGradient(sdf, px, py, pz, grad).normalize();
      const dot = lx * grad.x + ly * grad.y + lz * grad.z;
      const tx = lx - dot * grad.x;
      const ty = ly - dot * grad.y;
      const tz = lz - dot * grad.z;

      tmpArr[vi] = px + tx * 0.42;
      tmpArr[vi + 1] = py + ty * 0.42;
      tmpArr[vi + 2] = pz + tz * 0.42;
    }
    posArr.set(tmpArr);
    projectOntoIsosurface(2);
  }

  // 4. Assign exact analytical normals directly from normalize(grad(sdf)) -> zero specular banding!
  const normArr = new Float32Array(positions.length);
  for (let v = 0; v < vCount; v++) {
    const vi = v * 3;
    sdfGradient(sdf, posArr[vi], posArr[vi + 1], posArr[vi + 2], grad).normalize();
    normArr[vi] = grad.x;
    normArr[vi + 1] = grad.y;
    normArr[vi + 2] = grad.z;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// =============================================================================
// Exact Surface-Conforming Crescent Smile (Zero Clipping, Zero Floating)
// =============================================================================

function buildExactConformingSmileGeometry(zSign: 1 | -1, segments = 28): THREE.BufferGeometry {
  // Smooth cubic Bezier upper & lower lips matching the iconic Datawhale crescent smile
  const upperCurve = new THREE.CubicBezierCurve(
    new THREE.Vector2(0.06, -0.718),
    new THREE.Vector2(0.28, -0.688),
    new THREE.Vector2(0.52, -0.568),
    new THREE.Vector2(0.768, -0.448)
  );
  const lowerCurve = new THREE.CubicBezierCurve(
    new THREE.Vector2(0.06, -0.732),
    new THREE.Vector2(0.31, -0.746),
    new THREE.Vector2(0.58, -0.658),
    new THREE.Vector2(0.768, -0.462)
  );

  const positions: number[] = [];
  const indices: number[] = [];
  const grad = new THREE.Vector3();

  // Sample paired upper/lower stations; build both protruding front shell & embedded rear anchor
  const rings: Array<{ uIdxF: number; lIdxF: number; uIdxB: number; lIdxB: number }> = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pu = upperCurve.getPoint(t);
    const pl = lowerCurve.getPoint(t);

    // Taper protrusion cleanly at tips
    const tipFade = Math.sin(t * Math.PI);
    const protrude = 0.011 + 0.013 * tipFade;
    const embed = -0.018;

    const pushPt = (x: number, y: number, offset: number): number => {
      const z = solveWhaleSurfaceZ(x, y, zSign);
      sdfGradient(whaleBodySDF, x, y, z, grad).normalize();
      const idx = positions.length / 3;
      positions.push(x + grad.x * offset, y + grad.y * offset, z + grad.z * offset);
      return idx;
    };

    rings.push({
      uIdxF: pushPt(pu.x, pu.y, protrude),
      lIdxF: pushPt(pl.x, pl.y, protrude),
      uIdxB: pushPt(pu.x, pu.y, embed),
      lIdxB: pushPt(pl.x, pl.y, embed),
    });
  }

  for (let i = 0; i < segments; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    if (zSign > 0) {
      // Front face
      indices.push(a.lIdxF, b.lIdxF, b.uIdxF, a.lIdxF, b.uIdxF, a.uIdxF);
      // Upper bevel wall
      indices.push(a.uIdxF, b.uIdxF, b.uIdxB, a.uIdxF, b.uIdxB, a.uIdxB);
      // Lower bevel wall
      indices.push(a.lIdxB, b.lIdxB, b.lIdxF, a.lIdxB, b.lIdxF, a.lIdxF);
    } else {
      indices.push(a.lIdxF, b.uIdxF, b.lIdxF, a.lIdxF, a.uIdxF, b.uIdxF);
      indices.push(a.uIdxF, b.uIdxB, b.uIdxF, a.uIdxF, a.uIdxB, b.uIdxB);
      indices.push(a.lIdxB, b.lIdxF, b.lIdxB, a.lIdxB, a.lIdxF, b.lIdxF);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function countGroupTriangles(group: THREE.Object3D): number {
  let tris = 0;
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const g = obj.geometry;
      tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    }
  });
  return Math.round(tris);
}

// =============================================================================
// Main Procedural Datawhale Builder
// =============================================================================

export function createProceduralDatawhale(
  overrides: Partial<DatawhaleSculptureConfig> = {}
): ProceduralDatawhaleHandle {
  const t0 = performance.now();
  const config: DatawhaleSculptureConfig = { ...DEFAULT_DATAWHALE_CONFIG, ...overrides };

  const bodyRes: [number, number, number] =
    config.quality === 'high' ? [56, 44, 38] : config.quality === 'medium' ? [44, 34, 30] : [32, 26, 22];
  const spoutRes: [number, number, number] =
    config.quality === 'high' ? [20, 20, 16] : config.quality === 'medium' ? [16, 16, 14] : [12, 12, 10];
  const relaxPasses = config.quality === 'high' ? 4 : config.quality === 'medium' ? 3 : 2;
  const eyeSegs = config.quality === 'high' ? 24 : 16;

  const group = new THREE.Group();
  group.name = 'ProceduralDatawhaleRoot';
  group.scale.setScalar(config.scale);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // Shared calibrated PBR Materials (pure cobalt resin, zero milky washout)
  const bodyMat = new THREE.MeshPhysicalMaterial({
    name: 'DW_GlossyResin',
    color: new THREE.Color(config.bodyColor),
    emissive: new THREE.Color(config.bodyEmissive),
    emissiveIntensity: 0.04,
    roughness: config.bodyRoughness,
    metalness: config.bodyMetalness,
    clearcoat: config.bodyClearcoat,
    clearcoatRoughness: config.bodyClearcoatRoughness,
    ior: 1.52,
    envMapIntensity: config.bodyEnvIntensity,
  });

  const spoutMat = new THREE.MeshPhysicalMaterial({
    name: 'DW_AquaGlass',
    color: new THREE.Color(config.spoutColor),
    emissive: new THREE.Color(config.spoutEmissive),
    emissiveIntensity: 0.08,
    roughness: config.spoutRoughness,
    metalness: 0.02,
    clearcoat: 0.95,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.86,
    ior: 1.48,
    envMapIntensity: config.spoutEnvIntensity,
  });

  const pearlMat = new THREE.MeshPhysicalMaterial({
    name: 'DW_PearlInlay',
    color: new THREE.Color(config.pearlColor),
    roughness: 0.16,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.9,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    name: 'DW_ChromeAccent',
    color: new THREE.Color(config.chromeColor),
    metalness: 0.9,
    roughness: 0.16,
    envMapIntensity: 1.35,
  });

  disposableMats.push(bodyMat, spoutMat, pearlMat, chromeMat);

  // 1. Seamless Watertight Spherical Whale Body + Continuous Peduncle + Forked Flukes
  const bodyGeo = buildSmoothSurfaceNetsGeometry(
    whaleBodySDF,
    { minX: -1.08, maxX: 1.06, minY: -0.94, maxY: 0.58, minZ: -0.72, maxZ: 0.72 },
    bodyRes,
    relaxPasses
  );
  disposableGeos.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = 'DW_WhaleBody';
  group.add(bodyMesh);

  // 2. Smooth Glassy Water Spouts (same C2 SDF + Surface Nets pipeline)
  const spoutLGeo = buildSmoothSurfaceNetsGeometry(
    spoutLeftSDF,
    { minX: -0.05, maxX: 0.25, minY: 0.52, maxY: 0.79, minZ: -0.1, maxZ: 0.1 },
    spoutRes,
    3
  );
  const spoutRGeo = buildSmoothSurfaceNetsGeometry(
    spoutRightSDF,
    { minX: 0.18, maxX: 0.56, minY: 0.48, maxY: 0.92, minZ: -0.14, maxZ: 0.14 },
    spoutRes,
    3
  );
  disposableGeos.push(spoutLGeo, spoutRGeo);

  const spoutLMesh = new THREE.Mesh(spoutLGeo, spoutMat);
  spoutLMesh.name = 'DW_WaterSpout_L';
  spoutLMesh.position.y = config.spoutYOffset;
  group.add(spoutLMesh);

  const spoutRMesh = new THREE.Mesh(spoutRGeo, spoutMat);
  spoutRMesh.name = 'DW_WaterSpout_R';
  spoutRMesh.position.y = config.spoutYOffset;
  group.add(spoutRMesh);

  // 3. Exact Surface-Conforming Pearl Eyes & Crescent Smiles (Front & Back)
  const eyeGeo = new THREE.SphereGeometry(0.064, eyeSegs, Math.round(eyeSegs * 0.75));
  eyeGeo.scale(1.0, 1.0, 0.52);
  disposableGeos.push(eyeGeo);

  const upZ = new THREE.Vector3(0, 0, 1);
  const eyeNormal = new THREE.Vector3();
  const eyeX = 0.504;
  const eyeY = -0.295;

  for (const zSign of [1, -1] as const) {
    const ez = solveWhaleSurfaceZ(eyeX, eyeY, zSign);
    sdfGradient(whaleBodySDF, eyeX, eyeY, ez, eyeNormal).normalize();

    const eyeMesh = new THREE.Mesh(eyeGeo, pearlMat);
    eyeMesh.name = zSign > 0 ? 'DW_Eye_Front' : 'DW_Eye_Back';
    eyeMesh.position.set(
      eyeX + eyeNormal.x * 0.008,
      eyeY + eyeNormal.y * 0.008,
      ez + eyeNormal.z * 0.008
    );
    eyeMesh.quaternion.setFromUnitVectors(upZ, eyeNormal);
    group.add(eyeMesh);

    const smileGeo = buildExactConformingSmileGeometry(zSign, config.quality === 'high' ? 28 : 20);
    disposableGeos.push(smileGeo);
    const smileMesh = new THREE.Mesh(smileGeo, pearlMat);
    smileMesh.name = zSign > 0 ? 'DW_Smile_Front' : 'DW_Smile_Back';
    group.add(smileMesh);
  }

  // 4. Micro Polished-Chrome Spray Beads (shared unit sphere geometry)
  const beadUnitGeo = new THREE.SphereGeometry(1, 14, 12);
  disposableGeos.push(beadUnitGeo);

  const beadSpecs: Array<{ pos: [number, number, number]; r: number }> = [
    { pos: [-0.075, 0.805 + config.spoutYOffset, 0.025], r: 0.023 },
    { pos: [0.435, 0.815 + config.spoutYOffset, 0.04], r: 0.026 },
  ];
  beadSpecs.forEach((b, i) => {
    const mesh = new THREE.Mesh(beadUnitGeo, chromeMat);
    mesh.name = `DW_SprayBead_${i}`;
    mesh.position.set(...b.pos);
    mesh.scale.setScalar(b.r);
    group.add(mesh);
  });

  const buildMs = Number((performance.now() - t0).toFixed(2));
  const triangles = countGroupTriangles(group);

  return {
    group,
    config,
    buildMs,
    triangles,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
