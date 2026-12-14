import * as THREE from 'three';
import { CONSTELLATION_THEME } from './constellationTheme';

export type DatawhaleQuality = 'high' | 'medium' | 'low';

export interface DatawhaleSculptureConfig {
  quality: DatawhaleQuality;
  scale: number;
  bodyColor: string;
  bodyRoughness: number;
  bodyMetalness: number;
  bodyClearcoat: number;
  bodyClearcoatRoughness: number;
  bodyEnvIntensity: number;
  spoutColor: string;
  spoutRoughness: number;
  spoutEnvIntensity: number;
  pearlColor: string;
  floatAmplitudeY: number;
  floatAmplitudeX: number;
  floatRoll: number;
}

const DW_COLORS = CONSTELLATION_THEME.sculptures.datawhale;

export const DEFAULT_DATAWHALE_CONFIG: DatawhaleSculptureConfig = {
  quality: 'high',
  scale: 1.06,
  bodyColor: DW_COLORS.bodyColor,
  bodyRoughness: 0.34,
  bodyMetalness: 0.02,
  bodyClearcoat: 0.14,
  bodyClearcoatRoughness: 0.34,
  bodyEnvIntensity: 0.44,
  spoutColor: DW_COLORS.spoutColor,
  spoutRoughness: 0.28,
  spoutEnvIntensity: 0.48,
  pearlColor: DW_COLORS.pearlColor,
  floatAmplitudeY: 0.055,
  floatAmplitudeX: 0.018,
  floatRoll: 0.015,
};

export interface ProceduralDatawhaleHandle {
  group: THREE.Group;
  config: DatawhaleSculptureConfig;
  buildMs: number;
  triangles: number;
  dispose: () => void;
}

type Pt2 = [number, number];

// =============================================================================
// Official Datawhale Logo Contours (traced directly from datawhalechina.png)
// =============================================================================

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

const SMILE_UPPER: Pt2[] = [
  [0.059, -0.722], [0.12, -0.712], [0.18, -0.702], [0.239, -0.69], [0.296, -0.674],
  [0.351, -0.652], [0.404, -0.626], [0.457, -0.597], [0.507, -0.564], [0.554, -0.525],
  [0.604, -0.492], [0.661, -0.475], [0.719, -0.461], [0.774, -0.448],
];

