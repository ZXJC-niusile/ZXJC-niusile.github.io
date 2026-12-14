import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ConstellationOrg, ConstellationProject } from './constellationData';
import {
  createProceduralDatawhale,
  DEFAULT_DATAWHALE_CONFIG,
  type DatawhaleQuality,
  type ProceduralDatawhaleHandle,
} from './proceduralDatawhale';

declare global {
  interface Window {
    __CONSTELLATION_PERF__?: {
      dwModel: 'procedural' | 'glb';
      quality: DatawhaleQuality;
      dpr: number;
      dwInitMs: number;
      dwTriangles: number;
      sceneDrawCalls: number;
      sceneTriangles: number;
      geometries: number;
      textures: number;
    };
  }
}

export interface ProjectedNode {
  id: string;
  kind: 'org' | 'project';
  x: number;
  y: number;
  visible: boolean;
  dimmed: boolean;
  focused: boolean;
}

interface ThreeConstellationStageProps {
  orgs: ConstellationOrg[];
  selectedOrgId: string | null;
  selectedProjectId: string | null;
  hoveredId: string | null;
  projectHasTreeLayout: boolean;
  reducedMotion: boolean;
  onSelectOrg: (orgId: string) => void;
  onSelectProject: (projectId: string) => void;
  onHoverChange: (id: string | null, kind: 'org' | 'project' | null) => void;
  onProjectionsUpdate: (nodes: Map<string, ProjectedNode>) => void;
  onWebGLUnavailable: () => void;
}

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  // Balanced cool-slate studio dome so bright softboxes carve crisp glossy reflections on resin & glass
  envScene.background = new THREE.Color('#c8d8f2');

  const makeBox = (
    color: string,
    size: [number, number],
    pos: [number, number, number],
    rot: [number, number, number]
  ) => {
    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // High-contrast studio softboxes (Luni / Adobe Taking Shape style specular ribbons)
  makeBox('#ffffff', [12, 5], [3.5, 8.5, 4.5], [Math.PI / 2.2, 0, -0.3]);
  makeBox('#fffbeb', [7, 10], [10.5, 2.5, 4.0], [0, -Math.PI / 2.2, 0]);
  makeBox('#bae6fd', [8, 10], [-10.5, 1.5, 3.5], [0, Math.PI / 2.2, 0]);
  makeBox('#ffffff', [10, 3.2], [-2.0, 5.5, -9.0], [0.35, 0, 0]);
  // Cool contrast floor bounce for clear lower-belly volume separation
  makeBox('#64748b', [18, 18], [0, -9.5, 0], [-Math.PI / 2, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

const DEFAULT_DW_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(-0.06, 0.31, 0, 'YXZ')
);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_X = new THREE.Vector3(1, 0, 0);

interface HeroSculptureSpec {
  url: string;
  scale: number;
  defaultQuat: THREE.Quaternion;
}

const HERO_SCULPTURE_SPECS: Record<string, HeroSculptureSpec> = {
  datawhalechina: {
    url: '/models/datawhale-sculpture.glb',
    scale: 1.08,
    defaultQuat: DEFAULT_DW_QUAT.clone(),
  },
  'stepfun-ai': {
    url: '/models/stepfun-sculpture.glb',
    scale: 0.96,
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, -0.24, 0, 'YXZ')),
  },
  ZXJC: {
    url: '/models/zxjc-sculpture.glb',
    scale: 0.98,
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.04, -0.28, 0, 'YXZ')),
  },
  tensorlayer: {
    url: '/models/tensorlayer-sculpture.glb',
    scale: 0.95,
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, -0.56, 0, 'YXZ')),
  },
  'BUPT-GAMMA': {
    url: '/models/gamma-sculpture.glb',
    scale: 0.96,
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.36, 0, 'YXZ')),
  },
  TsinghuaC3I: {
    url: '/models/c3i-sculpture.glb',
    scale: 0.96,
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, -0.34, 0, 'YXZ')),
  },
};

function buildProceduralDatawhaleSlot(
  org: ConstellationOrg,
  spec: HeroSculptureSpec,
  quality: DatawhaleQuality
): { worldAnchor: THREE.Group; handle: ProceduralDatawhaleHandle } {
  const worldAnchor = new THREE.Group();
  worldAnchor.name = `${org.id}_WorldAnchor`;
  worldAnchor.userData = { nodeKind: 'org', nodeId: org.id, isHeroSculpture: true };

  const floatPivot = new THREE.Group();
  floatPivot.name = 'heroFloatPivot';
  worldAnchor.add(floatPivot);

  const userRotationPivot = new THREE.Group();
  userRotationPivot.name = 'heroUserRotationPivot';
  userRotationPivot.quaternion.copy(spec.defaultQuat);
  floatPivot.add(userRotationPivot);

  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.userData = { nodeKind: 'org', nodeId: org.id };
  floatPivot.add(hitMesh);

  const modelRoot = new THREE.Group();
  modelRoot.name = 'heroModelRoot';
  userRotationPivot.add(modelRoot);

  const handle = createProceduralDatawhale({ quality, scale: spec.scale });
  handle.group.traverse((obj) => {
    obj.userData = { nodeKind: 'org', nodeId: org.id };
  });
  modelRoot.add(handle.group);

  return { worldAnchor, handle };
}

