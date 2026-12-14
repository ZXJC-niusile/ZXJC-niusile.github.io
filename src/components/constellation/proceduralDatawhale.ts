import * as THREE from 'three';

export type DatawhaleQuality = 'high' | 'medium' | 'low';

export interface DatawhaleSculptureConfig {
  quality: DatawhaleQuality;
  scale: number;
  thicknessRatio: number;
  spoutThicknessRatio: number;
  spoutYOffset: number;
  bodyColor: string;
  bodyRoughness: number;
  bodyMetalness: number;
  bodyClearcoat: number;
  bodyClearcoatRoughness: number;
  bodyTransmission: number;
  bodyEnvIntensity: number;
  spoutColor: string;
  spoutRoughness: number;
  spoutTransmission: number;
  spoutEnvIntensity: number;
  pearlColor: string;
  chromeColor: string;
  floatAmplitudeY: number;
  floatAmplitudeX: number;
  floatRoll: number;
}

export const DEFAULT_DATAWHALE_CONFIG: DatawhaleSculptureConfig = {
  quality: 'high',
  scale: 1.08,
  thicknessRatio: 0.90,
  spoutThicknessRatio: 0.94,
  spoutYOffset: 0.045,
  bodyColor: '#1d62c8',
  bodyRoughness: 0.095,
  bodyMetalness: 0.04,
  bodyClearcoat: 1.0,
  bodyClearcoatRoughness: 0.028,
  bodyTransmission: 0.0,
  bodyEnvIntensity: 1.5,
  spoutColor: '#48c6f4',
  spoutRoughness: 0.045,
  spoutTransmission: 0.72,
  spoutEnvIntensity: 1.8,
  pearlColor: '#f8fbff',
  chromeColor: '#dbe8f8',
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

type Pt2 = [number, number];

// Normalized official Datawhale whale silhouette & features (pure TypeScript math, zero network fetch)
const BODY_CONTOUR: Pt2[] = [
  [0.239, 0.47], [0.342, 0.475], [0.439, 0.458], [0.537, 0.441], [0.624, 0.399],
  [0.707, 0.347], [0.781, 0.273], [0.843, 0.195], [0.887, 0.108], [0.92, 0.018],
  [0.945, -0.076], [0.953, -0.177], [0.953, -0.282], [0.928, -0.376], [0.886, -0.463],
  [0.83, -0.544], [0.759, -0.614], [0.68, -0.676], [0.597, -0.726], [0.51, -0.768],
  [0.42, -0.802], [0.322, -0.819], [0.221, -0.827], [0.119, -0.821], [0.021, -0.806],
  [-0.071, -0.777], [-0.159, -0.736], [-0.245, -0.692], [-0.326, -0.636], [-0.405, -0.574],
  [-0.481, -0.506], [-0.555, -0.432], [-0.623, -0.356], [-0.702, -0.307], [-0.803, -0.315],
  [-0.893, -0.281], [-0.961, -0.209], [-0.868, -0.181], [-0.771, -0.181], [-0.718, -0.126],
  [-0.704, -0.028], [-0.651, 0.042], [-0.592, -0.033], [-0.575, -0.13], [-0.564, -0.23],
  [-0.474, -0.248], [-0.433, -0.163], [-0.402, -0.071], [-0.364, 0.018], [-0.32, 0.104],
  [-0.264, 0.185], [-0.196, 0.262], [-0.121, 0.332], [-0.037, 0.382], [0.05, 0.424],
  [0.143, 0.45],
];

const SMILE_CONTOUR: Pt2[] = [
  [0.777, -0.445], [0.769, -0.478], [0.73, -0.526], [0.684, -0.571], [0.636, -0.609],
  [0.586, -0.642], [0.533, -0.668], [0.479, -0.693], [0.422, -0.71], [0.365, -0.726],
  [0.305, -0.735], [0.245, -0.743], [0.181, -0.743], [0.117, -0.743], [0.056, -0.735],
  [0.059, -0.718], [0.12, -0.71], [0.18, -0.701], [0.239, -0.689], [0.296, -0.674],
  [0.351, -0.651], [0.404, -0.626], [0.457, -0.597], [0.507, -0.564], [0.554, -0.525],
  [0.604, -0.492], [0.661, -0.475], [0.719, -0.461],
];

const SPOUT_L_CONTOUR: Pt2[] = [
  [0.038, 0.722], [0.064, 0.726], [0.092, 0.726], [0.117, 0.719], [0.139, 0.705],
  [0.152, 0.683], [0.164, 0.66], [0.172, 0.636], [0.172, 0.608], [0.172, 0.58],
  [0.153, 0.59], [0.139, 0.613], [0.117, 0.626], [0.095, 0.64], [0.071, 0.651],
  [0.047, 0.659], [0.026, 0.675], [0.021, 0.701],
];

const SPOUT_R_CONTOUR: Pt2[] = [
  [0.382, 0.831], [0.425, 0.836], [0.466, 0.827], [0.493, 0.796], [0.499, 0.755],
  [0.479, 0.718], [0.453, 0.684], [0.419, 0.659], [0.382, 0.642], [0.344, 0.625],
  [0.31, 0.6], [0.276, 0.574], [0.251, 0.54], [0.231, 0.512], [0.231, 0.557],
  [0.231, 0.602], [0.231, 0.646], [0.239, 0.687], [0.256, 0.725], [0.278, 0.761],
  [0.309, 0.792], [0.343, 0.818],
];

const EYE_SPEC = { x: 0.504, y: -0.301, r: 0.062 };

// =============================================================================
// Analytical 2D Geometry & Exact Spherical Heightfield Helpers
// =============================================================================

function pointInPolygon(x: number, y: number, poly: Pt2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function closestPointOnPolygon(x: number, y: number, poly: Pt2[]): { dist: number; cx: number; cy: number } {
  let minDistSq = Infinity;
  let bestX = x;
  let bestY = y;

  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0];
    const ay = poly[j][1];
    const bx = poly[i][0];
    const by = poly[i][1];
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    const t = lenSq > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * abx + (y - ay) * aby) / lenSq)) : 0;
    const px = ax + abx * t;
    const py = ay + aby * t;
    const dSq = (x - px) * (x - px) + (y - py) * (y - py);
    if (dSq < minDistSq) {
      minDistSq = dSq;
      bestX = px;
      bestY = py;
    }
  }
  return { dist: Math.sqrt(minDistSq), cx: bestX, cy: bestY };
}

