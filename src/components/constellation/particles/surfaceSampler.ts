import * as THREE from 'three';

/** Reproducible Mulberry32 PRNG */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SampledSurfacePoint {
  position: THREE.Vector3;
  normal: THREE.Vector3;
}

/**
 * Area-weighted mesh surface sampler with 3D spatial-hash minimum spacing constraint
 * (fast Poisson-disk approximation) so particles form an even, airy bead shell with
 * clear micro-gaps and zero clumping or holes.
 */
export function sampleMeshSurfaceUniform(
  mesh: THREE.Mesh,
  targetCount: number,
  minSpacing: number,
  rand: () => number,
  maxAttemptMultiplier = 14
): SampledSurfacePoint[] {
  const geo = mesh.geometry;
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!posAttr) return [];

  let normAttr = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
  if (!normAttr) {
    geo.computeVertexNormals();
    normAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  }

  mesh.updateMatrix();
  const matrix = mesh.matrix;
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);

  const index = geo.getIndex();
  const triCount = index ? index.count / 3 : posAttr.count / 3;
  if (triCount <= 0) return [];

  // Build cumulative triangle area distribution
  const cdf = new Float64Array(triCount);
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();

  let totalArea = 0;
  for (let i = 0; i < triCount; i++) {
    const i0 = index ? index.getX(i * 3) : i * 3;
    const i1 = index ? index.getX(i * 3 + 1) : i * 3 + 1;
    const i2 = index ? index.getX(i * 3 + 2) : i * 3 + 2;

    vA.fromBufferAttribute(posAttr, i0).applyMatrix4(matrix);
    vB.fromBufferAttribute(posAttr, i1).applyMatrix4(matrix);
    vC.fromBufferAttribute(posAttr, i2).applyMatrix4(matrix);

    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    cross.crossVectors(e1, e2);
    totalArea += 0.5 * cross.length();
    cdf[i] = totalArea;
  }

  if (totalArea <= 1e-10) return [];

  // 3D spatial hash grid for O(1) minimum-spacing rejection
  const cellSize = Math.max(1e-4, minSpacing);
  const invCell = 1 / cellSize;
  const minDistSq = minSpacing * minSpacing;
  const grid = new Map<string, number[]>();
  const accepted: SampledSurfacePoint[] = [];

  const cellKey = (cx: number, cy: number, cz: number) => `${cx},${cy},${cz}`;

  const isFarEnough = (p: THREE.Vector3): boolean => {
    const cx = Math.floor(p.x * invCell);
    const cy = Math.floor(p.y * invCell);
    const cz = Math.floor(p.z * invCell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const bucket = grid.get(cellKey(cx + dx, cy + dy, cz + dz));
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const other = accepted[bucket[k]].position;
            const ddx = p.x - other.x;
            const ddy = p.y - other.y;
            const ddz = p.z - other.z;
            if (ddx * ddx + ddy * ddy + ddz * ddz < minDistSq) {
              return false;
            }
          }
        }
      }
    }
    return true;
  };

  const insertGrid = (p: THREE.Vector3, idx: number) => {
    const cx = Math.floor(p.x * invCell);
    const cy = Math.floor(p.y * invCell);
    const cz = Math.floor(p.z * invCell);
    const key = cellKey(cx, cy, cz);
    const bucket = grid.get(key);
    if (bucket) bucket.push(idx);
    else grid.set(key, [idx]);
  };

  const nA = new THREE.Vector3();
  const nB = new THREE.Vector3();
  const nC = new THREE.Vector3();

  const maxAttempts = Math.max(targetCount * maxAttemptMultiplier, targetCount + 200);

  for (let attempt = 0; attempt < maxAttempts && accepted.length < targetCount; attempt++) {
    // Binary search on area CDF
    const r = rand() * totalArea;
    let lo = 0;
    let hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }

    const i0 = index ? index.getX(lo * 3) : lo * 3;
    const i1 = index ? index.getX(lo * 3 + 1) : lo * 3 + 1;
    const i2 = index ? index.getX(lo * 3 + 2) : lo * 3 + 2;

    vA.fromBufferAttribute(posAttr, i0).applyMatrix4(matrix);
    vB.fromBufferAttribute(posAttr, i1).applyMatrix4(matrix);
    vC.fromBufferAttribute(posAttr, i2).applyMatrix4(matrix);

    // Uniform barycentric coordinates
    let u = rand();
    let v = rand();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const w = 1 - u - v;

    const px = vA.x * w + vB.x * u + vC.x * v;
    const py = vA.y * w + vB.y * u + vC.y * v;
    const pz = vA.z * w + vB.z * u + vC.z * v;
    const pos = new THREE.Vector3(px, py, pz);

    if (!isFarEnough(pos)) continue;

    nA.fromBufferAttribute(normAttr, i0).applyMatrix3(normalMatrix);
    nB.fromBufferAttribute(normAttr, i1).applyMatrix3(normalMatrix);
    nC.fromBufferAttribute(normAttr, i2).applyMatrix3(normalMatrix);
    const norm = new THREE.Vector3(
      nA.x * w + nB.x * u + nC.x * v,
      nA.y * w + nB.y * u + nC.y * v,
      nA.z * w + nB.z * u + nC.z * v
    ).normalize();

    const idx = accepted.length;
    accepted.push({ position: pos, normal: norm });
    insertGrid(pos, idx);
  }

  return accepted;
}