function buildHeroSculptureSlot(
  org: ConstellationOrg,
  spec: HeroSculptureSpec,
  gltfLoader: GLTFLoader,
  onLoaded?: (info: { loadMs: number; triangles: number }) => void
): THREE.Group {
  // Layer 1: WorldAnchor (controls constellation world position & focus transition)
  const worldAnchor = new THREE.Group();
  worldAnchor.name = `${org.id}_WorldAnchor`;
  worldAnchor.userData = { nodeKind: 'org', nodeId: org.id, isHeroSculpture: true };

  // Layer 2: FloatPivot (decoupled zero-gravity vertical float only — never overwrites user rotation)
  const floatPivot = new THREE.Group();
  floatPivot.name = 'heroFloatPivot';
  worldAnchor.add(floatPivot);

  // Layer 3: UserRotationPivot (authoritative Quaternion orientation for free 360deg Arcball drag)
  const userRotationPivot = new THREE.Group();
  userRotationPivot.name = 'heroUserRotationPivot';
  userRotationPivot.quaternion.copy(spec.defaultQuat);
  floatPivot.add(userRotationPivot);

  // Clean invisible hit volume attached to FloatPivot for reliable raycasting at any rotation angle
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.userData = { nodeKind: 'org', nodeId: org.id };
  floatPivot.add(hitMesh);

  // Layer 4: ModelRoot (holds Blender GLB sculpture)
  const modelRoot = new THREE.Group();
  modelRoot.name = 'heroModelRoot';
  userRotationPivot.add(modelRoot);

  const loadStart = performance.now();
  gltfLoader.load(spec.url, (gltf) => {
    const model = gltf.scene;
    model.scale.setScalar(spec.scale);
    let tris = 0;
    model.traverse((obj) => {
      obj.userData = { nodeKind: 'org', nodeId: org.id };
      if (obj instanceof THREE.Mesh) {
        const g = obj.geometry;
        tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
        const mat = obj.material;
        if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
          if (mat.name.includes('GlossyResin')) {
            mat.envMapIntensity = 1.55;
            mat.roughness = 0.095;
            mat.emissive = new THREE.Color('#1d4ed8');
            mat.emissiveIntensity = 0.03;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.028;
              mat.transmission = 0.12;
              mat.thickness = 0.6;
              mat.ior = 1.54;
            }
          } else if (mat.name.includes('AquaGlass')) {
            mat.envMapIntensity = 1.85;
            mat.roughness = 0.04;
            mat.emissive = new THREE.Color('#38bdf8');
            mat.emissiveIntensity = 0.08;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.transmission = 0.78;
              mat.ior = 1.49;
              mat.thickness = 0.45;
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.02;
            }
          } else if (mat.name.includes('Obsidian')) {
            mat.envMapIntensity = 1.5;
            mat.roughness = 0.1;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.03;
            }
          } else if (mat.name.includes('JadeResin')) {
            mat.envMapIntensity = 1.45;
            mat.roughness = 0.11;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.03;
            }
          } else if (mat.name.includes('AvatarEnamel')) {
            mat.envMapIntensity = 1.15;
            mat.roughness = 0.15;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.04;
            }
          } else if (
            mat.name.includes('ChromeAccent') ||
            mat.name.includes('WarmTitanium') ||
            mat.name.includes('ChampagneGold') ||
            mat.name.includes('BrushedSilver') ||
            mat.name.includes('PlatinumEdge') ||
            mat.name.includes('ImperialGold')
          ) {
            mat.envMapIntensity = 1.75;
            mat.roughness = 0.16;
          } else if (
            mat.name.includes('CoreGlass') ||
            mat.name.includes('CyanGlassNode') ||
            mat.name.includes('AmethystGlass')
          ) {
            mat.envMapIntensity = 1.65;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.025;
              mat.ior = 1.49;
              mat.thickness = 0.5;
            }
          } else if (
            mat.name.includes('RoyalPurple') ||
            mat.name.includes('TealResin') ||
            mat.name.includes('IndigoNode')
          ) {
            mat.envMapIntensity = 1.5;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.03;
            }
          } else if (mat.name.includes('PearlInlay') || mat.name.includes('PorcelainBlock')) {
            mat.envMapIntensity = 1.3;
          }
          mat.needsUpdate = true;
        }
      }
    });
    modelRoot.add(model);
    if (onLoaded) {
      onLoaded({
        loadMs: Number((performance.now() - loadStart).toFixed(2)),
        triangles: Math.round(tris),
      });
    }
  });

  return worldAnchor;
}

function buildOrgSculpture(
  org: ConstellationOrg,
  textureLoader: THREE.TextureLoader
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { nodeKind: 'org', nodeId: org.id };

  const accent = new THREE.Color(org.accentHex);
  const secondary = new THREE.Color(org.secondaryHex);

  // 1. Metallic precision housing bezel
  const bezelGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.14, 48);
  bezelGeo.rotateX(Math.PI / 2);
  const bezelMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f8fafc').lerp(accent, 0.18),
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const bezel = new THREE.Mesh(bezelGeo, bezelMat);
  bezel.userData = { nodeKind: 'org', nodeId: org.id };
  group.add(bezel);

  // 2. Official Org Logo front & back medallions (white porcelain backing so transparent PNGs stay crisp)
  const logoTex = textureLoader.load(org.logoUrl);
  logoTex.colorSpace = THREE.SRGBColorSpace;
  logoTex.anisotropy = 4;

  const backPlateGeo = new THREE.CircleGeometry(0.618, 48);
  const backPlateMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const frontPlate = new THREE.Mesh(backPlateGeo, backPlateMat);
  frontPlate.position.z = 0.072;
  frontPlate.userData = { nodeKind: 'org', nodeId: org.id };
  group.add(frontPlate);

  const rearPlate = new THREE.Mesh(backPlateGeo, backPlateMat);
  rearPlate.position.z = -0.072;
  rearPlate.rotation.y = Math.PI;
  rearPlate.userData = { nodeKind: 'org', nodeId: org.id };
  group.add(rearPlate);

  const faceGeo = new THREE.CircleGeometry(0.605, 48);
  const faceMat = new THREE.MeshBasicMaterial({ map: logoTex, transparent: true });
  const frontFace = new THREE.Mesh(faceGeo, faceMat);
  frontFace.position.z = 0.075;
  frontFace.userData = { nodeKind: 'org', nodeId: org.id };
  group.add(frontFace);

  const backFace = new THREE.Mesh(faceGeo, faceMat);
  backFace.position.z = -0.075;
  backFace.rotation.y = Math.PI;
  backFace.userData = { nodeKind: 'org', nodeId: org.id };
  group.add(backFace);

  // 3. Protective translucent glass lens cap
  const lensGeo = new THREE.SphereGeometry(0.63, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.25);
  lensGeo.rotateX(Math.PI / 2);
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.24,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    ior: 1.45,
  });
  const frontLens = new THREE.Mesh(lensGeo, lensMat);
  frontLens.position.z = -0.39;
  frontLens.userData = { nodeKind: 'org', nodeId: org.id };
  group.add(frontLens);

  // 4. Bespoke sculptural outer frame by organization identity
  const resinMat = new THREE.MeshPhysicalMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.14,
    roughness: 0.16,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.9,
  });

  const metalAccentMat = new THREE.MeshPhysicalMaterial({
    color: secondary,
    emissive: secondary,
    emissiveIntensity: 0.18,
    roughness: 0.22,
    metalness: 0.8,
    clearcoat: 0.8,
  });

  const frameGroup = new THREE.Group();
  frameGroup.name = 'sculptureFrame';

  if (org.sculptureKind === 'whale-torus') {
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.075, 24, 64), resinMat);
    torus.rotation.x = 0.35;
    torus.rotation.y = -0.25;
    frameGroup.add(torus);

    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 20), metalAccentMat);
    bead.position.set(0.95, 0.18, 0.25);
    frameGroup.add(bead);
  } else if (org.sculptureKind === 'jade-prism') {
    const hexRing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.085, 6, 6), resinMat);
    hexRing.rotation.z = Math.PI / 6;
    frameGroup.add(hexRing);

    const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.81, 0.025, 16, 48), metalAccentMat);
    innerHalo.rotation.x = 0.4;
    frameGroup.add(innerHalo);
  } else if (org.sculptureKind === 'gamma-octa') {
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.055, 8, 4), resinMat);
    ring1.rotation.z = Math.PI / 4;
    frameGroup.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.03, 12, 48), metalAccentMat);
    ring2.rotation.x = Math.PI / 3;
    frameGroup.add(ring2);
  } else if (org.sculptureKind === 'step-halo') {
    const arc1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.068, 18, 40, Math.PI * 1.15),
      resinMat
    );
    arc1.rotation.z = 0.2;
    frameGroup.add(arc1);

    const arc2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.04, 0.042, 16, 36, Math.PI * 0.9),
      metalAccentMat
    );
    arc2.rotation.z = Math.PI + 0.3;
    arc2.rotation.x = 0.35;
    frameGroup.add(arc2);
  } else if (org.sculptureKind === 'c3i-orbit') {
    const orbit1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.048, 16, 56), resinMat);
    orbit1.rotation.x = 0.55;
    orbit1.rotation.y = 0.4;
    frameGroup.add(orbit1);

    const orbit2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.038, 16, 56), metalAccentMat);
    orbit2.rotation.x = -0.55;
    orbit2.rotation.y = -0.35;
    frameGroup.add(orbit2);
  } else {
    // tensor-stack: 3 layered translucent rings
    [-0.14, 0, 0.14].forEach((zOff, i) => {
      const layer = new THREE.Mesh(
        new THREE.TorusGeometry(0.9 + i * 0.04, 0.038, 16, 48),
        i === 1 ? metalAccentMat : resinMat
      );
      layer.position.z = zOff;
      layer.rotation.x = 0.22;
      frameGroup.add(layer);
    });
  }

  frameGroup.traverse((obj) => {
    obj.userData = { nodeKind: 'org', nodeId: org.id };
  });
  group.add(frameGroup);

  // Invisible slightly larger hit sphere for effortless clicking
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.userData = { nodeKind: 'org', nodeId: org.id };
  group.add(hitMesh);

  return group;
}

