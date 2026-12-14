import * as THREE from 'three';
import { CONSTELLATION_THEME } from './constellationTheme';
import {
  createProceduralDatawhale,
  type DatawhaleQuality,
} from './proceduralDatawhale';

export interface ProceduralSculptureHandle {
  group: THREE.Group;
  buildMs: number;
  triangles: number;
  dispose: () => void;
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

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  return s;
}

function makeBeveledDiscGeometry(
  radius: number,
  coreDepth: number,
  bevelThickness: number,
  bevelSize: number,
  curveSegments: number,
  bevelSegments: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, Math.max(0.05, radius - bevelSize), 0, Math.PI * 2, false);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: coreDepth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  geo.translate(0, 0, -coreDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

function makeBeveledBoxGeometry(
  w: number,
  h: number,
  d: number,
  bevel: number,
  bevelSegs = 4
): THREE.ExtrudeGeometry {
  const b = Math.min(bevel, w * 0.22, h * 0.22, d * 0.22);
  const shape = makeRoundedRectShape(Math.max(0.01, w - 2 * b), Math.max(0.01, h - 2 * b), b * 0.6);
  const coreD = Math.max(0.005, d - 2 * b);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: coreD,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: bevelSegs,
    curveSegments: 6,
  });
  geo.translate(0, 0, -coreD / 2);
  geo.computeVertexNormals();
  return geo;
}

// =============================================================================
// 1. StepFun — Obsidian Piano-Gloss Medallion + Warm Titanium + 5 Raised 3D Blocks
// =============================================================================

