import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ConstellationOrg, ConstellationProject } from './constellationData';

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

function buildDatawhaleSculptureSlot(
  org: ConstellationOrg,
  gltfLoader: GLTFLoader
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { nodeKind: 'org', nodeId: org.id, isHeroSculpture: true };

  // Clean invisible hit volume for reliable raycasting
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.userData = { nodeKind: 'org', nodeId: org.id };
  group.add(hitMesh);

  // Inner inertial holder so mouse & gentle zero-gravity tilt stay smooth
  const modelPivot = new THREE.Group();
  modelPivot.name = 'heroSculpturePivot';
  group.add(modelPivot);

  gltfLoader.load('/models/datawhale-sculpture.glb', (gltf) => {
    const model = gltf.scene;
    model.scale.setScalar(1.06);
    model.traverse((obj) => {
      obj.userData = { nodeKind: 'org', nodeId: org.id };
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mat = obj.material;
        if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
          if (mat.name.includes('GlossyResin')) {
            mat.envMapIntensity = 1.45;
            mat.roughness = 0.11;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.035;
            }
          } else if (mat.name.includes('AquaGlass')) {
            mat.envMapIntensity = 1.75;
            mat.roughness = 0.05;
            if (mat instanceof THREE.MeshPhysicalMaterial) {
              mat.transmission = 0.72;
              mat.ior = 1.48;
              mat.thickness = 0.45;
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.025;
            }
          } else if (mat.name.includes('PearlInlay')) {
            mat.envMapIntensity = 1.25;
          } else if (mat.name.includes('ChromeAccent')) {
            mat.envMapIntensity = 1.6;
          }
          mat.needsUpdate = true;
        }
      }
    });
    modelPivot.add(model);
  });

  return group;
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

    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const brightBg = new THREE.Color('#eef4ff');
    const darkBg = new THREE.Color('#0d1324');
    scene.background = brightBg.clone();
    scene.fog = new THREE.FogExp2('#eef4ff', 0.026);

    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80
    );
    camera.position.set(0, 0.18, 11.4);

    // 3-Point Sculptural Studio Lighting with Soft Cast Shadow
    const hemiLight = new THREE.HemisphereLight('#ffffff', '#94a3b8', 1.1);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8ee', 2.05);
    keyLight.position.set(5.5, 7.5, 8.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.radius = 5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#7dd3fc', 1.05);
    fillLight.position.set(-7, 1.5, 5.5);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight('#bae6fd', 2.2, 24);
    rimLight.position.set(-2.5, 4.2, -3.5);
    scene.add(rimLight);

    const focusSpot = new THREE.PointLight('#ffffff', 0, 14);
    focusSpot.position.set(0, 2.5, 4.8);
    scene.add(focusSpot);

    // Whisper-soft shadow-receiving studio floor plane for zero-gravity floating depth
    const shadowFloorMat = new THREE.ShadowMaterial({ opacity: 0.095 });
    const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), shadowFloorMat);
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.set(0, -2.95, 0);
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);

    const textureLoader = new THREE.TextureLoader();
    const gltfLoader = new GLTFLoader();

    // Build Organization 3D Sculptures (Datawhale uses true Blender GLB sculpture)
    const orgMeshes = new Map<string, THREE.Group>();
    const orgMap = new Map<string, ConstellationOrg>();
    orgs.forEach((org, i) => {
      orgMap.set(org.id, org);
      const sculpture =
        org.id === 'datawhalechina'
          ? buildDatawhaleSculptureSlot(org, gltfLoader)
          : buildOrgSculpture(org, textureLoader);
      // Entrance starting offset (gentle float-up)
      sculpture.position.set(org.position[0], org.position[1] - 0.85, org.position[2] - 1.2);
      sculpture.scale.setScalar(0.01);
      sculpture.userData.phase = i * 1.15;
      scene.add(sculpture);
      orgMeshes.set(org.id, sculpture);
    });

    // Curated Ambient Light Ribbons (subtle subset — not all-to-all hairball)
    const ambientPairs: Array<[string, string]> = [
      ['datawhalechina', 'stepfun-ai'],
      ['datawhalechina', 'BUPT-GAMMA'],
      ['ZXJC', 'stepfun-ai'],
      ['ZXJC', 'TsinghuaC3I'],
      ['BUPT-GAMMA', 'tensorlayer'],
    ];
    const ambientGroup = new THREE.Group();
    const ambientPulses: Array<{ curve: THREE.CatmullRomCurve3; bead: THREE.Mesh; speed: number; offset: number }> = [];

    ambientPairs.forEach(([aId, bId], idx) => {
      const a = orgMap.get(aId);
      const b = orgMap.get(bId);
      if (!a || !b) return;
      const p1 = new THREE.Vector3(...a.position);
      const p2 = new THREE.Vector3(...b.position);
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      mid.z -= 0.9;
      mid.y += idx % 2 === 0 ? 0.45 : -0.35;

      const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.012, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: idx % 2 === 0 ? '#38bdf8' : '#a78bfa',
        transparent: true,
        opacity: 0.24,
      });
      ambientGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 })
      );
      ambientGroup.add(bead);
      ambientPulses.push({ curve, bead, speed: 0.14 + idx * 0.02, offset: idx * 0.21 });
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

    // Pointer / Raycasting state
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(99, 99);
    const mouseParallax = { x: 0, y: 0 };
    let isPointerDown = false;
    let pointerDownPos = { x: 0, y: 0 };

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

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      const picked = pickNode();
      renderer.domElement.style.cursor = picked ? 'pointer' : 'default';
      if (picked) {
        callbacksRef.current.onHoverChange(picked.id, picked.kind);
      } else if (stateRef.current.hoveredId !== null) {
        callbacksRef.current.onHoverChange(null, null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      updatePointer(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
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

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop
    let rafId = 0;
    const startTime = performance.now();
    let theaterProgress = 0; // 0 = bright overview, 1 = theater darkened
    let focusAge = 0;
    const projVec = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;

      const elapsed = Math.max(0, (now - startTime) * 0.001);
      const entranceT = Math.min(1, elapsed / 1.15);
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

      // Smooth theater dimming choreography
      const targetTheater = selOrg ? 1 : 0;
      theaterProgress += (targetTheater - theaterProgress) * (rm ? 0.35 : 0.075);

      const currentBg = brightBg.clone().lerp(darkBg, theaterProgress);
      scene.background = currentBg;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(currentBg);
        scene.fog.density = 0.028 + theaterProgress * 0.026;
      }

      hemiLight.intensity = 1.1 - theaterProgress * 0.62;
      keyLight.intensity = 2.05 - theaterProgress * 0.45;
      fillLight.intensity = 1.05 - theaterProgress * 0.35;
      focusSpot.intensity = theaterProgress * 2.2;
      shadowFloorMat.opacity = (1 - theaterProgress) * 0.095;

      // Gentle camera parallax
      const targetCamX = rm ? 0 : mouseParallax.x * (selOrg ? 0.22 : 0.4);
      const targetCamY = rm ? 0.18 : 0.18 + mouseParallax.y * (selOrg ? 0.16 : 0.28);
      const targetCamZ = selProj ? 10.2 : selOrg ? 10.8 : 11.4;
      camera.position.x += (targetCamX - camera.position.x) * 0.05;
      camera.position.y += (targetCamY - camera.position.y) * 0.05;
      camera.position.z += (targetCamZ - camera.position.z) * 0.06;
      camera.lookAt(0, 0.1, 0);

      // Coalescing atmospheric particles
      const pAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        const ix = i * 3;
        const tx = particleTargets[ix];
        const ty = particleTargets[ix + 1] + (rm ? 0 : Math.sin(elapsed * 0.55 + i) * 0.18);
        const tz = particleTargets[ix + 2];
        pAttr.array[ix] += (tx - pAttr.array[ix]) * 0.04;
        pAttr.array[ix + 1] += (ty - pAttr.array[ix + 1]) * 0.04;
        pAttr.array[ix + 2] += (tz - pAttr.array[ix + 2]) * 0.04;
      }
      pAttr.needsUpdate = true;
      particleMat.opacity = 0.52 - theaterProgress * 0.18;

      // Ambient org-to-org ribbons fade out during theater focus
      ambientGroup.visible = theaterProgress < 0.92;
      ambientGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
          obj.material.opacity = (1 - theaterProgress) * (obj.geometry.type === 'SphereGeometry' ? 0.85 : 0.24);
        }
      });
      if (!rm && ambientGroup.visible) {
        ambientPulses.forEach((p) => {
          const u = ((elapsed * p.speed + p.offset) % 1 + 1) % 1;
          const pt = p.curve.getPointAt(u);
          if (pt) p.bead.position.copy(pt);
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

        // Sculptural motion: Datawhale hero GLB uses subtle inertial 3/4 drift + mouse response;
        // other nodes keep gentle sculptural rotation.
        const heroPivot = group.getObjectByName('heroSculpturePivot');
        if (heroPivot) {
          // Rest at a graceful 3/4 angle (~17deg) so sculptural depth & bevels read immediately
          const baseYaw = isSelected ? 0.22 : 0.3;
          const basePitch = isSelected ? -0.05 : -0.06;
          const targetYaw = rm
            ? baseYaw
            : baseYaw + Math.sin(elapsed * 0.42) * 0.11 + mouseParallax.x * (isHovered ? 0.26 : 0.14);
          const targetPitch = rm
            ? basePitch
            : basePitch + Math.cos(elapsed * 0.36) * 0.04 - mouseParallax.y * (isHovered ? 0.16 : 0.08);
          // Smooth inertial damping (weightless float, never jerky)
          heroPivot.rotation.y += (targetYaw - heroPivot.rotation.y) * 0.045;
          heroPivot.rotation.x += (targetPitch - heroPivot.rotation.x) * 0.045;
          heroPivot.position.y = rm ? 0 : Math.sin(elapsed * 0.68) * 0.06;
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
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry?.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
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