function buildProjectSculpture(project: ConstellationProject): THREE.Group {
  const group = new THREE.Group();
  group.userData = { nodeKind: 'project', nodeId: project.id };

  const col = new THREE.Color(project.colorHex);
  const coreGeo = project.isLeadOrMaintainer
    ? new THREE.IcosahedronGeometry(0.36, 0)
    : new THREE.OctahedronGeometry(0.32, 0);

  const coreMat = new THREE.MeshPhysicalMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: project.isLeadOrMaintainer ? 0.34 : 0.24,
    roughness: 0.15,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const core = new THREE.Mesh(coreGeo, coreMat);
  core.userData = { nodeKind: 'project', nodeId: project.id };
  group.add(core);

  // Outer crystal halo for Lead/Maintainer or multi-PR projects
  const haloGeo = new THREE.TorusGeometry(
    project.isLeadOrMaintainer ? 0.52 : 0.45,
    project.isLeadOrMaintainer ? 0.032 : 0.02,
    12,
    40
  );
  const haloMat = new THREE.MeshPhysicalMaterial({
    color: project.isLeadOrMaintainer ? '#fde68a' : '#e0f2fe',
    emissive: col,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.65,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = 0.65;
  halo.userData = { nodeKind: 'project', nodeId: project.id };
  group.add(halo);

  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 12, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.userData = { nodeKind: 'project', nodeId: project.id };
  group.add(hit);

  return group;
}

export default function ThreeConstellationStage({
  orgs,
  selectedOrgId,
  selectedProjectId,
  hoveredId,
  projectHasTreeLayout,
  reducedMotion,
  onSelectOrg,
  onSelectProject,
  onHoverChange,
  onProjectionsUpdate,
  onWebGLUnavailable,
}: ThreeConstellationStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Latest React state mirrored into refs so the WebGL loop never restarts
  const stateRef = useRef({
    selectedOrgId,
    selectedProjectId,
    hoveredId,
    projectHasTreeLayout,
    reducedMotion,
  });
  stateRef.current = {
    selectedOrgId,
    selectedProjectId,
    hoveredId,
    projectHasTreeLayout,
    reducedMotion,
  };

  const callbacksRef = useRef({
    onSelectOrg,
    onSelectProject,
    onHoverChange,
    onProjectionsUpdate,
    onWebGLUnavailable,
  });
  callbacksRef.current = {
    onSelectOrg,
    onSelectProject,
    onHoverChange,
    onProjectionsUpdate,
    onWebGLUnavailable,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      callbacksRef.current.onWebGLUnavailable();
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const dwModelMode: 'procedural' | 'glb' =
      params.get('dwModel') === 'glb' ? 'glb' : 'procedural';
    const rawQuality = params.get('quality');
    const quality: DatawhaleQuality =
      rawQuality === 'low' || rawQuality === 'medium' || rawQuality === 'high'
        ? rawQuality
        : 'high';
    const dprCap = quality === 'low' ? 1.25 : quality === 'medium' ? 1.5 : 1.75;

    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    // Shadow map disabled: eliminates heavy grounded floor shadows & cuts per-frame GPU pass for true weightless space floating
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Transparent WebGL canvas lets the multi-layered cold-white / pale-cyan atmospheric field & stage halo breathe behind sculptures
    scene.background = null;
    const brightFogColor = new THREE.Color('#eef5ff');
    const darkFogColor = new THREE.Color('#0c1222');
    scene.fog = new THREE.FogExp2('#eef5ff', 0.022);

    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80
    );
    camera.position.set(0, 0.18, 11.4);

    // 3-Point Weightless Studio Lighting (no harsh floor shadow — pure space reflections & rim depth)
    const hemiLight = new THREE.HemisphereLight('#ffffff', '#94a3b8', 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8ee', 2.0);
    keyLight.position.set(5.5, 7.5, 8.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#7dd3fc', 1.1);
    fillLight.position.set(-7, 1.5, 5.5);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight('#bae6fd', 2.4, 24);
    rimLight.position.set(-2.5, 4.2, -3.5);
    scene.add(rimLight);

    const focusSpot = new THREE.PointLight('#ffffff', 0, 15);
    focusSpot.position.set(0, 2.8, 4.8);
    scene.add(focusSpot);

    // Dedicated Datawhale edge-rim accent light (carves luminous contour separation in open space)
    const datawhaleRimLight = new THREE.PointLight('#7dd3fc', 2.6, 9.5);
    datawhaleRimLight.position.set(-4.3, 2.2, -1.2);
    scene.add(datawhaleRimLight);

    const textureLoader = new THREE.TextureLoader();
    const gltfLoader = new GLTFLoader();

    let dwInitMs = 0;
    let dwTriangles = 0;
    let proceduralDwHandle: ProceduralDatawhaleHandle | null = null;

    // Build Organization 3D Sculptures:
    // - Datawhale supports pure Three.js procedural modeling (default) or switchable ?dwModel=glb baseline
    // - Other 5 organizations retain their existing Blender GLB sculptures
    const orgMeshes = new Map<string, THREE.Group>();
    const orgMap = new Map<string, ConstellationOrg>();
    orgs.forEach((org, i) => {
      orgMap.set(org.id, org);
      const heroSpec = HERO_SCULPTURE_SPECS[org.id];
      let sculpture: THREE.Group;
      if (org.id === 'datawhalechina' && heroSpec && dwModelMode === 'procedural') {
        const built = buildProceduralDatawhaleSlot(org, heroSpec, quality);
        sculpture = built.worldAnchor;
        proceduralDwHandle = built.handle;
        dwInitMs = built.handle.buildMs;
        dwTriangles = built.handle.triangles;
      } else if (heroSpec) {
        sculpture = buildHeroSculptureSlot(
          org,
          heroSpec,
          gltfLoader,
          org.id === 'datawhalechina'
            ? (info) => {
                dwInitMs = info.loadMs;
                dwTriangles = info.triangles;
              }
            : undefined
        );
      } else {
        sculpture = buildOrgSculpture(org, textureLoader);
      }
      // Subtle dignified float-in offset
      sculpture.position.set(org.position[0], org.position[1] - 0.32, org.position[2] - 0.45);
      sculpture.scale.setScalar(org.scale * 0.86);
      sculpture.userData.phase = i * 1.15;
      scene.add(sculpture);
      orgMeshes.set(org.id, sculpture);
    });

    // Curated Ambient Energy Filaments (ultra-fine, subtle glow, Datawhale filaments respond to hover proximity)
    const ambientPairs: Array<[string, string]> = [
      ['datawhalechina', 'stepfun-ai'],
      ['datawhalechina', 'BUPT-GAMMA'],
      ['ZXJC', 'stepfun-ai'],
      ['ZXJC', 'TsinghuaC3I'],
      ['BUPT-GAMMA', 'tensorlayer'],
    ];
    const ambientGroup = new THREE.Group();
    const ambientFilaments: Array<{
      coreMat: THREE.MeshBasicMaterial;
      glowMat: THREE.MeshBasicMaterial | null;
      bead: THREE.Mesh;
      beadMat: THREE.MeshBasicMaterial;
      curve: THREE.CatmullRomCurve3;
      speed: number;
      offset: number;
      isDatawhale: boolean;
    }> = [];

    ambientPairs.forEach(([aId, bId], idx) => {
      const a = orgMap.get(aId);
      const b = orgMap.get(bId);
      if (!a || !b) return;
      const isDatawhale = aId === 'datawhalechina' || bId === 'datawhalechina';
      const p1 = new THREE.Vector3(...a.position);
      const p2 = new THREE.Vector3(...b.position);
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      mid.z -= isDatawhale ? 0.65 : 0.95;
      mid.y += idx % 2 === 0 ? 0.42 : -0.34;

      const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
      const coreGeo = new THREE.TubeGeometry(curve, 40, isDatawhale ? 0.0065 : 0.0085, 8, false);
      const coreMat = new THREE.MeshBasicMaterial({
        color: isDatawhale ? '#38bdf8' : '#a78bfa',
        transparent: true,
        opacity: isDatawhale ? 0.22 : 0.16,
      });
      ambientGroup.add(new THREE.Mesh(coreGeo, coreMat));

      let glowMat: THREE.MeshBasicMaterial | null = null;
      if (isDatawhale) {
        const glowGeo = new THREE.TubeGeometry(curve, 36, 0.022, 8, false);
        glowMat = new THREE.MeshBasicMaterial({
          color: '#7dd3fc',
          transparent: true,
          opacity: 0.08,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        ambientGroup.add(new THREE.Mesh(glowGeo, glowMat));
      }

      const beadMat = new THREE.MeshBasicMaterial({
        color: isDatawhale ? '#e0f2fe' : '#ffffff',
        transparent: true,
        opacity: isDatawhale ? 0.85 : 0.65,
      });
      const bead = new THREE.Mesh(new THREE.SphereGeometry(isDatawhale ? 0.032 : 0.036, 10, 10), beadMat);
      ambientGroup.add(bead);
      ambientFilaments.push({
        coreMat,
        glowMat,
        bead,
        beadMat,
        curve,
        speed: isDatawhale ? 0.12 + idx * 0.025 : 0.1 + idx * 0.015,
        offset: idx * 0.23,
        isDatawhale,
      });
    });
    scene.add(ambientGroup);

    // Subtle Coalescing / Floating Atmospheric Particles
    const particleCount = 130;
    const particlePos = new Float32Array(particleCount * 3);
    const particleTargets = new Float32Array(particleCount * 3);
    const particleColors = new Float32Array(particleCount * 3);
    const palette = [
      new THREE.Color('#38bdf8'),
      new THREE.Color('#34d399'),
      new THREE.Color('#a78bfa'),
      new THREE.Color('#fbbf24'),
      new THREE.Color('#f472b6'),
    ];
    for (let i = 0; i < particleCount; i++) {
      const tx = (Math.random() - 0.5) * 14;
      const ty = (Math.random() - 0.5) * 8;
      const tz = (Math.random() - 0.5) * 6 - 1.5;
      particleTargets[i * 3] = tx;
      particleTargets[i * 3 + 1] = ty;
      particleTargets[i * 3 + 2] = tz;

      // Start slightly dispersed for subtle coalescence on entrance
      particlePos[i * 3] = tx * 1.45;
      particlePos[i * 3 + 1] = ty * 1.45;
      particlePos[i * 3 + 2] = tz - 2.2;

      const c = palette[i % palette.length];
      particleColors[i * 3] = c.r;
      particleColors[i * 3 + 1] = c.g;
      particleColors[i * 3 + 2] = c.b;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
    const particleMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Dynamic Project Sculptures & Luminous Org -> Project Beams Container
    const projectGroup = new THREE.Group();
    scene.add(projectGroup);

    let activeProjectOrgId: string | null = null;
    const projectMeshes = new Map<string, { group: THREE.Group; targetPos: THREE.Vector3; project: ConstellationProject }>();
    const projectBeams: Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; pulse: THREE.Mesh; index: number }> = [];

    const clearProjectNodes = () => {
      while (projectGroup.children.length > 0) {
        const child = projectGroup.children[0];
        projectGroup.remove(child);
      }
      projectMeshes.clear();
      projectBeams.length = 0;
    };

    const rebuildProjectNodes = (org: ConstellationOrg) => {
      clearProjectNodes();
      const count = org.projects.length;
      org.projects.forEach((proj, idx) => {
        const pGroup = buildProjectSculpture(proj);
        pGroup.position.set(0, 0.2, 0.8);
        pGroup.scale.setScalar(0.01);

        // Artistic radial/arc placement around the focused org
        let tx = 0;
        let ty = 0;
        let tz = 1.1;
        if (count === 1) {
          tx = 2.45;
          ty = 0.25;
          tz = 1.25;
        } else {
          const angleStart = count <= 3 ? -Math.PI * 0.32 : -Math.PI * 0.82;
          const angleEnd = count <= 3 ? Math.PI * 0.32 : Math.PI * 0.82;
          const t = count === 1 ? 0.5 : idx / (count - 1);
          const angle = angleStart + (angleEnd - angleStart) * t;
          const radiusX = count <= 3 ? 2.85 : 3.25;
          const radiusY = count <= 3 ? 1.85 : 2.15;
          tx = Math.cos(angle) * radiusX;
          ty = Math.sin(angle) * radiusY + 0.15;
          tz = 1.05 + Math.sin(t * Math.PI) * 0.45;
        }

        const targetPos = new THREE.Vector3(tx, ty, tz);
        projectGroup.add(pGroup);
        projectMeshes.set(proj.id, { group: pGroup, targetPos, project: proj });

        // Glowing Bezier Light Beam from org center to project
        const start = new THREE.Vector3(0, 0.2, 0.85);
        const mid = start.clone().lerp(targetPos, 0.5);
        mid.z += 0.55;
        mid.y += idx % 2 === 0 ? 0.35 : -0.35;
        const curve = new THREE.CatmullRomCurve3([start, mid, targetPos]);
        const beamGeo = new THREE.TubeGeometry(curve, 32, 0.016, 8, false);
        const beamMat = new THREE.MeshBasicMaterial({
          color: proj.colorHex,
          transparent: true,
          opacity: 0.0,
        });
        const beamMesh = new THREE.Mesh(beamGeo, beamMat);
        projectGroup.add(beamMesh);

        const pulse = new THREE.Mesh(
          new THREE.SphereGeometry(0.048, 10, 10),
          new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.0 })
        );
        projectGroup.add(pulse);
        projectBeams.push({ mesh: beamMesh, curve, pulse, index: idx });
      });
    };

    // Pointer / Raycasting & Datawhale Arcball Quaternion Drag state
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(99, 99);
    const mouseParallax = { x: 0, y: 0 };
    let isPointerDown = false;
    let pointerDownPos = { x: 0, y: 0 };

    // Free 360-deg Arcball Quaternion rotation controllers for all Blender hero sculptures
    const ROTATE_SENSITIVITY = 0.0085; // rad per px (~370px = 180deg full turn to back)
    const DRAG_THRESHOLD = 6; // px
    const MAX_INERTIA_SPEED = 7.2; // rad/s (restrained, never spins like a top)
    const DBLCLICK_WINDOW_MS = 280;

    interface HeroRotState {
      velYaw: number;
      velPitch: number;
      isResetting: boolean;
      lastTapTime: number;
      singleClickTimer: ReturnType<typeof setTimeout> | null;
      defaultQuat: THREE.Quaternion;
    }

    const heroRotStates = new Map<string, HeroRotState>();
    for (const [id, spec] of Object.entries(HERO_SCULPTURE_SPECS)) {
      heroRotStates.set(id, {
        velYaw: 0,
        velPitch: 0,
        isResetting: false,
        lastTapTime: 0,
        singleClickTimer: null,
        defaultQuat: spec.defaultQuat.clone(),
      });
    }

    let activeDragPointerId: number | null = null;
    let activeDragOrgId: string | null = null;
    let dragHasMoved = false;
    let dragTotalDist = 0;
    let dragLastPos = { x: 0, y: 0 };
    let dragLastMoveTime = 0;

    const qStepYaw = new THREE.Quaternion();
    const qStepPitch = new THREE.Quaternion();

    const getHeroRotationPivot = (orgId: string): THREE.Object3D | null => {
      const grp = orgMeshes.get(orgId);
      return grp ? grp.getObjectByName('heroUserRotationPivot') ?? null : null;
    };

    const syncDatawhaleDomState = () => {
      const pivot = getHeroRotationPivot('datawhalechina');
      const st = heroRotStates.get('datawhalechina');
      if (!pivot || !st) return;
      const q = pivot.quaternion;
      renderer.domElement.dataset.dwQuat = `${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)},${q.w.toFixed(4)}`;
      renderer.domElement.dataset.dwDragging = activeDragOrgId === 'datawhalechina' ? 'true' : 'false';
      renderer.domElement.dataset.dwResetting = st.isResetting ? 'true' : 'false';
    };

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      mouseParallax.x = pointer.x;
      mouseParallax.y = pointer.y;
    };

    const pickNode = (): { id: string; kind: 'org' | 'project' } | null => {
      raycaster.setFromCamera(pointer, camera);
      const targets: THREE.Object3D[] = [];
      if (stateRef.current.selectedOrgId) {
        projectMeshes.forEach(({ group }) => targets.push(group));
      }
      orgMeshes.forEach((group) => targets.push(group));

      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        const { nodeKind, nodeId } = hit.object.userData || {};
        if (nodeKind && nodeId) {
          return { id: nodeId, kind: nodeKind };
        }
      }
      return null;
    };

    const finishHeroDrag = (cancelInertia: boolean) => {
      const draggedId = activeDragOrgId;
      if (activeDragPointerId !== null) {
        try {
          if (renderer.domElement.hasPointerCapture(activeDragPointerId)) {
            renderer.domElement.releasePointerCapture(activeDragPointerId);
          }
        } catch {
          // Ignore if pointer capture already released
        }
      }
      activeDragPointerId = null;
      activeDragOrgId = null;
      if (draggedId) {
        const st = heroRotStates.get(draggedId);
        if (st && (cancelInertia || performance.now() - dragLastMoveTime > 90)) {
          st.velYaw = 0;
          st.velPitch = 0;
        }
      }
      const picked = pickNode();
      renderer.domElement.style.cursor =
        picked && picked.kind === 'org' && heroRotStates.has(picked.id)
          ? 'grab'
          : picked
            ? 'pointer'
            : 'default';
      syncDatawhaleDomState();
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);

      if (activeDragOrgId && e.pointerId === activeDragPointerId) {
        const st = heroRotStates.get(activeDragOrgId);
        const now = performance.now();
        const dx = e.clientX - dragLastPos.x;
        const dy = e.clientY - dragLastPos.y;
        dragTotalDist += Math.hypot(dx, dy);
        dragLastPos = { x: e.clientX, y: e.clientY };

        if (dragTotalDist > DRAG_THRESHOLD && st) {
          dragHasMoved = true;
          st.isResetting = false;
          if (st.singleClickTimer) {
            clearTimeout(st.singleClickTimer);
            st.singleClickTimer = null;
          }
        }

        if (dragHasMoved && st) {
          const rotPivot = getHeroRotationPivot(activeDragOrgId);
          if (rotPivot) {
            const dYaw = dx * ROTATE_SENSITIVITY;
            const dPitch = dy * ROTATE_SENSITIVITY;
            qStepYaw.setFromAxisAngle(AXIS_Y, dYaw);
            qStepPitch.setFromAxisAngle(AXIS_X, dPitch);
            rotPivot.quaternion.premultiply(qStepYaw).premultiply(qStepPitch).normalize();

            const dtSec = Math.max(0.004, Math.min(0.05, (now - dragLastMoveTime) * 0.001));
            const instYaw = Math.max(-MAX_INERTIA_SPEED, Math.min(MAX_INERTIA_SPEED, dYaw / dtSec));
            const instPitch = Math.max(-MAX_INERTIA_SPEED, Math.min(MAX_INERTIA_SPEED, dPitch / dtSec));
            st.velYaw = st.velYaw * 0.55 + instYaw * 0.45;
            st.velPitch = st.velPitch * 0.55 + instPitch * 0.45;
            if (activeDragOrgId === 'datawhalechina') syncDatawhaleDomState();
          }
        }
        dragLastMoveTime = now;
        renderer.domElement.style.cursor = 'grabbing';
        return;
      }

      const picked = pickNode();
      renderer.domElement.style.cursor =
        picked && picked.kind === 'org' && heroRotStates.has(picked.id)
          ? 'grab'
          : picked
            ? 'pointer'
            : 'default';
      if (picked) {
        callbacksRef.current.onHoverChange(picked.id, picked.kind);
      } else if (stateRef.current.hoveredId !== null) {
        callbacksRef.current.onHoverChange(null, null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      isPointerDown = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      updatePointer(e.clientX, e.clientY);

      const picked = pickNode();
      if (picked?.kind === 'org' && heroRotStates.has(picked.id)) {
        const st = heroRotStates.get(picked.id)!;
        activeDragOrgId = picked.id;
        activeDragPointerId = e.pointerId;
        dragHasMoved = false;
        dragTotalDist = 0;
        dragLastPos = { x: e.clientX, y: e.clientY };
        dragLastMoveTime = performance.now();
        st.velYaw = 0;
        st.velPitch = 0;
        st.isResetting = false;
        renderer.domElement.style.cursor = 'grabbing';
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic events without active pointerId can skip capture safely
        }
        if (picked.id === 'datawhalechina') syncDatawhaleDomState();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activeDragOrgId && e.pointerId === activeDragPointerId) {
        const orgId = activeDragOrgId;
        const st = heroRotStates.get(orgId)!;
        const wasDrag = dragHasMoved;
        finishHeroDrag(false);
        isPointerDown = false;

        if (wasDrag) return;

        // Short tap on hero sculpture: disambiguate double-click (smooth reset) vs single-click (org focus)
        const now = performance.now();
        if (now - st.lastTapTime < DBLCLICK_WINDOW_MS) {
          st.lastTapTime = 0;
          if (st.singleClickTimer) {
            clearTimeout(st.singleClickTimer);
            st.singleClickTimer = null;
          }
          st.velYaw = 0;
          st.velPitch = 0;
          st.isResetting = true;
          if (orgId === 'datawhalechina') syncDatawhaleDomState();
          return;
        }

        st.lastTapTime = now;
        if (st.singleClickTimer) clearTimeout(st.singleClickTimer);
        st.singleClickTimer = setTimeout(() => {
          st.singleClickTimer = null;
          callbacksRef.current.onSelectOrg(orgId);
        }, DBLCLICK_WINDOW_MS);
        return;
      }

      if (!isPointerDown) return;
      isPointerDown = false;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 8) return;
      updatePointer(e.clientX, e.clientY);
      const picked = pickNode();
      if (!picked) return;
      if (picked.kind === 'org') {
        callbacksRef.current.onSelectOrg(picked.id);
      } else if (picked.kind === 'project') {
        callbacksRef.current.onSelectProject(picked.id);
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (activeDragOrgId && e.pointerId === activeDragPointerId) {
        finishHeroDrag(true);
      }
      isPointerDown = false;
    };

    const onWindowBlur = () => {
      if (activeDragOrgId) {
        finishHeroDrag(true);
      }
      isPointerDown = false;
    };

    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('blur', onWindowBlur);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop with delta-time frame-rate-independent inertia for Datawhale
    let rafId = 0;
    const startTime = performance.now();
    let prevFrameTime = startTime;
    let theaterProgress = 0; // 0 = bright overview, 1 = theater darkened
    let focusAge = 0;
    let dwProximity = 0; // Smooth 0..1 mouse proximity field around Datawhale
    const projVec = new THREE.Vector3();
    syncDatawhaleDomState();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) {
        prevFrameTime = now;
        return;
      }

      const dt = Math.max(0.001, Math.min(0.05, (now - prevFrameTime) * 0.001));
      prevFrameTime = now;
      const elapsed = Math.max(0, (now - startTime) * 0.001);
      const entranceT = 0.86 + Math.min(1, elapsed / 0.75) * 0.14;
      const { selectedOrgId: selOrg, selectedProjectId: selProj, hoveredId: hovId, projectHasTreeLayout: treeLayout, reducedMotion: rm } =
        stateRef.current;

      // Sync project meshes when selectedOrg changes
      if (selOrg !== activeProjectOrgId) {
        activeProjectOrgId = selOrg;
        focusAge = 0;
        if (selOrg) {
          const found = orgMap.get(selOrg);
          if (found) rebuildProjectNodes(found);
        } else {
          clearProjectNodes();
        }
      }
      if (selOrg) focusAge += 0.016;

      // Smooth theater dimming choreography (keeps WebGL canvas transparent so CSS atmospheric field shines through)
      const targetTheater = selOrg ? 1 : 0;
      theaterProgress += (targetTheater - theaterProgress) * (rm ? 0.35 : 0.075);

      const currentFogColor = brightFogColor.clone().lerp(darkFogColor, theaterProgress);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(currentFogColor);
        scene.fog.density = 0.02 + theaterProgress * 0.024;
      }

      // Compute continuous spatial proximity of mouse pointer to Datawhale in NDC
      const dwGroup = orgMeshes.get('datawhalechina');
      let targetProx = 0;
      if (dwGroup && pointer.x < 50) {
        projVec.copy(dwGroup.position).project(camera);
        const ndcDist = Math.hypot(pointer.x - projVec.x, pointer.y - projVec.y);
        targetProx = Math.max(0, 1 - ndcDist / 0.72);
        if (hovId === 'datawhalechina') targetProx = 1;
      }
      dwProximity += (targetProx - dwProximity) * 0.08;

      hemiLight.intensity = 1.15 - theaterProgress * 0.62;
      keyLight.intensity = 2.0 - theaterProgress * 0.45;
      fillLight.intensity = 1.1 - theaterProgress * 0.35;
      focusSpot.intensity = theaterProgress * 2.4;

      // Datawhale dedicated rim spotlight tracks its world position & intensifies subtly on hover/focus
      if (dwGroup) {
        datawhaleRimLight.position.set(
          dwGroup.position.x - 1.15,
          dwGroup.position.y + 1.15,
          dwGroup.position.z - 1.35
        );
        const isDwFocused = selOrg === 'datawhalechina';
        const targetRim = isDwFocused ? 5.2 : 2.3 + dwProximity * 2.1;
        datawhaleRimLight.intensity += (targetRim - datawhaleRimLight.intensity) * 0.08;
      }

      // Gentle camera parallax
      const targetCamX = rm ? 0 : mouseParallax.x * (selOrg ? 0.22 : 0.38);
      const targetCamY = rm ? 0.18 : 0.18 + mouseParallax.y * (selOrg ? 0.16 : 0.26);
      const targetCamZ = selProj ? 10.2 : selOrg ? 10.8 : 11.4;
      camera.position.x += (targetCamX - camera.position.x) * 0.045;
      camera.position.y += (targetCamY - camera.position.y) * 0.045;
      camera.position.z += (targetCamZ - camera.position.z) * 0.055;
      camera.lookAt(0, 0.1, 0);

      // Multi-depth coalescing atmospheric particles (near vs far parallax air)
      const pAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        const ix = i * 3;
        const depthFactor = i % 3 === 0 ? 0.22 : 0.08;
        const tx = particleTargets[ix] + (rm ? 0 : mouseParallax.x * depthFactor);
        const ty = particleTargets[ix + 1] + (rm ? 0 : Math.sin(elapsed * 0.48 + i) * 0.16);
        const tz = particleTargets[ix + 2];
        pAttr.array[ix] += (tx - pAttr.array[ix]) * 0.035;
        pAttr.array[ix + 1] += (ty - pAttr.array[ix + 1]) * 0.035;
        pAttr.array[ix + 2] += (tz - pAttr.array[ix + 2]) * 0.035;
      }
      pAttr.needsUpdate = true;
      particleMat.opacity = 0.46 - theaterProgress * 0.16;

      // Ambient energy filaments (Datawhale filaments glow & pulse gently on mouse proximity)
      ambientGroup.visible = theaterProgress < 0.92;
      if (ambientGroup.visible) {
        const visFade = 1 - theaterProgress;
        ambientFilaments.forEach((f) => {
          const boost = f.isDatawhale ? dwProximity : 0;
          f.coreMat.opacity = visFade * (f.isDatawhale ? 0.2 + boost * 0.34 : 0.14);
          if (f.glowMat) {
            f.glowMat.opacity = visFade * (0.07 + boost * 0.18);
          }
          f.beadMat.opacity = visFade * (f.isDatawhale ? 0.78 + boost * 0.22 : 0.55);
          if (!rm) {
            const spd = f.speed * (1 + boost * 0.45);
            const u = ((elapsed * spd + f.offset) % 1 + 1) % 1;
            const pt = f.curve.getPointAt(u);
            if (pt) f.bead.position.copy(pt);
          }
        });
      }

      const projections = new Map<string, ProjectedNode>();
      const w = container.clientWidth;
      const h = container.clientHeight;

      // Update Organization Sculptures
      orgMeshes.forEach((group, id) => {
        const org = orgMap.get(id)!;
        const phase = group.userData.phase || 0;
        const isSelected = selOrg === id;
        const isHovered = hovId === id;

        let tx = org.position[0];
        let ty = org.position[1] + (rm ? 0 : Math.sin(elapsed * 0.85 + phase) * 0.14);
        let tz = org.position[2];
        let tScale = org.scale * entranceT;

        if (selOrg) {
          if (isSelected) {
            // Move selected org to stage center (or slightly left when project tree is open)
            tx = selProj ? (treeLayout ? -3.45 : -2.65) : 0;
            ty = selProj ? 1.55 : 0.2 + (rm ? 0 : Math.sin(elapsed * 1.1) * 0.06);
            tz = selProj ? 0.3 : 0.95;
            tScale = selProj ? org.scale * 0.78 : org.scale * 1.15;
          } else {
            // Unselected orgs shrink & recede into theater background
            tx = org.position[0] * 1.28;
            ty = org.position[1] * 1.18;
            tz = org.position[2] - 4.4;
            tScale = org.scale * 0.52;
          }
        } else if (isHovered) {
          tScale *= 1.12;
          tz += 0.35;
        }

        const lerpSpeed = rm ? 0.35 : 0.085;
        group.position.x += (tx - group.position.x) * lerpSpeed;
        group.position.y += (ty - group.position.y) * lerpSpeed;
        group.position.z += (tz - group.position.z) * lerpSpeed;
        const nextScale = group.scale.x + (tScale - group.scale.x) * lerpSpeed;
        group.scale.setScalar(nextScale);

        // Decoupled Hero 3D Sculpture transform (Datawhale, StepFun, ZXJC):
        // - FloatPivot: gentle vertical zero-gravity levitation (NEVER touches user orientation)
        // - UserRotationPivot: authoritative Quaternion from Arcball drag, dt-based inertia decay, or double-click reset
        const floatPivot = group.getObjectByName('heroFloatPivot');
        const userRotPivot = group.getObjectByName('heroUserRotationPivot');
        const rotState = heroRotStates.get(id);
        if (floatPivot && userRotPivot && rotState) {
          const isBeingDragged = activeDragOrgId === id;

          // 1. Frame-rate-independent inertia decay after release (keeps user's chosen angle forever)
          if (!isBeingDragged) {
            if (rotState.isResetting) {
              const slerpAlpha = 1 - Math.exp(-8.5 * dt);
              userRotPivot.quaternion.slerp(rotState.defaultQuat, slerpAlpha);
              if (userRotPivot.quaternion.angleTo(rotState.defaultQuat) < 0.003) {
                userRotPivot.quaternion.copy(rotState.defaultQuat);
                rotState.isResetting = false;
              }
              if (id === 'datawhalechina') syncDatawhaleDomState();
            } else if (Math.abs(rotState.velYaw) > 0.003 || Math.abs(rotState.velPitch) > 0.003) {
              qStepYaw.setFromAxisAngle(AXIS_Y, rotState.velYaw * dt);
              qStepPitch.setFromAxisAngle(AXIS_X, rotState.velPitch * dt);
              userRotPivot.quaternion.premultiply(qStepYaw).premultiply(qStepPitch).normalize();

              const decay = Math.exp(-5.4 * dt);
              rotState.velYaw *= decay;
              rotState.velPitch *= decay;
              if (Math.hypot(rotState.velYaw, rotState.velPitch) < 0.004) {
                rotState.velYaw = 0;
                rotState.velPitch = 0;
              }
              if (id === 'datawhalechina') syncDatawhaleDomState();
            }
          }

          // 2. Slow, irregular, inertial zero-gravity drift on FloatPivot (incommensurate harmonics — never mechanical sine)
          const dwCfg = proceduralDwHandle?.config ?? DEFAULT_DATAWHALE_CONFIG;
          const ampY = id === 'datawhalechina' ? dwCfg.floatAmplitudeY : 0.065;
          const ampX = id === 'datawhalechina' ? dwCfg.floatAmplitudeX : 0.018;
          const ampRoll = id === 'datawhalechina' ? dwCfg.floatRoll : 0.014;

          const targetFloatY =
            rm || isBeingDragged
              ? 0
              : Math.sin(elapsed * 0.41 + phase) * (ampY * 0.65) +
                Math.sin(elapsed * 0.23 + phase * 1.7 + 1.1) * (ampY * 0.35);
          const targetFloatX =
            rm || isBeingDragged
              ? 0
              : Math.cos(elapsed * 0.19 + phase * 0.9 + 0.6) * ampX;
          const targetFloatRoll =
            rm || isBeingDragged
              ? 0
              : Math.sin(elapsed * 0.17 + phase * 1.3) * ampRoll;

          const floatEase = 1 - Math.exp(-3.6 * dt);
          floatPivot.position.y += (targetFloatY - floatPivot.position.y) * floatEase;
          floatPivot.position.x += (targetFloatX - floatPivot.position.x) * floatEase;
          floatPivot.rotation.z += (targetFloatRoll - floatPivot.rotation.z) * floatEase;

          // 3. Subtle Datawhale emissive rim lift when observed, dragged, or spotlighted
          if (id === 'datawhalechina') {
            userRotPivot.traverse((obj) => {
              if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
                if (obj.material.name.includes('GlossyResin')) {
                  const targetEm =
                    0.03 + (isBeingDragged ? 0.1 : dwProximity * 0.08) + (isSelected ? 0.12 : 0);
                  obj.material.emissiveIntensity += (targetEm - obj.material.emissiveIntensity) * 0.08;
                }
              }
            });
          }
        } else {
          const frame = group.getObjectByName('sculptureFrame');
          if (!rm) {
            group.rotation.y = Math.sin(elapsed * 0.45 + phase) * 0.22;
            if (frame) {
              frame.rotation.z += isSelected || isHovered ? 0.008 : 0.003;
            }
          }
        }

        // Project 3D position -> 2D screen coords for crisp floating HTML labels
        projVec.copy(group.position);
        projVec.y -= nextScale * 0.92;
        projVec.project(camera);
        projections.set(id, {
          id,
          kind: 'org',
          x: (projVec.x * 0.5 + 0.5) * w,
          y: (-projVec.y * 0.5 + 0.5) * h,
          visible: projVec.z < 1,
          dimmed: Boolean(selOrg && !isSelected),
          focused: isSelected,
        });
      });

      // Update Project Sculptures & Sequential Glowing Beams
      let pIdx = 0;
      projectMeshes.forEach(({ group, targetPos }, id) => {
        const isSelected = selProj === id;
        const isHovered = hovId === id;

        let tx = targetPos.x;
        let ty = targetPos.y + (rm ? 0 : Math.sin(elapsed * 1.2 + pIdx * 0.9) * 0.08);
        let tz = targetPos.z;
        let tScale = 1.0;

        if (selProj) {
          if (isSelected) {
            // Focal project moves to left-center for large tree PRs or center for radial PRs
            tx = treeLayout ? -2.35 : 0;
            ty = treeLayout ? -0.15 : 0.15;
            tz = 1.85;
            tScale = 1.38;
          } else {
            tx = targetPos.x * 1.15;
            ty = targetPos.y * 1.15;
            tz = -1.6;
            tScale = 0.45;
          }
        } else if (isHovered) {
          tScale = 1.22;
          tz += 0.3;
        }

        const delayGate = Math.max(0, Math.min(1, (focusAge - pIdx * 0.07) * 3.2));
        const speed = rm ? 0.35 : 0.1;
        group.position.x += (tx - group.position.x) * speed;
        group.position.y += (ty - group.position.y) * speed;
        group.position.z += (tz - group.position.z) * speed;
        const ns = group.scale.x + (tScale * delayGate - group.scale.x) * speed;
        group.scale.setScalar(Math.max(0.001, ns));

        if (!rm) {
          group.rotation.y += isSelected || isHovered ? 0.018 : 0.009;
          group.rotation.x = Math.sin(elapsed * 0.9 + pIdx) * 0.2;
        }

        projVec.copy(group.position);
        projVec.y -= Math.max(0.55, ns * 0.62);
        projVec.project(camera);
        projections.set(id, {
          id,
          kind: 'project',
          x: (projVec.x * 0.5 + 0.5) * w,
          y: (-projVec.y * 0.5 + 0.5) * h,
          visible: projVec.z < 1 && delayGate > 0.25,
          dimmed: Boolean(selProj && !isSelected),
          focused: isSelected,
        });
        pIdx++;
      });

      // Sequential beam ignition & traveling light pulses
      projectBeams.forEach((b) => {
        const beamMat = b.mesh.material as THREE.MeshBasicMaterial;
        const pulseMat = b.pulse.material as THREE.MeshBasicMaterial;
        const reveal = Math.max(0, Math.min(1, (focusAge - b.index * 0.08) * 2.5));
        const targetOp = selProj ? 0.08 : 0.55 * reveal;
        beamMat.opacity += (targetOp - beamMat.opacity) * 0.12;
        pulseMat.opacity = selProj ? 0 : 0.92 * reveal;
        if (!rm && pulseMat.opacity > 0.05) {
          const u = ((elapsed * 0.42 + b.index * 0.19) % 1 + 1) % 1;
          const pt = b.curve.getPointAt(u);
          if (pt) b.pulse.position.copy(pt);
        }
      });

      callbacksRef.current.onProjectionsUpdate(projections);
      renderer.render(scene, camera);

      window.__CONSTELLATION_PERF__ = {
        dwModel: dwModelMode,
        quality,
        dpr,
        dwInitMs,
        dwTriangles,
        sceneDrawCalls: renderer.info.render.calls,
        sceneTriangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      heroRotStates.forEach((st) => {
        if (st.singleClickTimer) clearTimeout(st.singleClickTimer);
      });
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onWindowBlur);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry?.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
      proceduralDwHandle?.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [orgs]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full"
      aria-label="Interactive 3D Open Source Constellation Canvas"
    />
  );
}