export function createProceduralStepFun(
  quality: DatawhaleQuality,
  scale = 0.96
): ProceduralSculptureHandle {
  const t0 = performance.now();
  const group = new THREE.Group();
  group.name = 'ProceduralStepFunRoot';
  group.scale.setScalar(scale);

  const curveSegs = quality === 'high' ? 48 : quality === 'medium' ? 36 : 24;
  const bevelSegs = quality === 'high' ? 6 : 4;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const cStep = CONSTELLATION_THEME.sculptures.stepfun;
  const matObsidian = new THREE.MeshPhysicalMaterial({
    color: cStep.obsidian,
    metalness: 0.1,
    roughness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.05,
  });
  const matTitanium = new THREE.MeshStandardMaterial({
    color: cStep.warmTitanium,
    metalness: 0.9,
    roughness: 0.2,
    envMapIntensity: 1.3,
  });
  const matPorcelain = new THREE.MeshPhysicalMaterial({
    color: cStep.porcelain,
    metalness: 0.04,
    roughness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.95,
  });
  mats.push(matObsidian, matTitanium, matPorcelain);

  // Obsidian beveled coin disc
  const discGeo = makeBeveledDiscGeometry(0.9, 0.16, 0.06, 0.058, curveSegs, bevelSegs);
  geos.push(discGeo);
  group.add(new THREE.Mesh(discGeo, matObsidian));

  // Brushed warm-titanium equator band
  const bandGeo = new THREE.TorusGeometry(0.895, 0.032, 14, curveSegs);
  bandGeo.scale(1, 1, 2.15);
  geos.push(bandGeo);
  group.add(new THREE.Mesh(bandGeo, matTitanium));

  // 5 Raised 3D porcelain staircase blocks on BOTH front & back faces (shared unit geometry!)
  const tileSize = 0.315;
  const pitch = 0.365;
  const blockGeo = makeBeveledBoxGeometry(tileSize, tileSize, 0.12, 0.022, 3);
  geos.push(blockGeo);

  const stepCoords: Array<[number, number, number]> = [
    [-1, -1, 0.055],
    [0, -1, 0.068],
    [0, 0, 0.082],
    [0, 1, 0.096],
    [1, 1, 0.112],
  ];

  for (const zSign of [1, -1] as const) {
    for (const [cx, cy, reliefH] of stepCoords) {
      const m = new THREE.Mesh(blockGeo, matPorcelain);
      m.position.set(cx * zSign * pitch, cy * pitch, zSign * (0.125 + reliefH * 0.5));
      m.scale.set(1, 1, (reliefH + 0.04) / 0.12);
      group.add(m);
    }
  }

  return {
    group,
    buildMs: Number((performance.now() - t0).toFixed(2)),
    triangles: countGroupTriangles(group),
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// =============================================================================
// 2. ZXJC — Pine-Jade Resin Medallion + Champagne-Gold Bezel + Convex Enamel Avatar
// =============================================================================

export function createProceduralZXJC(
  quality: DatawhaleQuality,
  textureLoader: THREE.TextureLoader,
  scale = 0.98
): ProceduralSculptureHandle {
  const t0 = performance.now();
  const group = new THREE.Group();
  group.name = 'ProceduralZXJCRoot';
  group.scale.setScalar(scale);

  const curveSegs = quality === 'high' ? 48 : quality === 'medium' ? 36 : 24;
  const bevelSegs = quality === 'high' ? 6 : 4;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const cZxjc = CONSTELLATION_THEME.sculptures.zxjc;
  const matJade = new THREE.MeshPhysicalMaterial({
    color: cZxjc.jadeResin,
    metalness: 0.06,
    roughness: 0.14,
    clearcoat: 0.88,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.0,
  });
  const matGold = new THREE.MeshStandardMaterial({
    color: cZxjc.champagneGold,
    metalness: 0.9,
    roughness: 0.18,
    envMapIntensity: 1.3,
  });

  const avatarTex = textureLoader.load('/img/avatar.jpg');
  avatarTex.colorSpace = THREE.SRGBColorSpace;
  avatarTex.anisotropy = 4;

  const matAvatar = new THREE.MeshPhysicalMaterial({
    map: avatarTex,
    roughness: 0.18,
    metalness: 0.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.85,
  });
  mats.push(matJade, matGold, matAvatar);

  // Pine-jade beveled medallion housing
  const housingGeo = makeBeveledDiscGeometry(0.94, 0.16, 0.072, 0.072, curveSegs, bevelSegs);
  geos.push(housingGeo);
  group.add(new THREE.Mesh(housingGeo, matJade));

  // Brushed champagne-gold front bezel & equator trim
  const frontBezelGeo = new THREE.TorusGeometry(0.83, 0.042, 16, curveSegs);
  geos.push(frontBezelGeo);
  const frontBezel = new THREE.Mesh(frontBezelGeo, matGold);
  frontBezel.position.z = 0.145;
  group.add(frontBezel);

  const eqGeo = new THREE.TorusGeometry(0.945, 0.022, 12, curveSegs);
  geos.push(eqGeo);
  group.add(new THREE.Mesh(eqGeo, matGold));

  // Gently convex enamel avatar disc (custom BufferGeometry with crisp planar circle UVs)
  const rings = 6;
  const rad = 0.805;
  const pos: number[] = [0, 0, 0.195];
  const uvs: number[] = [0.5, 0.5];
  const idx: number[] = [];

  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    const rr = rad * t;
    const zz = 0.152 + 0.043 * Math.cos(t * Math.PI * 0.5);
    for (let s = 0; s < curveSegs; s++) {
      const ang = (Math.PI * 2 * s) / curveSegs;
      const x = rr * Math.cos(ang);
      const y = rr * Math.sin(ang);
      pos.push(x, y, zz);
      uvs.push(0.5 + x / (2 * rad), 0.5 + y / (2 * rad));
    }
  }
  for (let s = 0; s < curveSegs; s++) {
    const nxt = (s + 1) % curveSegs;
    idx.push(0, 1 + s, 1 + nxt);
  }
  for (let r = 0; r < rings - 1; r++) {
    const base0 = 1 + r * curveSegs;
    const base1 = 1 + (r + 1) * curveSegs;
    for (let s = 0; s < curveSegs; s++) {
      const nxt = (s + 1) % curveSegs;
      idx.push(base0 + s, base1 + s, base1 + nxt, base0 + s, base1 + nxt, base0 + nxt);
    }
  }
  const avatarGeo = new THREE.BufferGeometry();
  avatarGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  avatarGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  avatarGeo.setIndex(idx);
  avatarGeo.computeVertexNormals();
  geos.push(avatarGeo);
  group.add(new THREE.Mesh(avatarGeo, matAvatar));

  // Sculpted collector's coin reverse (gold ring + raised hex emblem + center gem)
  const backRingGeo = new THREE.TorusGeometry(0.76, 0.028, 12, curveSegs);
  const backHexGeo = new THREE.TorusGeometry(0.46, 0.036, 12, 6);
  const backGemGeo = new THREE.SphereGeometry(0.14, 20, 14);
  backGemGeo.scale(1, 1, 0.45);
  geos.push(backRingGeo, backHexGeo, backGemGeo);

  const backRing = new THREE.Mesh(backRingGeo, matGold);
  backRing.position.z = -0.15;
  group.add(backRing);

  const backHex = new THREE.Mesh(backHexGeo, matGold);
  backHex.position.z = -0.165;
  backHex.rotation.z = Math.PI / 6;
  group.add(backHex);

  const backGem = new THREE.Mesh(backGemGeo, matGold);
  backGem.position.z = -0.168;
  group.add(backGem);

  return {
    group,
    buildMs: Number((performance.now() - t0).toFixed(2)),
    triangles: countGroupTriangles(group),
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      avatarTex.dispose();
    },
  };
}