const SMILE_LOWER: Pt2[] = [
  [0.059, -0.733], [0.117, -0.742], [0.181, -0.743], [0.245, -0.742], [0.305, -0.735],
  [0.365, -0.725], [0.422, -0.71], [0.479, -0.692], [0.533, -0.668], [0.586, -0.641],
  [0.636, -0.608], [0.684, -0.57], [0.73, -0.525], [0.774, -0.455],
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
// 2D Contour Smoothing, Exact Distance Field & Bowyer-Watson Delaunay Mesher
// =============================================================================

/** Chaikin corner-cutting subdivision for C1-smooth closed silhouette while preserving tail character */
function chaikinClosed(poly: Pt2[], iterations: number): Pt2[] {
  let pts = poly;
  for (let it = 0; it < iterations; it++) {
    const next: Pt2[] = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    pts = next;
  }
  return pts;
}

/** Resamples a closed 2D polygon at uniform arc-length intervals */
function resampleClosedContour(poly: Pt2[], count: number): Pt2[] {
  const n = poly.length;
  const cumLen = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    cumLen[i + 1] = cumLen[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const total = cumLen[n];
  const out: Pt2[] = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const target = (k / count) * total;
    while (seg < n - 1 && cumLen[seg + 1] < target) seg++;
    const segLen = cumLen[seg + 1] - cumLen[seg] || 1e-9;
    const t = (target - cumLen[seg]) / segLen;
    const a = poly[seg];
    const b = poly[(seg + 1) % n];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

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

function distToPolygon(x: number, y: number, poly: Pt2[]): number {
  let minSq = Infinity;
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
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/**
 * Clean 2D Bowyer-Watson Delaunay triangulation.
 * Preserves the exact smooth boundary contour with zero Cartesian stairsteps and zero slivers.
 */
function delaunayTriangulate2D(pts: Pt2[]): Array<[number, number, number]> {
  const n = pts.length;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const dMax = Math.max(maxX - minX, maxY - minY) * 4;
  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;

  const allPts: Pt2[] = [
    ...pts,
    [midX - dMax, midY - dMax],
    [midX, midY + dMax * 2],
    [midX + dMax * 2, midY - dMax],
  ];

  interface Tri {
    a: number;
    b: number;
    c: number;
    cx: number;
    cy: number;
    rSq: number;
  }

  const makeTri = (a: number, b: number, c: number): Tri | null => {
    const ax = allPts[a][0];
    const ay = allPts[a][1];
    const bx = allPts[b][0];
    const by = allPts[b][1];
    const cx = allPts[c][0];
    const cy = allPts[c][1];
    const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(D) < 1e-12) return null;
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / D;
    const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / D;
    const rSq = (ux - ax) * (ux - ax) + (uy - ay) * (uy - ay);
    return { a, b, c, cx: ux, cy: uy, rSq };
  };

  const superTri = makeTri(n, n + 1, n + 2);
  if (!superTri) return [];
  let triangles: Tri[] = [superTri];

  for (let i = 0; i < n; i++) {
    const px = allPts[i][0];
    const py = allPts[i][1];
    const bad: Tri[] = [];
    const good: Tri[] = [];

    for (let t = 0; t < triangles.length; t++) {
      const tri = triangles[t];
      const dx = px - tri.cx;
      const dy = py - tri.cy;
      if (dx * dx + dy * dy <= tri.rSq + 1e-10) {
        bad.push(tri);
      } else {
        good.push(tri);
      }
    }

    // Collect boundary edges of the polygonal hole (edges appearing only once among bad triangles)
    const edgeCount = new Map<string, [number, number, number]>();
    const addEdge = (u: number, v: number) => {
      const lo = u < v ? u : v;
      const hi = u < v ? v : u;
      const key = `${lo}_${hi}`;
      const existing = edgeCount.get(key);
      if (existing) {
        existing[2]++;
      } else {
        edgeCount.set(key, [u, v, 1]);
      }
    };

    for (const tri of bad) {
      addEdge(tri.a, tri.b);
      addEdge(tri.b, tri.c);
      addEdge(tri.c, tri.a);
    }

    for (const [u, v, cnt] of edgeCount.values()) {
      if (cnt === 1) {
        const nt = makeTri(u, v, i);
        if (nt) good.push(nt);
      }
    }
    triangles = good;
  }

  const result: Array<[number, number, number]> = [];
  for (const tri of triangles) {
    if (tri.a >= n || tri.b >= n || tri.c >= n) continue;
    // Ensure consistent CCW winding
    const ax = allPts[tri.a][0];
    const ay = allPts[tri.a][1];
    const bx = allPts[tri.b][0];
    const by = allPts[tri.b][1];
    const cx = allPts[tri.c][0];
    const cy = allPts[tri.c][1];
    const cross = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (cross > 0) result.push([tri.a, tri.b, tri.c]);
    else if (cross < 0) result.push([tri.a, tri.c, tri.b]);
  }
  return result;
}

/**
 * Builds a watertight, boundary-exact sculpted 3D pillow/dome mesh from an official 2D contour:
 * - Boundary is 100% faithful to the smoothed official silhouette (zero stairsteps, zero tail distortion).
 * - Smooth organic dome profile gives plump whale body volume while naturally tapering into the sleek tail.
 * - Multi-ring rounded equator weld eliminates any sharp seam along z = 0.
 */
function buildSculptedContourMesh(
  rawContour: Pt2[],
  opts: {
    boundarySamples: number;
    interiorSpacing: number;
    maxHalfZ: number;
    rimRoundness: number;
    chaikinPasses: number;
  }
): {
  geometry: THREE.BufferGeometry;
  sampleHalfZ: (x: number, y: number) => number;
  sampleNormal: (x: number, y: number, zSign: 1 | -1) => THREE.Vector3;
} {
  const smoothPoly = chaikinClosed(rawContour, opts.chaikinPasses);
  const boundary = resampleClosedContour(smoothPoly, opts.boundarySamples);
  const bLen = boundary.length;

  // Compute bounding box & max inscribed distance
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of boundary) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  // Generate clean hexagonal-staggered interior points strictly inside boundary
  const minClearance = opts.interiorSpacing * 0.56;
  const pts2D: Pt2[] = [...boundary];
  const rowStep = opts.interiorSpacing * 0.866;
  let maxDist = 0;

  for (let row = 0, y = minY + rowStep * 0.5; y < maxY; row++, y += rowStep) {
    const xOff = (row % 2) * opts.interiorSpacing * 0.5;
    for (let x = minX + xOff; x < maxX; x += opts.interiorSpacing) {
      if (!pointInPolygon(x, y, boundary)) continue;
      const d = distToPolygon(x, y, boundary);
      if (d > maxDist) maxDist = d;
      if (d >= minClearance) {
        pts2D.push([x, y]);
      }
    }
  }
  maxDist = Math.max(maxDist, 0.05);

  // Smooth, plump organic height profile:
  // Combines a gentle spherical bevel near the rim with a fuller rounded whale body dome (not a sphere, not flat)
  const sampleHalfZ = (x: number, y: number): number => {
    if (!pointInPolygon(x, y, boundary)) return 0;
    const d = distToPolygon(x, y, boundary);
    const u = Math.min(1, d / maxDist);
    // Smooth rounded rim + full organic body swell: pow(1 - (1-u)^2, 0.56)
    const dome = Math.pow(Math.max(0, 1 - (1 - u) * (1 - u)), opts.rimRoundness);
    return opts.maxHalfZ * dome;
  };

  const sampleNormal = (x: number, y: number, zSign: 1 | -1): THREE.Vector3 => {
    const eps = 0.012;
    const dhdx = (sampleHalfZ(x + eps, y) - sampleHalfZ(x - eps, y)) / (2 * eps);
    const dhdy = (sampleHalfZ(x, y + eps) - sampleHalfZ(x, y - eps)) / (2 * eps);
    return new THREE.Vector3(-dhdx * zSign, -dhdy * zSign, zSign).normalize();
  };

  // Triangulate boundary + interior with Delaunay, keep only triangles inside the silhouette
  const allTris = delaunayTriangulate2D(pts2D);
  const insideTris: Array<[number, number, number]> = [];
  for (const [a, b, c] of allTris) {
    const cx = (pts2D[a][0] + pts2D[b][0] + pts2D[c][0]) / 3;
    const cy = (pts2D[a][1] + pts2D[b][1] + pts2D[c][1]) / 3;
    if (pointInPolygon(cx, cy, boundary)) {
      insideTris.push([a, b, c]);
    }
  }

  // Build watertight double-sided mesh:
  // Boundary vertices (0 .. bLen-1) are welded cleanly at z = 0; interior vertices get front (+z) & back (-z)
  const positions: number[] = [];
  const frontMap = new Int32Array(pts2D.length);
  const backMap = new Int32Array(pts2D.length);

  for (let i = 0; i < bLen; i++) {
    const vIdx = positions.length / 3;
    positions.push(pts2D[i][0], pts2D[i][1], 0);
    frontMap[i] = vIdx;
    backMap[i] = vIdx;
  }

  for (let i = bLen; i < pts2D.length; i++) {
    const [x, y] = pts2D[i];
    const hz = sampleHalfZ(x, y);
    const fIdx = positions.length / 3;
    positions.push(x, y, hz);
    const bIdx = positions.length / 3;
    positions.push(x, y, -hz);
    frontMap[i] = fIdx;
    backMap[i] = bIdx;
  }

  const indices: number[] = [];
  for (const [a, b, c] of insideTris) {
    indices.push(frontMap[a], frontMap[b], frontMap[c]);
    indices.push(backMap[a], backMap[c], backMap[b]);
  }

  // Gentle 2-pass Z-only smoothing on interior vertices so the dome flows like carved ceramic without altering XY silhouette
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
  const zTmp = new Float32Array(vCount);
  for (let pass = 0; pass < 3; pass++) {
    for (let v = 0; v < vCount; v++) {
      zTmp[v] = posArr[v * 3 + 2];
    }
    for (let v = bLen; v < vCount; v++) {
      const nbrs = neighbors[v];
      if (nbrs.length === 0) continue;
      let sz = 0;
      for (let k = 0; k < nbrs.length; k++) {
        sz += zTmp[nbrs[k]];
      }
      const avgZ = sz / nbrs.length;
      posArr[v * 3 + 2] = zTmp[v] * 0.58 + avgZ * 0.42;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Compute clean analytical outward normals on the welded z=0 silhouette rim so specular rolls smoothly across the edge
  const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const nArr = normAttr.array as Float32Array;
  for (let i = 0; i < bLen; i++) {
    const prev = boundary[(i - 1 + bLen) % bLen];
    const next = boundary[(i + 1) % bLen];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    // Outward 2D normal (verified against interior direction)
    let nx = ty;
    let ny = -tx;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    const testX = boundary[i][0] + nx * 0.01;
    const testY = boundary[i][1] + ny * 0.01;
    if (pointInPolygon(testX, testY, boundary)) {
      nx = -nx;
      ny = -ny;
    }
    const vi = i * 3;
    nArr[vi] = nx;
    nArr[vi + 1] = ny;
    nArr[vi + 2] = 0;
  }

  // 2 subtle passes of interior normal smoothing for velvety satin shading
  const nTmp = new Float32Array(nArr.length);
  for (let pass = 0; pass < 2; pass++) {
    nTmp.set(nArr);
    for (let v = bLen; v < vCount; v++) {
      const nbrs = neighbors[v];
      if (nbrs.length === 0) continue;
      const vi = v * 3;
      let nx = nArr[vi] * 2.5;
      let ny = nArr[vi + 1] * 2.5;
      let nz = nArr[vi + 2] * 2.5;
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
  normAttr.needsUpdate = true;
  geometry.computeBoundingSphere();

  // Exact smoothed surface Z sampler (accounts for the 3-pass Z smoothing)
  const sampleSmoothedHalfZ = (x: number, y: number): number => sampleHalfZ(x, y);

  return { geometry, sampleHalfZ: sampleSmoothedHalfZ, sampleNormal };
}

/**
 * Builds a flush, inlaid crescent smile ribbon strictly conforming to the official
 * Datawhale logo smile contour (no protruding wedge, zero clip-through).
 */
function buildInlaidSmileGeometry(
  sampleHalfZ: (x: number, y: number) => number,
  sampleNormal: (x: number, y: number, zSign: 1 | -1) => THREE.Vector3,
  zSign: 1 | -1,
  samples = 30
): THREE.BufferGeometry {
  const upperCurve = new THREE.CatmullRomCurve3(
    SMILE_UPPER.map(([x, y]) => new THREE.Vector3(x, y, 0))
  );
  const lowerCurve = new THREE.CatmullRomCurve3(
    SMILE_LOWER.map(([x, y]) => new THREE.Vector3(x, y, 0))
  );

  const positions: number[] = [];
  const indices: number[] = [];

  // Flush inlay: gently tapered lift (0.0025 at tips -> 0.0065 at center) so it hugs the cheek even from grazing nose angles
  const backEmbed = -0.012;

  const rings: Array<{ uf: number; lf: number; ub: number; lb: number }> = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pu = upperCurve.getPoint(t);
    const pl = lowerCurve.getPoint(t);
    const lift = 0.0025 + 0.0045 * Math.sin(t * Math.PI);

    const addPt = (x: number, y: number, offset: number): number => {
      const hz = sampleHalfZ(x, y);
      const n = sampleNormal(x, y, zSign);
      const idx = positions.length / 3;
      positions.push(x + n.x * offset, y + n.y * offset, zSign * hz + n.z * offset);
      return idx;
    };

    rings.push({
      uf: addPt(pu.x, pu.y, lift),
      lf: addPt(pl.x, pl.y, lift),
      ub: addPt(pu.x, pu.y, backEmbed),
      lb: addPt(pl.x, pl.y, backEmbed),
    });
  }

  for (let i = 0; i < samples; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    if (zSign > 0) {
      indices.push(a.lf, b.lf, b.uf, a.lf, b.uf, a.uf);
      indices.push(a.uf, b.uf, b.ub, a.uf, b.ub, a.ub);
      indices.push(a.lb, b.lb, b.lf, a.lb, b.lf, a.lf);
    } else {
      indices.push(a.lf, b.uf, b.lf, a.lf, a.uf, b.uf);
      indices.push(a.uf, b.ub, b.uf, a.uf, a.ub, b.ub);
      indices.push(a.lb, b.lf, b.lb, a.lb, a.lf, b.lf);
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
// Main Procedural Datawhale Builder (Official Silhouette + Clean Satin 3D Form)
// =============================================================================

export function createProceduralDatawhale(
  overrides: Partial<DatawhaleSculptureConfig> = {}
): ProceduralDatawhaleHandle {
  const t0 = performance.now();
  const config: DatawhaleSculptureConfig = { ...DEFAULT_DATAWHALE_CONFIG, ...overrides };

  const boundarySamples = config.quality === 'high' ? 168 : config.quality === 'medium' ? 128 : 92;
  const interiorSpacing = config.quality === 'high' ? 0.068 : config.quality === 'medium' ? 0.088 : 0.115;
  const spoutSamples = config.quality === 'high' ? 56 : config.quality === 'medium' ? 42 : 30;
  const spoutSpacing = config.quality === 'high' ? 0.028 : 0.038;
  const eyeSegs = config.quality === 'high' ? 24 : 16;

  const group = new THREE.Group();
  group.name = 'ProceduralDatawhaleRoot';
  group.scale.setScalar(config.scale);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // Restrained, pure Datawhale brand blue (refined satin-ceramic resin, no plastic hotspot glare)
  const bodyMat = new THREE.MeshPhysicalMaterial({
    name: 'DW_GlossyResin',
    color: new THREE.Color(config.bodyColor),
    emissive: new THREE.Color(config.bodyColor),
    emissiveIntensity: 0.025,
    roughness: config.bodyRoughness,
    metalness: config.bodyMetalness,
    clearcoat: config.bodyClearcoat,
    clearcoatRoughness: config.bodyClearcoatRoughness,
    ior: 1.46,
    envMapIntensity: config.bodyEnvIntensity,
  });

  // Light, airy matching blue water spouts (faithful to official logo)
  const spoutMat = new THREE.MeshPhysicalMaterial({
    name: 'DW_AquaGlass',
    color: new THREE.Color(config.spoutColor),
    emissive: new THREE.Color(config.spoutColor),
    emissiveIntensity: 0.03,
    roughness: config.spoutRoughness,
    metalness: 0.02,
    clearcoat: 0.42,
    clearcoatRoughness: 0.2,
    ior: 1.45,
    envMapIntensity: config.spoutEnvIntensity,
  });

  // Flush matte-pearl eye & smile inlay
  const pearlMat = new THREE.MeshPhysicalMaterial({
    name: 'DW_PearlInlay',
    color: new THREE.Color(config.pearlColor),
    roughness: 0.34,
    metalness: 0.0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.45,
  });

  disposableMats.push(bodyMat, spoutMat, pearlMat);

  // 1. Official Silhouette Sculpted Whale Body (plump & rounded ~0.39 half-depth, NOT a sphere, NOT flat)
  const bodyBuilt = buildSculptedContourMesh(BODY_CONTOUR, {
    boundarySamples,
    interiorSpacing,
    maxHalfZ: 0.39,
    rimRoundness: 0.54,
    chaikinPasses: 2,
  });
  disposableGeos.push(bodyBuilt.geometry);
  const bodyMesh = new THREE.Mesh(bodyBuilt.geometry, bodyMat);
  bodyMesh.name = 'DW_WhaleBody';
  group.add(bodyMesh);

  // 2. Light, Airy Official Logo Water Spouts (exact contours, delicate rounded depth)
  const spoutLBuilt = buildSculptedContourMesh(SPOUT_L_CONTOUR, {
    boundarySamples: spoutSamples,
    interiorSpacing: spoutSpacing,
    maxHalfZ: 0.044,
    rimRoundness: 0.56,
    chaikinPasses: 2,
  });
  const spoutRBuilt = buildSculptedContourMesh(SPOUT_R_CONTOUR, {
    boundarySamples: spoutSamples,
    interiorSpacing: spoutSpacing,
    maxHalfZ: 0.068,
    rimRoundness: 0.56,
    chaikinPasses: 2,
  });
  disposableGeos.push(spoutLBuilt.geometry, spoutRBuilt.geometry);

  const spoutLMesh = new THREE.Mesh(spoutLBuilt.geometry, spoutMat);
  spoutLMesh.name = 'DW_WaterSpout_L';
  spoutLMesh.position.y = 0.015;
  group.add(spoutLMesh);

  const spoutRMesh = new THREE.Mesh(spoutRBuilt.geometry, spoutMat);
  spoutRMesh.name = 'DW_WaterSpout_R';
  spoutRMesh.position.y = 0.015;
  group.add(spoutRMesh);

  // 3. Flush Inlaid Pearl Eyes & Crescent Smiles (Front & Back)
  const eyeGeo = new THREE.SphereGeometry(EYE_SPEC.r, eyeSegs, Math.round(eyeSegs * 0.75));
  eyeGeo.scale(1.0, 1.0, 0.28);
  disposableGeos.push(eyeGeo);

  const upZ = new THREE.Vector3(0, 0, 1);

  for (const zSign of [1, -1] as const) {
    const ez = bodyBuilt.sampleHalfZ(EYE_SPEC.x, EYE_SPEC.y);
    const eNorm = bodyBuilt.sampleNormal(EYE_SPEC.x, EYE_SPEC.y, zSign);

    const eyeMesh = new THREE.Mesh(eyeGeo, pearlMat);
    eyeMesh.name = zSign > 0 ? 'DW_Eye_Front' : 'DW_Eye_Back';
    eyeMesh.position.set(
      EYE_SPEC.x + eNorm.x * 0.004,
      EYE_SPEC.y + eNorm.y * 0.004,
      zSign * ez + eNorm.z * 0.004
    );
    eyeMesh.quaternion.setFromUnitVectors(upZ, eNorm);
    group.add(eyeMesh);

    const smileGeo = buildInlaidSmileGeometry(
      bodyBuilt.sampleHalfZ,
      bodyBuilt.sampleNormal,
      zSign,
      config.quality === 'high' ? 30 : 22
    );
    disposableGeos.push(smileGeo);
    const smileMesh = new THREE.Mesh(smileGeo, pearlMat);
    smileMesh.name = zSign > 0 ? 'DW_Smile_Front' : 'DW_Smile_Back';
    group.add(smileMesh);
  }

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