interface SphericalHeightfield {
  geometry: THREE.BufferGeometry;
  sampleHalfZ: (x: number, y: number) => number;
  sampleNormal: (x: number, y: number, zSign: 1 | -1) => THREE.Vector3;
}

/**
 * Builds a watertight, volume-preserving spherical 3D BufferGeometry directly from a 2D
 * closed contour using exact analytical Euclidean distance -> spherical dome profile:
 *   z(x, y) = +- R * sqrt(1 - (1 - d_norm)^2)
 * Perimeter vertices snap directly onto the smooth contour at z=0 so front & back shells
 * weld seamlessly with zero pancake rim and zero pixel-staircase artifacts.
 */
function buildSphericalGeometryFromContour(
  contour: Pt2[],
  gridRes: number,
  thicknessRatio: number,
  taubinPasses: number
): SphericalHeightfield {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [px, py] of contour) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }

  const pad = Math.max(maxX - minX, maxY - minY) * 0.04;
  minX -= pad;
  maxX += pad;
  minY -= pad;
  maxY += pad;

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const cols = gridRes;
  const rows = Math.max(12, Math.round(gridRes * (spanY / spanX)));
  const dx = spanX / (cols - 1);
  const dy = spanY / (rows - 1);

  const inside = new Uint8Array(rows * cols);
  const distGrid = new Float32Array(rows * cols);
  const snapX = new Float32Array(rows * cols);
  const snapY = new Float32Array(rows * cols);
  let maxDist = 0;

  for (let r = 0; r < rows; r++) {
    const y = minY + r * dy;
    for (let c = 0; c < cols; c++) {
      const x = minX + c * dx;
      const idx = r * cols + c;
      if (pointInPolygon(x, y, contour)) {
        inside[idx] = 1;
        const cp = closestPointOnPolygon(x, y, contour);
        distGrid[idx] = cp.dist;
        snapX[idx] = cp.cx;
        snapY[idx] = cp.cy;
        if (cp.dist > maxDist) maxDist = cp.dist;
      }
    }
  }

  const radiusZ = Math.max(1e-4, maxDist * thicknessRatio);

  const sampleHalfZ = (x: number, y: number): number => {
    if (!pointInPolygon(x, y, contour)) return 0;
    const { dist } = closestPointOnPolygon(x, y, contour);
    const dn = Math.min(1, dist / Math.max(1e-5, maxDist));
    return radiusZ * Math.sqrt(Math.max(0, 1 - (1 - dn) * (1 - dn)));
  };

  const sampleNormal = (x: number, y: number, zSign: 1 | -1): THREE.Vector3 => {
    const eps = 0.015;
    const dhdx = (sampleHalfZ(x + eps, y) - sampleHalfZ(x - eps, y)) / (2 * eps);
    const dhdy = (sampleHalfZ(x, y + eps) - sampleHalfZ(x, y - eps)) / (2 * eps);
    return new THREE.Vector3(-dhdx * zSign, -dhdy * zSign, zSign).normalize();
  };

  // Mark boundary cells (inside cells touching at least one outside 8-neighbor)
  const isBoundary = new Uint8Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (!inside[idx]) continue;
      let touchesOut = false;
      for (let dr = -1; dr <= 1 && !touchesOut; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || !inside[nr * cols + nc]) {
            touchesOut = true;
            break;
          }
        }
      }
      if (touchesOut) isBoundary[idx] = 1;
    }
  }

  // Allocate vertices: boundary cells share ONE welded z=0 vertex; interior cells get front (+z) & back (-z)
  const frontIdx = new Int32Array(rows * cols).fill(-1);
  const backIdx = new Int32Array(rows * cols).fill(-1);
  const positions: number[] = [];
  const isRimVert: boolean[] = [];

  for (let r = 0; r < rows; r++) {
    const y = minY + r * dy;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (!inside[idx]) continue;
      if (isBoundary[idx]) {
        const vId = positions.length / 3;
        // Snap rim cleanly onto the exact smooth polygon contour at z = 0
        positions.push(snapX[idx], snapY[idx], 0);
        isRimVert.push(true);
        frontIdx[idx] = vId;
        backIdx[idx] = vId;
      } else {
        const dn = Math.min(1, distGrid[idx] / Math.max(1e-5, maxDist));
        const hz = radiusZ * Math.sqrt(Math.max(0, 1 - (1 - dn) * (1 - dn)));
        const fId = positions.length / 3;
        positions.push(minX + c * dx, y, hz);
        isRimVert.push(false);
        const bId = positions.length / 3;
        positions.push(minX + c * dx, y, -hz);
        isRimVert.push(false);
        frontIdx[idx] = fId;
        backIdx[idx] = bId;
      }
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i00 = r * cols + c;
      const i10 = i00 + 1;
      const i01 = i00 + cols;
      const i11 = i01 + 1;

      const f00 = frontIdx[i00];
      const f10 = frontIdx[i10];
      const f01 = frontIdx[i01];
      const f11 = frontIdx[i11];
      const b00 = backIdx[i00];
      const b10 = backIdx[i10];
      const b01 = backIdx[i01];
      const b11 = backIdx[i11];

      const validCount =
        (f00 >= 0 ? 1 : 0) + (f10 >= 0 ? 1 : 0) + (f01 >= 0 ? 1 : 0) + (f11 >= 0 ? 1 : 0);

      if (validCount === 4) {
        indices.push(f00, f10, f11, f00, f11, f01);
        indices.push(b00, b11, b10, b00, b01, b11);
      } else if (validCount === 3) {
        // Fill corner triangles smoothly along curved contour
        if (f00 < 0) {
          indices.push(f10, f11, f01);
          indices.push(b10, b01, b11);
        } else if (f10 < 0) {
          indices.push(f00, f11, f01);
          indices.push(b00, b01, b11);
        } else if (f01 < 0) {
          indices.push(f00, f10, f11);
          indices.push(b00, b11, b10);
        } else {
          indices.push(f00, f10, f01);
          indices.push(b00, b01, b10);
        }
      }
    }
  }

  // Fast Taubin volume-preserving mesh smoothing (eliminates any grid faceting while keeping spherical volume)
  const vCount = positions.length / 3;
  const neighbors: number[][] = Array.from({ length: vCount }, () => []);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    neighbors[a].push(b, c);
    neighbors[b].push(a, c);
    neighbors[c].push(a, b);
  }

  const posArr = new Float32Array(positions);
  const tmpArr = new Float32Array(positions.length);

  const smoothStep = (factor: number) => {
    tmpArr.set(posArr);
    for (let v = 0; v < vCount; v++) {
      const nbrs = neighbors[v];
      if (nbrs.length === 0) continue;
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (let k = 0; k < nbrs.length; k++) {
        const ni = nbrs[k] * 3;
        sx += posArr[ni];
        sy += posArr[ni + 1];
        sz += posArr[ni + 2];
      }
      const inv = 1 / nbrs.length;
      const vi = v * 3;
      if (isRimVert[v]) {
        // Keep rim anchored on silhouette plane (z = 0) with smooth tangential flow
        tmpArr[vi] = posArr[vi] + (sx * inv - posArr[vi]) * (factor * 0.42);
        tmpArr[vi + 1] = posArr[vi + 1] + (sy * inv - posArr[vi + 1]) * (factor * 0.42);
        tmpArr[vi + 2] = 0;
      } else {
        tmpArr[vi] = posArr[vi] + (sx * inv - posArr[vi]) * factor;
        tmpArr[vi + 1] = posArr[vi + 1] + (sy * inv - posArr[vi + 1]) * factor;
        tmpArr[vi + 2] = posArr[vi + 2] + (sz * inv - posArr[vi + 2]) * factor;
      }
    }
    posArr.set(tmpArr);
  };

  for (let p = 0; p < taubinPasses; p++) {
    smoothStep(0.48);
    smoothStep(-0.44);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // 2 passes of neighbor-normal averaging for liquid-gloss clearcoat highlight flow across rim
  const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const nArr = new Float32Array(normAttr.array as Float32Array);
  const nTmp = new Float32Array(nArr.length);
  for (let pass = 0; pass < 2; pass++) {
    nTmp.set(nArr);
    for (let v = 0; v < vCount; v++) {
      const nbrs = neighbors[v];
      if (nbrs.length === 0) continue;
      const vi = v * 3;
      let nx = nArr[vi] * 2;
      let ny = nArr[vi + 1] * 2;
      let nz = nArr[vi + 2] * 2;
      for (let k = 0; k < nbrs.length; k++) {
        const ni = nbrs[k] * 3;
        nx += nArr[ni];
        ny += nArr[ni + 1];
        nz += nArr[ni + 2];
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      nTmp[vi] = nx / len;
      nTmp[vi + 1] = ny / len;
      nTmp[vi + 2] = nz / len;
    }
    nArr.set(nTmp);
  }
  normAttr.array.set(nArr);
  normAttr.needsUpdate = true;
  geometry.computeBoundingSphere();

  return { geometry, sampleHalfZ, sampleNormal };
}

/**
 * Builds a smooth surface-conforming crescent smile BufferGeometry hugging the whale's
 * curved spherical belly on either front (+1) or back (-1) side.
 */
function buildConformingSmileGeometry(
  contour: Pt2[],
  sampleHalfZ: (x: number, y: number) => number,
  zSign: 1 | -1,
  protrude = 0.026,
  depth = 0.042
): THREE.BufferGeometry {
  const vec2s = contour.map(([x, y]) => new THREE.Vector2(x, y));
  const tris = THREE.ShapeUtils.triangulateShape(vec2s, []);

  const n = contour.length;
  const pos: number[] = [];

  // Outer surface ring (0..n-1) + Inner embedded ring (n..2n-1)
  for (let i = 0; i < n; i++) {
    const [x, y] = contour[i];
    const hz = sampleHalfZ(x, y);
    pos.push(x, y, zSign * (hz + protrude));
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = contour[i];
    const hz = sampleHalfZ(x, y);
    pos.push(x, y, zSign * Math.max(0, hz - depth));
  }

  const idx: number[] = [];
  // Outer face
  for (const [a, b, c] of tris) {
    if (zSign > 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  }
  // Smooth perimeter bevel skirt so smile has crisp sculptural thickness
  for (let i = 0; i < n; i++) {
    const nxt = (i + 1) % n;
    const o0 = i;
    const o1 = nxt;
    const i0 = n + i;
    const i1 = n + nxt;
    if (zSign > 0) {
      idx.push(o0, i0, i1, o0, i1, o1);
    } else {
      idx.push(o0, i1, i0, o0, o1, i1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// =============================================================================
// Public Factory — Builds Complete Configurable Procedural Datawhale Sculpture
// =============================================================================

export function createProceduralDatawhale(
  overrides: Partial<DatawhaleSculptureConfig> = {}
): ProceduralDatawhaleHandle {
  const t0 = performance.now();
  const config: DatawhaleSculptureConfig = { ...DEFAULT_DATAWHALE_CONFIG, ...overrides };

  const bodyGrid = config.quality === 'high' ? 76 : config.quality === 'medium' ? 58 : 44;
  const spoutGrid = config.quality === 'high' ? 32 : config.quality === 'medium' ? 24 : 18;
  const eyeSegs = config.quality === 'high' ? 24 : 16;

  const group = new THREE.Group();
  group.name = 'ProceduralDatawhaleRoot';
  group.scale.setScalar(config.scale);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Shared Reusable PBR Materials
  const matBody = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Datawhale_GlossyResin',
    color: new THREE.Color(config.bodyColor),
    emissive: new THREE.Color('#1d4ed8'),
    emissiveIntensity: 0.03,
    roughness: config.bodyRoughness,
    metalness: config.bodyMetalness,
    clearcoat: config.bodyClearcoat,
    clearcoatRoughness: config.bodyClearcoatRoughness,
    transmission: config.quality === 'low' ? 0 : config.bodyTransmission,
    thickness: 0.55,
    ior: 1.54,
    envMapIntensity: config.bodyEnvIntensity,
  });

  const matSpout = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Datawhale_AquaGlass',
    color: new THREE.Color(config.spoutColor),
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.08,
    roughness: config.spoutRoughness,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transmission: config.quality === 'high' ? config.spoutTransmission : 0,
    transparent: config.quality !== 'high',
    opacity: config.quality === 'high' ? 1.0 : 0.78,
    thickness: 0.42,
    ior: 1.48,
    envMapIntensity: config.spoutEnvIntensity,
  });

  const matPearl = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Datawhale_PearlInlay',
    color: new THREE.Color(config.pearlColor),
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 0.95,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.3,
  });

  const matChrome = new THREE.MeshStandardMaterial({
    name: 'Mat_Datawhale_ChromeAccent',
    color: new THREE.Color(config.chromeColor),
    roughness: 0.16,
    metalness: 0.92,
    envMapIntensity: 1.75,
  });

  materials.push(matBody, matSpout, matPearl, matChrome);

  // 1. Organic Spherical Whale Body + Continuous Sculpted Tail
  const bodyField = buildSphericalGeometryFromContour(
    BODY_CONTOUR,
    bodyGrid,
    config.thicknessRatio,
    7
  );
  geometries.push(bodyField.geometry);
  const bodyMesh = new THREE.Mesh(bodyField.geometry, matBody);
  bodyMesh.name = 'ProceduralDatawhale_Body';
  group.add(bodyMesh);

  // 2. Surface-Conforming Crescent Smile on Both Sides
  for (const zSign of [1, -1] as const) {
    const smileGeo = buildConformingSmileGeometry(SMILE_CONTOUR, bodyField.sampleHalfZ, zSign);
    geometries.push(smileGeo);
    const smileMesh = new THREE.Mesh(smileGeo, matPearl);
    smileMesh.name = `ProceduralDatawhale_Smile_${zSign > 0 ? 'Front' : 'Back'}`;
    group.add(smileMesh);
  }

  // 3. Surface-Conforming Pearl Eye Cabochons + Brushed Platinum Micro-Bezels (Shared Geometries!)
  const eyeGeo = new THREE.SphereGeometry(EYE_SPEC.r, eyeSegs, Math.round(eyeSegs * 0.75));
  eyeGeo.scale(1, 1, 0.62);
  const bezelGeo = new THREE.TorusGeometry(EYE_SPEC.r * 1.04, 0.01, 10, eyeSegs);
  geometries.push(eyeGeo, bezelGeo);

  const eyeHz = bodyField.sampleHalfZ(EYE_SPEC.x, EYE_SPEC.y);
  const upZ = new THREE.Vector3(0, 0, 1);

  for (const zSign of [1, -1] as const) {
    const nVec = bodyField.sampleNormal(EYE_SPEC.x, EYE_SPEC.y, zSign);
    const qAlign = new THREE.Quaternion().setFromUnitVectors(upZ, nVec);
    const basePos = new THREE.Vector3(EYE_SPEC.x, EYE_SPEC.y, zSign * eyeHz);

    const eyeMesh = new THREE.Mesh(eyeGeo, matPearl);
    eyeMesh.position.copy(basePos).addScaledVector(nVec, 0.008);
    eyeMesh.quaternion.copy(qAlign);
    group.add(eyeMesh);

    const bezelMesh = new THREE.Mesh(bezelGeo, matChrome);
    bezelMesh.position.copy(basePos).addScaledVector(nVec, 0.004);
    bezelMesh.quaternion.copy(qAlign);
    group.add(bezelMesh);
  }

  // 4. Independent Translucent Curved Water Spout Droplets
  const spoutLField = buildSphericalGeometryFromContour(
    SPOUT_L_CONTOUR,
    spoutGrid,
    config.spoutThicknessRatio,
    3
  );
  const spoutRField = buildSphericalGeometryFromContour(
    SPOUT_R_CONTOUR,
    spoutGrid,
    config.spoutThicknessRatio,
    3
  );
  geometries.push(spoutLField.geometry, spoutRField.geometry);

  const spoutL = new THREE.Mesh(spoutLField.geometry, matSpout);
  spoutL.name = 'ProceduralDatawhale_SpoutL';
  spoutL.position.set(0, config.spoutYOffset, -0.04);
  group.add(spoutL);

  const spoutR = new THREE.Mesh(spoutRField.geometry, matSpout);
  spoutR.name = 'ProceduralDatawhale_SpoutR';
  spoutR.position.set(0, config.spoutYOffset, 0.045);
  group.add(spoutR);

  // 5. Two Delicate Brushed-Chrome Zero-Gravity Micro-Droplets (Shared Geometry)
  const microGeo = new THREE.SphereGeometry(1, 14, 10);
  geometries.push(microGeo);

  const microA = new THREE.Mesh(microGeo, matChrome);
  microA.position.set(0.42, 0.84, 0.14);
  microA.scale.setScalar(0.034);
  group.add(microA);

  const microB = new THREE.Mesh(microGeo, matChrome);
  microB.position.set(-0.08, 0.90, -0.11);
  microB.scale.setScalar(0.024);
  group.add(microB);

  // Compute exact triangle count
  let triangles = 0;
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const g = obj.geometry;
      triangles += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    }
  });

  const buildMs = Number((performance.now() - t0).toFixed(2));

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { group, config, buildMs, triangles: Math.round(triangles), dispose };
}