// =============================================================================
// 3. TensorLayer — 3D Interlocking T/L Architectural Blocks
// =============================================================================

export function createProceduralTensorLayer(
  quality: DatawhaleQuality,
  scale = 0.95
): ProceduralSculptureHandle {
  const t0 = performance.now();
  const group = new THREE.Group();
  group.name = 'ProceduralTensorLayerRoot';
  group.scale.setScalar(scale);

  const bevelSegs = quality === 'high' ? 4 : 3;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const cTl = CONSTELLATION_THEME.sculptures.tensorlayer;
  const matTeal = new THREE.MeshPhysicalMaterial({
    color: cTl.tealResin,
    metalness: 0.05,
    roughness: 0.13,
    clearcoat: 0.88,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.05,
  });
  const matAqua = new THREE.MeshPhysicalMaterial({
    color: cTl.aquaGlass,
    metalness: 0.04,
    roughness: 0.1,
    clearcoat: 0.9,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.88,
    ior: 1.48,
    envMapIntensity: 1.15,
  });
  const matSilver = new THREE.MeshStandardMaterial({
    color: cTl.brushedSilver,
    metalness: 0.88,
    roughness: 0.2,
    envMapIntensity: 1.3,
  });
  mats.push(matTeal, matAqua, matSilver);

  const topGeo = makeBeveledBoxGeometry(1.44, 0.34, 0.34, 0.038, bevelSegs);
  const stemGeo = makeBeveledBoxGeometry(0.34, 0.74, 0.34, 0.038, bevelSegs);
  const footGeo = makeBeveledBoxGeometry(0.34, 0.34, 0.92, 0.038, bevelSegs);
  const collarGeo = makeBeveledBoxGeometry(0.39, 0.055, 0.39, 0.012, 2);
  const capXGeo = makeBeveledBoxGeometry(0.045, 0.28, 0.28, 0.01, 2);
  const capZGeo = makeBeveledBoxGeometry(0.28, 0.28, 0.045, 0.01, 2);
  geos.push(topGeo, stemGeo, footGeo, collarGeo, capXGeo, capZGeo);

  const topBar = new THREE.Mesh(topGeo, matAqua);
  topBar.position.set(0, 0.56, 0);
  group.add(topBar);

  group.add(new THREE.Mesh(stemGeo, matTeal));

  const foot = new THREE.Mesh(footGeo, matAqua);
  foot.position.set(0, -0.54, 0.29);
  group.add(foot);

  const cTop = new THREE.Mesh(collarGeo, matSilver);
  cTop.position.set(0, 0.38, 0);
  const cBot = new THREE.Mesh(collarGeo, matSilver);
  cBot.position.set(0, -0.38, 0);
  const capL = new THREE.Mesh(capXGeo, matSilver);
  capL.position.set(-0.72, 0.56, 0);
  const capR = new THREE.Mesh(capXGeo, matSilver);
  capR.position.set(0.72, 0.56, 0);
  const capF = new THREE.Mesh(capZGeo, matSilver);
  capF.position.set(0, -0.54, 0.75);
  group.add(cTop, cBot, capL, capR, capF);

  return {
    group,
    buildMs: Number((performance.now() - t0).toFixed(2)),
    triangles: countGroupTriangles(group),
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// =============================================================================
// 4. BUPT-GAMMA — 3D Geodesic Graph Neural Network Molecular Sphere
// =============================================================================

export function createProceduralBuptGamma(
  quality: DatawhaleQuality,
  scale = 0.96
): ProceduralSculptureHandle {
  const t0 = performance.now();
  const group = new THREE.Group();
  group.name = 'ProceduralBuptGammaRoot';
  group.scale.setScalar(scale);

  const nodeSegs = quality === 'high' ? 20 : quality === 'medium' ? 14 : 10;
  const edgeSegs = quality === 'high' ? 10 : 8;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const cGamma = CONSTELLATION_THEME.sculptures.buptGamma;
  const matIndigo = new THREE.MeshPhysicalMaterial({
    color: cGamma.indigoNode,
    metalness: 0.1,
    roughness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.05,
  });
  const matObsidian = new THREE.MeshPhysicalMaterial({
    color: cGamma.obsidianNode,
    metalness: 0.22,
    roughness: 0.16,
    clearcoat: 0.9,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.05,
  });
  const matCyan = new THREE.MeshPhysicalMaterial({
    color: cGamma.cyanNode,
    metalness: 0.06,
    roughness: 0.1,
    clearcoat: 0.9,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.88,
    ior: 1.48,
    envMapIntensity: 1.2,
  });
  const matCore = new THREE.MeshPhysicalMaterial({
    color: cGamma.coreGlass,
    metalness: 0.04,
    roughness: 0.12,
    clearcoat: 0.88,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.72,
    ior: 1.48,
    envMapIntensity: 1.15,
  });
  const matEdge = new THREE.MeshStandardMaterial({
    color: cGamma.platinumEdge,
    metalness: 0.88,
    roughness: 0.18,
    envMapIntensity: 1.3,
  });
  mats.push(matIndigo, matObsidian, matCyan, matCore, matEdge);

  const phi = (1 + Math.sqrt(5)) / 2;
  const rawVerts: Array<[number, number, number]> = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ];
  const radius = 0.84;
  const nodes = rawVerts.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(radius));
  const tailNode = new THREE.Vector3(-0.68, -0.88, 0.28);
  nodes.push(tailNode);

  // Shared unit geometries (massive memory & draw optimization!)
  const unitSphereGeo = new THREE.SphereGeometry(1, nodeSegs, Math.round(nodeSegs * 0.75));
  const coreGeo = new THREE.SphereGeometry(0.4, nodeSegs + 8, nodeSegs);
  const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, edgeSegs);
  geos.push(unitSphereGeo, coreGeo, unitCylGeo);

  group.add(new THREE.Mesh(coreGeo, matCore));

  const nodeMats = [matIndigo, matObsidian, matCyan];
  nodes.forEach((pos, i) => {
    const r = i === 1 || i === 5 || i === 9 ? 0.145 : i === nodes.length - 1 ? 0.125 : 0.115;
    const m = new THREE.Mesh(unitSphereGeo, nodeMats[i % nodeMats.length]);
    m.position.copy(pos);
    m.scale.setScalar(r);
    group.add(m);
  });

  const upY = new THREE.Vector3(0, 1, 0);
  const addEdge = (p0: THREE.Vector3, p1: THREE.Vector3, rad: number) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 1e-4) return;
    const cyl = new THREE.Mesh(unitCylGeo, matEdge);
    cyl.position.addVectors(p0, p1).multiplyScalar(0.5);
    cyl.scale.set(rad, len, rad);
    cyl.quaternion.setFromUnitVectors(upY, dir.normalize());
    group.add(cyl);
  };

  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      if (nodes[i].distanceTo(nodes[j]) < radius * 1.15) {
        addEdge(nodes[i], nodes[j], 0.022);
      }
    }
  }
  const nearestToTail = nodes
    .slice(0, 12)
    .map((p, idx) => ({ d: p.distanceTo(tailNode), idx }))
    .sort((a, b) => a.d - b.d);
  addEdge(tailNode, nodes[nearestToTail[0].idx], 0.024);
  addEdge(tailNode, nodes[nearestToTail[1].idx], 0.024);

  const origin = new THREE.Vector3(0, 0, 0);
  for (const idx of [0, 3, 5, 10]) {
    addEdge(origin, nodes[idx], 0.015);
  }

  return {
    group,
    buildMs: Number((performance.now() - t0).toFixed(2)),
    triangles: countGroupTriangles(group),
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// =============================================================================
// 5. TsinghuaC3I — Royal Purple & Imperial Brushed-Gold 3D Sculptural "D"
// =============================================================================

export function createProceduralTsinghuaC3I(
  quality: DatawhaleQuality,
  scale = 0.96
): ProceduralSculptureHandle {
  const t0 = performance.now();
  const group = new THREE.Group();
  group.name = 'ProceduralTsinghuaC3IRoot';
  group.scale.setScalar(scale);

  const arcSegs = quality === 'high' ? 32 : quality === 'medium' ? 24 : 16;
  const bevelSegs = quality === 'high' ? 5 : 3;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const cC3i = CONSTELLATION_THEME.sculptures.tsinghuaC3I;
  const matPurple = new THREE.MeshPhysicalMaterial({
    color: cC3i.royalPurple,
    metalness: 0.06,
    roughness: 0.13,
    clearcoat: 0.88,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.0,
  });
  const matAmethyst = new THREE.MeshPhysicalMaterial({
    color: cC3i.amethyst,
    metalness: 0.04,
    roughness: 0.11,
    clearcoat: 0.9,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.05,
  });
  const matGold = new THREE.MeshStandardMaterial({
    color: cC3i.imperialGold,
    metalness: 0.9,
    roughness: 0.18,
    envMapIntensity: 1.32,
  });
  mats.push(matPurple, matAmethyst, matGold);

  const rOut = 0.86;
  const rIn = 0.44;
  const spineX = -0.22;

  // Sweeping royal purple D-arch
  const dShape = new THREE.Shape();
  dShape.moveTo(spineX, rOut);
  for (let i = 0; i <= arcSegs; i++) {
    const ang = Math.PI * 0.5 - (Math.PI * i) / arcSegs;
    dShape.lineTo(spineX + 0.16 + rOut * Math.cos(ang), rOut * Math.sin(ang));
  }
  dShape.lineTo(spineX, -rOut);
  dShape.lineTo(spineX, -rIn);
  for (let i = 0; i <= arcSegs; i++) {
    const ang = -Math.PI * 0.5 + (Math.PI * i) / arcSegs;
    dShape.lineTo(spineX + 0.14 + rIn * Math.cos(ang), rIn * Math.sin(ang));
  }
  dShape.lineTo(spineX, rIn);
  dShape.closePath();

  const dGeo = new THREE.ExtrudeGeometry(dShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.052,
    bevelSegments: bevelSegs,
  });
  dGeo.translate(0, 0, -0.17);
  dGeo.computeVertexNormals();
  geos.push(dGeo);
  group.add(new THREE.Mesh(dGeo, matPurple));

  // Stepped amethyst vertical spine
  const spineGeo = makeBeveledBoxGeometry(0.36, 1.72, 0.42, 0.045, bevelSegs);
  geos.push(spineGeo);
  const spine = new THREE.Mesh(spineGeo, matAmethyst);
  spine.position.set(spineX - 0.16, 0, 0.03);
  group.add(spine);

  // 3 Imperial-gold horizontal bars (shared geometry!)
  const barGeo = makeBeveledBoxGeometry(0.43, 0.09, 0.47, 0.018, 3);
  geos.push(barGeo);
  for (const by of [0.68, 0.48, 0.28]) {
    const bar = new THREE.Mesh(barGeo, matGold);
    bar.position.set(spineX - 0.16, by, 0.03);
    group.add(bar);
  }

  // Inner imperial-gold trim arc
  const trimShape = new THREE.Shape();
  for (let i = 0; i <= arcSegs; i++) {
    const ang = Math.PI * 0.5 - (Math.PI * i) / arcSegs;
    const x = spineX + 0.14 + (rIn + 0.01) * Math.cos(ang);
    const y = (rIn + 0.01) * Math.sin(ang);
    if (i === 0) trimShape.moveTo(x, y);
    else trimShape.lineTo(x, y);
  }
  for (let i = 0; i <= arcSegs; i++) {
    const ang = -Math.PI * 0.5 + (Math.PI * i) / arcSegs;
    trimShape.lineTo(spineX + 0.14 + (rIn - 0.055) * Math.cos(ang), (rIn - 0.055) * Math.sin(ang));
  }
  trimShape.closePath();
  const trimGeo = new THREE.ExtrudeGeometry(trimShape, {
    depth: 0.4,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  trimGeo.translate(0, 0, -0.2);
  trimGeo.computeVertexNormals();
  geos.push(trimGeo);
  group.add(new THREE.Mesh(trimGeo, matGold));

  // Bottom faceted imperial-gold triangle accent
  const triShape = new THREE.Shape();
  triShape.moveTo(spineX - 0.34, -0.84);
  triShape.lineTo(spineX + 0.06, -0.84);
  triShape.lineTo(spineX - 0.14, -0.44);
  triShape.closePath();
  const triGeo = new THREE.ExtrudeGeometry(triShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 3,
  });
  triGeo.translate(0, 0, -0.22);
  triGeo.computeVertexNormals();
  geos.push(triGeo);
  const tri = new THREE.Mesh(triGeo, matGold);
  tri.position.z = 0.02;
  group.add(tri);

  return {
    group,
    buildMs: Number((performance.now() - t0).toFixed(2)),
    triangles: countGroupTriangles(group),
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// =============================================================================
// Unified Registry for All 6 Pure Three.js Organization Sculptures
// =============================================================================

export function createProceduralOrgSculpture(
  orgId: string,
  quality: DatawhaleQuality,
  textureLoader: THREE.TextureLoader
): ProceduralSculptureHandle | null {
  switch (orgId) {
    case 'datawhalechina':
      return createProceduralDatawhale({ quality, scale: 1.08 });
    case 'stepfun-ai':
      return createProceduralStepFun(quality, 0.96);
    case 'ZXJC':
      return createProceduralZXJC(quality, textureLoader, 0.98);
    case 'tensorlayer':
      return createProceduralTensorLayer(quality, 0.95);
    case 'BUPT-GAMMA':
      return createProceduralBuptGamma(quality, 0.96);
    case 'TsinghuaC3I':
      return createProceduralTsinghuaC3I(quality, 0.96);
    default:
      return null;
  }
}
