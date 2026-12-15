import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { ConstellationOrg, ConstellationProject } from './constellationData';
import {
  BACKDROP_PRESETS,
  CONSTELLATION_THEME,
  DEFAULT_BACKDROP_TONE,
  type BackdropTone,
} from './constellationTheme';
import { GALLERY_IVORY } from '../../data/theme';
import {
  DEFAULT_PARTICLE_TUNING,
  type ParticleTuningConfig,
} from './particles/particleTuning';
import {
  DEFAULT_DATAWHALE_CONFIG,
  type DatawhaleQuality,
} from './proceduralDatawhale';
import { createLivingOrgParticles } from './particles/orgParticleBuilders';
import { createParticleFlowSystem } from './particles/particleFlowSystem';
import {
  createParticleProjectNode,
  createProjectParticleStream,
  type ParticleProjectNodeHandle,
  type ProjectParticleStreamHandle,
} from './particles/particleProjectNodes';
import type { ParticleSculptureHandle, ParticleSculptureStats } from './particles/types';
import { type ProceduralSculptureHandle } from './proceduralOrgSculptures';

declare global {
  interface Window {
    __CONSTELLATION_PERF__?: {
      allProcedural: boolean;
      dwMode: 'particle' | 'solid';
      quality: DatawhaleQuality;
      dpr: number;
      totalInitMs: number;
      totalSculptureTriangles: number;
      totalUniverseParticles: number;
      flowParticles: number;
      dwParticles: ParticleSculptureStats | null;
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
  backdropTone?: BackdropTone;
  tuning?: ParticleTuningConfig;
  paused?: boolean;
  onSelectOrg: (orgId: string) => void;
  onSelectProject: (projectId: string) => void;
  onHoverChange: (id: string | null, kind: 'org' | 'project' | null) => void;
  onProjectionsUpdate: (nodes: Map<string, ProjectedNode>) => void;
  onWebGLUnavailable: () => void;
}

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envCfg = CONSTELLATION_THEME.three.env;
  // Deeper cool-slate studio dome prevents milky Fresnel washout while focused softboxes carve crisp specular highlights
  envScene.background = new THREE.Color(envCfg.domeBackground);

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

  // Broad, softly diffused gallery studio softboxes (eliminates harsh plastic specular blobs)
  makeBox(envCfg.topSoftbox, [11, 6], [2.5, 9.5, 4.5], [Math.PI / 2.2, 0, -0.25]);
  makeBox(envCfg.warmKeyRibbon, [7, 9], [11.5, 3.0, 4.2], [0, -Math.PI / 2.2, 0]);
  makeBox(envCfg.coolFillRibbon, [8, 9], [-11.5, 2.0, 3.6], [0, Math.PI / 2.2, 0]);
  makeBox(envCfg.backRimRibbon, [9, 4], [-2.0, 5.5, -10.0], [0.35, 0, 0]);
  // Soft neutral floor bounce
  makeBox(envCfg.floorBounce, [18, 18], [0, -9.5, 0], [-Math.PI / 2, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.068);
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

// Default front-facing angle with gentle 12-deg turn for immediate official Datawhale logo recognition
const DEFAULT_DW_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(-0.04, 0.21, 0, 'YXZ')
);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_X = new THREE.Vector3(1, 0, 0);

interface HeroSculptureSpec {
  defaultQuat: THREE.Quaternion;
}

const HERO_SCULPTURE_SPECS: Record<string, HeroSculptureSpec> = {
  datawhalechina: {
    defaultQuat: DEFAULT_DW_QUAT.clone(),
  },
  'stepfun-ai': {
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, -0.24, 0, 'YXZ')),
  },
  ZXJC: {
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.04, -0.28, 0, 'YXZ')),
  },
  tensorlayer: {
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, -0.56, 0, 'YXZ')),
  },
  'BUPT-GAMMA': {
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.36, 0, 'YXZ')),
  },
  TsinghuaC3I: {
    defaultQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, -0.34, 0, 'YXZ')),
  },
};

function buildProceduralOrgSlot(
  org: ConstellationOrg,
  spec: HeroSculptureSpec,
  handle: ProceduralSculptureHandle
): THREE.Group {
  // Layer 1: WorldAnchor (controls constellation world position & focus transition)
  const worldAnchor = new THREE.Group();
  worldAnchor.name = `${org.id}_WorldAnchor`;
  worldAnchor.userData = { nodeKind: 'org', nodeId: org.id, isHeroSculpture: true };

  // Layer 2: FloatPivot (decoupled zero-gravity drift — never overwrites user rotation)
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

  // Layer 4: ModelRoot (holds pure Three.js procedural sculpture)
  const modelRoot = new THREE.Group();
  modelRoot.name = 'heroModelRoot';
  userRotationPivot.add(modelRoot);

  handle.group.traverse((obj) => {
    obj.userData = { nodeKind: 'org', nodeId: org.id };
  });
  modelRoot.add(handle.group);

  return worldAnchor;
}

function buildFallbackOrgNode(org: ConstellationOrg): THREE.Group {
  const group = new THREE.Group();
  group.userData = { nodeKind: 'org', nodeId: org.id };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 28, 20),
    new THREE.MeshPhysicalMaterial({
      color: org.accentHex,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.85,
      envMapIntensity: 1.0,
    })
  );
  mesh.userData = { nodeKind: 'org', nodeId: org.id };
  group.add(mesh);
  return group;
}

export default function ThreeConstellationStage({
  orgs,
  selectedOrgId,
  selectedProjectId,
  hoveredId,
  projectHasTreeLayout,
  reducedMotion,
  backdropTone = DEFAULT_BACKDROP_TONE,
  tuning = DEFAULT_PARTICLE_TUNING,
  paused = false,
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
    backdropTone,
    tuning,
    paused,
  });
  stateRef.current = {
    selectedOrgId,
    selectedProjectId,
    hoveredId,
    projectHasTreeLayout,
    reducedMotion,
    backdropTone,
    tuning,
    paused,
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
    const dwMode: 'particle' | 'solid' = params.get('dwMode') === 'solid' ? 'solid' : 'particle';
    const rawQuality = params.get('quality');
    const quality: DatawhaleQuality =
      rawQuality === 'low' || rawQuality === 'medium' || rawQuality === 'high'
        ? rawQuality
        : 'high';
    const dprCap = quality === 'low' ? 1.25 : quality === 'medium' ? 1.5 : 1.75;

    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 0);
    const themeThree = CONSTELLATION_THEME.three;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = themeThree.toneMappingExposure;
    // Shadow map disabled: eliminates heavy grounded floor shadows & cuts per-frame GPU pass for true weightless space floating
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Transparent WebGL canvas lets the multi-layered #F5F9FF -> #E5F1FF spatial field breathe behind sculptures
    scene.background = null;
    const brightFogColor = new THREE.Color(themeThree.brightFogColor);
    const darkFogColor = new THREE.Color(themeThree.darkFogColor);
    scene.fog = new THREE.FogExp2(themeThree.brightFogColor, themeThree.fogDensity);

    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80
    );
    camera.position.set(0, 0.18, 11.4);

    // Calibrated 3-Point Studio Lighting (vivid base colors + crisp contour depth without washing out resin)
    const lCfg = themeThree.lights;
    const hemiLight = new THREE.HemisphereLight(lCfg.hemiSky, lCfg.hemiGround, lCfg.hemiIntensity);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(lCfg.keyColor, lCfg.keyIntensity);
    keyLight.position.set(5.5, 7.5, 8.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(lCfg.fillColor, lCfg.fillIntensity);
    fillLight.position.set(-7, 1.5, 5.5);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(lCfg.rimColor, lCfg.rimIntensity, 24);
    rimLight.position.set(-2.5, 4.2, -3.5);
    scene.add(rimLight);

    const focusSpot = new THREE.PointLight('#ffffff', 0, 15);
    focusSpot.position.set(0, 2.8, 4.8);
    scene.add(focusSpot);

    // Dedicated Datawhale edge-rim accent light (carves clean contour separation without overexposing silhouette)
    const datawhaleRimLight = new THREE.PointLight(lCfg.datawhaleRimColor, lCfg.datawhaleRimIntensity, 9.5);
    datawhaleRimLight.position.set(-4.3, 2.2, -1.2);
    scene.add(datawhaleRimLight);

    let totalInitMs = 0;
    let totalSculptureTriangles = 0;
    let totalUniverseParticles = 0;
    const proceduralHandles: ProceduralSculptureHandle[] = [];
    const orgParticleHandles = new Map<string, ParticleSculptureHandle>();

    // Build All 6 Organization Living Particle Sculptures (with ?dwMode=solid kept for comparison)
    const orgMeshes = new Map<string, THREE.Group>();
    const orgMap = new Map<string, ConstellationOrg>();
    orgs.forEach((org, i) => {
      orgMap.set(org.id, org);
      const heroSpec = HERO_SCULPTURE_SPECS[org.id];
      let sculpture: THREE.Group;
      if (heroSpec) {
        const pHandle = createLivingOrgParticles(org.id, quality);
        if (pHandle) {
          orgParticleHandles.set(org.id, pHandle);
          sculpture = buildProceduralOrgSlot(org, heroSpec, {
            group: pHandle.group,
            buildMs: pHandle.stats.buildMs,
            triangles: 0,
            dispose: pHandle.dispose,
          });
          totalInitMs += pHandle.stats.buildMs;
          totalUniverseParticles += pHandle.stats.totalCount;
        } else {
          sculpture = buildFallbackOrgNode(org);
        }
      } else {
        sculpture = buildFallbackOrgNode(org);
      }
      // Subtle dignified float-in offset
      sculpture.position.set(org.position[0], org.position[1] - 0.32, org.position[2] - 0.45);
      sculpture.scale.setScalar(org.scale * 0.86);
      sculpture.userData.phase = i * 1.15;
      scene.add(sculpture);
      orgMeshes.set(org.id, sculpture);
    });
    totalInitMs = Number(totalInitMs.toFixed(2));

    // Full Inter-Organization OKLab Perceptual-Gradient Particle Flow Network
    const particleFlowSystem = createParticleFlowSystem(orgs, quality);
    scene.add(particleFlowSystem.group);
    totalUniverseParticles += particleFlowSystem.particleCount;

    // Subtle Coalescing / Floating Atmospheric Particles distributed around org sculptures & real flow paths
    const particleCount = 130;
    const particlePos = new Float32Array(particleCount * 3);
    const particleTargets = new Float32Array(particleCount * 3);
    const particleColors = new Float32Array(particleCount * 3);
    const galleryPalette = [
      GALLERY_IVORY.glacierBlue,
      GALLERY_IVORY.ultramarine,
      GALLERY_IVORY.violet,
      GALLERY_IVORY.vermilion,
      GALLERY_IVORY.amberGold,
    ].map((hex) => new THREE.Color(hex));
    const zxjcPos = orgMap.get('ZXJC')?.position ?? [0, 0, 0];
    for (let i = 0; i < particleCount; i++) {
      let tx: number;
      let ty: number;
      let tz: number;
      if (i < 84 && orgs.length > 0) {
        const anchor = orgs[i % orgs.length];
        const theta = Math.random() * Math.PI * 2;
        const rad = 1.05 + Math.random() * 1.45;
        tx = anchor.position[0] + Math.cos(theta) * rad;
        ty = anchor.position[1] + Math.sin(theta) * rad * 0.82;
        tz = anchor.position[2] + (Math.random() - 0.5) * 1.6 - 0.35;
      } else if (orgs.length > 1) {
        const anchor = orgs[i % orgs.length];
        const t = 0.15 + Math.random() * 0.7;
        tx = zxjcPos[0] + (anchor.position[0] - zxjcPos[0]) * t + (Math.random() - 0.5) * 0.9;
        ty = zxjcPos[1] + (anchor.position[1] - zxjcPos[1]) * t + (Math.random() - 0.5) * 0.8;
        tz = zxjcPos[2] + (anchor.position[2] - zxjcPos[2]) * t - 0.65 + (Math.random() - 0.5) * 1.2;
      } else {
        tx = (Math.random() - 0.5) * 10;
        ty = (Math.random() - 0.5) * 6;
        tz = (Math.random() - 0.5) * 4 - 1.2;
      }
      particleTargets[i * 3] = tx;
      particleTargets[i * 3 + 1] = ty;
      particleTargets[i * 3 + 2] = tz;

      particlePos[i * 3] = tx * 1.35;
      particlePos[i * 3 + 1] = ty * 1.35;
      particlePos[i * 3 + 2] = tz - 1.8;

      const c = galleryPalette[i % galleryPalette.length];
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

    // Pre-built Project Particle Sculptures & OKLab Org -> Project Particle Streams (ZERO click hitch!)
    const projectGroup = new THREE.Group();
    scene.add(projectGroup);

    interface CachedProjectEntry {
      id: string;
      group: THREE.Group;
      handle: ParticleProjectNodeHandle;
      stream: ProjectParticleStreamHandle;
      targetPos: THREE.Vector3;
      project: ConstellationProject;
      index: number;
    }

    interface OrgProjectPool {
      container: THREE.Group;
      entries: CachedProjectEntry[];
    }

    const orgProjectPools = new Map<string, OrgProjectPool>();
    orgs.forEach((org) => {
      const container = new THREE.Group();
      container.visible = false;
      const entries: CachedProjectEntry[] = [];
      const count = org.projects.length;
      const streamStart = new THREE.Vector3(0, 0.2, 0.85);

      org.projects.forEach((proj, idx) => {
        const pHandle = createParticleProjectNode(proj, idx, org.accentHex);
        const pGroup = pHandle.group;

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
        pGroup.position.copy(streamStart);
        container.add(pGroup);

        const stream = createProjectParticleStream(
          org.accentHex,
          proj.colorHex,
          streamStart,
          targetPos,
          idx
        );
        container.add(stream.points);

        entries.push({
          id: proj.id,
          group: pGroup,
          handle: pHandle,
          stream,
          targetPos,
          project: proj,
          index: idx,
        });
      });

      projectGroup.add(container);
      orgProjectPools.set(org.id, { container, entries });
    });

    // Pre-compile all WebGL shaders (including hidden project pools) ONCE on init so clicks have 0ms compile stall!
    orgProjectPools.forEach((pool) => {
      pool.container.visible = true;
    });
    renderer.compile(scene, camera);
    orgProjectPools.forEach((pool) => {
      pool.container.visible = false;
    });

    let activeProjectOrgId: string | null = null;
    let activeProjectEntries: CachedProjectEntry[] = [];

    const hideAllProjectPools = () => {
      orgProjectPools.forEach((pool) => {
        pool.container.visible = false;
      });
      activeProjectEntries = [];
    };

    const activateOrgProjects = (orgId: string) => {
      hideAllProjectPools();
      const pool = orgProjectPools.get(orgId);
      if (!pool) return;
      const originGrp = orgMeshes.get(orgId);
      const launchPos = originGrp ? originGrp.position : new THREE.Vector3(0, 0.2, 0.85);
      pool.entries.forEach((entry) => {
        entry.group.position.copy(launchPos);
        entry.group.scale.setScalar(1.0);
      });
      pool.container.visible = true;
      activeProjectEntries = pool.entries;
    };

    const disposeAllProjectPools = () => {
      orgProjectPools.forEach((pool) => {
        pool.entries.forEach((entry) => {
          entry.handle.dispose();
          entry.stream.dispose();
        });
      });
      orgProjectPools.clear();
      activeProjectEntries = [];
    };

    // Pointer / Raycasting & Datawhale Arcball Quaternion Drag state
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(99, 99);
    const mouseParallax = { x: 0, y: 0 };
    let isPointerDown = false;
    let pointerDownPos = { x: 0, y: 0 };

    // Free 360-deg Arcball Quaternion rotation controllers for all procedural organization sculptures
    const ROTATE_SENSITIVITY = 0.0085; // rad per px (~370px = 180deg full turn to back)
    const DRAG_THRESHOLD = 6; // px
    const MAX_INERTIA_SPEED = 7.2; // rad/s (restrained, never spins like a top)
    const DBLCLICK_WINDOW_MS = 145;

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
        activeProjectEntries.forEach(({ group }) => targets.push(group));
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

    let stageW = Math.max(1, container.clientWidth);
    let stageH = Math.max(1, container.clientHeight);
    const onResize = () => {
      if (!container) return;
      stageW = Math.max(1, container.clientWidth);
      stageH = Math.max(1, container.clientHeight);
      camera.aspect = stageW / stageH;
      camera.updateProjectionMatrix();
      renderer.setSize(stageW, stageH);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', onResize);

    // Animation loop with visibility gating & zero per-frame scratch allocations
    let rafId = 0;
    let isRunning = false;
    let isVisible = true;
    const startTime = performance.now();
    let prevFrameTime = startTime;
    let theaterProgress = 0; // 0 = bright overview, 1 = theater darkened
    let focusAge = 0;
    let perfPublished = false;
    const isDebugPerf =
      typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';
    let lastDebugPerfAt = 0;

    // Pre-allocated scratch objects reused every frame (zero GC churn)
    const scratchFogColor = new THREE.Color();
    const scratchMouseVel = new THREE.Vector3();
    const scratchDragAngVel = new THREE.Vector3();
    const scratchFlowMouseWorld = new THREE.Vector3(99, 99, 0);
    const projections = new Map<string, ProjectedNode>();
    let activeSelectedProjectId: string | null = null;
    const projectBurstElapsed = new Map<string, number>();
    let dwProximity = 0;
    const orgBurstElapsed = new Map<string, number>();
    interface OrgPhysicsState {
      active: number;
      activeVel: number;
      lastMouseLocal: THREE.Vector3;
      mouseVelLocal: THREE.Vector3;
      dragAngVel: THREE.Vector3;
      dragAngAccel: THREE.Vector3;
      hasMouse: boolean;
    }
    const orgPhysics = new Map<string, OrgPhysicsState>();
    const mouseWorldVec = new THREE.Vector3();
    const mouseLocalVec = new THREE.Vector3();
    const mouseRayDir = new THREE.Vector3();
    const burstFlowDirVec = new THREE.Vector3();
    const projVec = new THREE.Vector3();
    syncDatawhaleDomState();

    const stopLoop = () => {
      if (isRunning) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        isRunning = false;
      }
    };

    const startLoop = () => {
      if (!isRunning && isVisible && !document.hidden) {
        isRunning = true;
        prevFrameTime = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const animate = (now: number) => {
      if (!isVisible || document.hidden) {
        isRunning = false;
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);

      if (stateRef.current.paused) {
        prevFrameTime = now;
        return;
      }

      const dt = Math.max(0.001, Math.min(0.05, (now - prevFrameTime) * 0.001));
      prevFrameTime = now;
      const elapsed = Math.max(0, (now - startTime) * 0.001);
      const entranceT = 0.86 + Math.min(1, elapsed / 0.75) * 0.14;
      const {
        selectedOrgId: selOrg,
        selectedProjectId: selProj,
        hoveredId: hovId,
        projectHasTreeLayout: treeLayout,
        reducedMotion: rm,
        backdropTone: curBackdrop,
        tuning: curTuning,
      } = stateRef.current;

      // Sync project meshes & trigger instant all-org burst whenever selectedOrg changes (enter OR return!)
      if (selOrg !== activeProjectOrgId) {
        activeProjectOrgId = selOrg;
        focusAge = 0;
        activeSelectedProjectId = null;
        projectBurstElapsed.clear();
        // Every org sculpture explodes simultaneously so particles visibly converge into the focused org (or bloom back out on return)
        orgMeshes.forEach((_, orgKey) => {
          orgBurstElapsed.set(orgKey, 0.001);
        });
        if (selOrg) {
          activateOrgProjects(selOrg);
        } else {
          hideAllProjectPools();
        }
      }
      if (selProj !== activeSelectedProjectId) {
        activeSelectedProjectId = selProj;
        // When an org has multiple projects, other project orbs burst away cleanly on selection;
        // for a single-project org, skip re-bursting the sole orb that just finished coalescing.
        if (activeProjectEntries.length > 1) {
          activeProjectEntries.forEach((entry) => {
            if (!selProj || entry.id !== selProj) {
              projectBurstElapsed.set(entry.id, 0.001);
            }
          });
        }
      }
      if (selOrg) focusAge += dt;

      // Smooth theater dimming choreography (keeps WebGL canvas transparent so CSS atmospheric field shines through)
      const targetTheater = selOrg ? 1 : 0;
      theaterProgress += (targetTheater - theaterProgress) * (rm ? 0.35 : 0.075);

      brightFogColor.set(BACKDROP_PRESETS[curBackdrop].fogHex);
      scratchFogColor.copy(brightFogColor).lerp(darkFogColor, theaterProgress);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scratchFogColor);
        scene.fog.density = themeThree.fogDensity + theaterProgress * 0.022;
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

      hemiLight.intensity = lCfg.hemiIntensity - theaterProgress * 0.55;
      keyLight.intensity = lCfg.keyIntensity - theaterProgress * 0.25;
      fillLight.intensity = lCfg.fillIntensity - theaterProgress * 0.15;
      focusSpot.intensity = theaterProgress * 1.9;

      // Datawhale dedicated rim spotlight tracks its world position & intensifies subtly on hover/focus
      if (dwGroup) {
        datawhaleRimLight.position.set(
          dwGroup.position.x - 1.15,
          dwGroup.position.y + 1.15,
          dwGroup.position.z - 1.35
        );
        const isDwFocused = selOrg === 'datawhalechina';
        const targetRim = isDwFocused ? 2.4 : lCfg.datawhaleRimIntensity + dwProximity * 0.85;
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

      // World-space cursor position for local flow bending & atmospheric particle clustering
      const hasPointer = Math.abs(pointer.x) <= 1.02 && Math.abs(pointer.y) <= 1.02;
      const flowMouseActive = rm || !hasPointer ? 0 : 1;
      const mwX = mouseParallax.x * 5.2;
      const mwY = mouseParallax.y * 3.1;
      scratchFlowMouseWorld.set(mwX, mwY, 0.25);

      // Multi-depth coalescing atmospheric particles (local mouse clustering + restrained parallax air)
      const pAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        const ix = i * 3;
        const depthFactor = i % 3 === 0 ? 0.20 : 0.08;
        let tx = particleTargets[ix] + (rm ? 0 : mouseParallax.x * depthFactor);
        let ty = particleTargets[ix + 1] + (rm ? 0 : Math.sin(elapsed * 0.48 + i) * 0.14);
        const tz = particleTargets[ix + 2];
        if (flowMouseActive > 0.5) {
          const dx = mwX - tx;
          const dy = mwY - ty;
          const d2 = dx * dx + dy * dy;
          if (d2 < 6.25) {
            const pull = Math.exp(-d2 * 0.48) * 0.34;
            tx += dx * pull - dy * pull * 0.22;
            ty += dy * pull + dx * pull * 0.22;
          }
        }
        pAttr.array[ix] += (tx - pAttr.array[ix]) * 0.04;
        pAttr.array[ix + 1] += (ty - pAttr.array[ix + 1]) * 0.04;
        pAttr.array[ix + 2] += (tz - pAttr.array[ix + 2]) * 0.04;
      }
      pAttr.needsUpdate = true;
      particleMat.opacity = 0.44 - theaterProgress * 0.16;

      projections.clear();
      const w = stageW;
      const h = stageH;

      // Update OKLab Gradient Inter-Org Particle Flow Network
      particleFlowSystem.update({
        elapsed,
        pixelRatio: dpr,
        viewportHeight: h,
        cameraFovDeg: camera.fov,
        reducedMotion: rm,
        hoveredOrgId: hovId && orgMap.has(hovId) ? hovId : null,
        selectedOrgId: selOrg,
        theaterProgress,
        visibilityScale: curTuning.flowVisibility,
        mouseWorld: scratchFlowMouseWorld,
        mouseActive: flowMouseActive,
      });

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
            // Smooth continuous single-motion glide from frame 0 while bursting (zero 0.22s hard stall!)
            const glideT = rm ? 1 : 1 - Math.pow(1 - Math.min(1, focusAge / 0.72), 3);
            const destX = selProj ? (treeLayout ? -3.45 : -2.65) : 0;
            const destY = selProj ? 1.55 : 0.2 + (rm ? 0 : Math.sin(elapsed * 1.1) * 0.06);
            const destZ = selProj ? 0.3 : 0.95;
            const destScale = selProj ? org.scale * 0.78 : org.scale * 1.06;
            tx = org.position[0] + (destX - org.position[0]) * glideT;
            ty = org.position[1] + (destY - org.position[1]) * glideT;
            tz = org.position[2] + (destZ - org.position[2]) * glideT;
            tScale = org.scale + (destScale - org.scale) * glideT;
          } else {
            // Unselected orgs explode and rush inward to converge into the focused org, dissolving cleanly
            const convergeT = rm ? 1 : Math.min(1, focusAge / 0.55);
            const destX = selProj ? (treeLayout ? -3.45 : -2.65) : 0;
            const destY = selProj ? 1.55 : 0.2;
            const destZ = selProj ? 0.3 : 0.75;
            tx = org.position[0] + (destX - org.position[0]) * convergeT * 0.85;
            ty = org.position[1] + (destY - org.position[1]) * convergeT * 0.85;
            tz = org.position[2] + (destZ - org.position[2]) * convergeT * 0.85;
            tScale = 0.001;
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
              if (Math.hypot(rotState.velYaw, rotState.velPitch) < 0.015) {
                rotState.velYaw = 0;
                rotState.velPitch = 0;
              }
              if (id === 'datawhalechina') syncDatawhaleDomState();
            }
          }

          // 2. Slow, irregular, inertial zero-gravity drift on FloatPivot (incommensurate harmonics — never mechanical sine)
          const dwCfg = DEFAULT_DATAWHALE_CONFIG;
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
          visible: projVec.z < 1 && (!selOrg || isSelected),
          dimmed: Boolean(selOrg && !isSelected),
          focused: isSelected,
        });
      });

      // Update Pre-Cached Particle-Assembled Project Sculptures & OKLab Project Particle Streams (0ms hitch!)
      activeProjectEntries.forEach((entry) => {
        const { id, group, handle, stream, targetPos, index: pIdx } = entry;
        const isSelected = selProj === id;
        const isHovered = hovId === id;

        let tx = targetPos.x;
        let ty = targetPos.y + (rm ? 0 : Math.sin(elapsed * 1.2 + pIdx * 0.9) * 0.08);
        let tz = targetPos.z;
        let tScale = 1.0;

        if (selProj) {
          const destX = treeLayout ? -2.35 : 0;
          const destY = treeLayout ? -0.15 : 0.15;
          const destZ = 1.85;
          if (isSelected) {
            tx = destX;
            ty = destY;
            tz = destZ;
            tScale = 1.32;
          } else {
            // Unselected projects burst & rush inward to converge into the selected project, dissolving completely!
            tx = destX;
            ty = destY;
            tz = destZ - 0.35;
            tScale = 0.001;
          }
        } else if (isHovered) {
          tScale = 1.18;
          tz += 0.28;
        }

        // Smooth particle coalescence directly out of parent org burst (no pop-in scale jump!)
        const assembleGate = rm ? 1 : Math.max(0, Math.min(1, (focusAge - 0.06 - pIdx * 0.055) / 0.62));
        const posLerp = rm ? 0.38 : 1 - Math.exp(-dt * 6.8);
        group.position.x += (tx - group.position.x) * posLerp;
        group.position.y += (ty - group.position.y) * posLerp;
        group.position.z += (tz - group.position.z) * posLerp;
        const ns = group.scale.x + (tScale - group.scale.x) * posLerp;
        group.scale.setScalar(Math.max(0.01, ns));

        if (!rm) {
          group.rotation.y += (isSelected || isHovered ? 0.95 : 0.48) * dt;
          group.rotation.x = Math.sin(elapsed * 0.85 + pIdx) * 0.18;
        }

        // Instant smooth project-orb burst -> PR card coalescence pulse when clicked
        let projBurst = 0;
        const pbAge = projectBurstElapsed.get(id);
        if (pbAge !== undefined) {
          const nextAge = pbAge + dt;
          if (nextAge < 1.05) {
            projectBurstElapsed.set(id, nextAge);
            const r = nextAge / 0.16;
            projBurst = r * Math.exp(1 - r);
          } else {
            projectBurstElapsed.delete(id);
          }
        }

        handle.update({
          elapsed,
          pixelRatio: dpr,
          viewportHeight: h,
          cameraFovDeg: camera.fov,
          reducedMotion: rm,
          assembleProgress: assembleGate,
          burstProgress: projBurst,
          isHovered,
          isSelected,
        });

        // Unified OKLab gradient flowing particle stream (replaces solid TubeGeometry + white sphere)
        const streamReveal = rm ? 1 : Math.max(0, Math.min(1, (focusAge - pIdx * 0.05) / 0.55));
        stream.update({
          elapsed,
          pixelRatio: dpr,
          viewportHeight: h,
          cameraFovDeg: camera.fov,
          reducedMotion: rm,
          reveal: streamReveal,
          dimFactor: selProj ? (isSelected ? 0.55 : 0.0) : 1.0,
        });

        projVec.copy(group.position);
        projVec.y -= Math.max(0.58, ns * 0.65);
        projVec.project(camera);
        projections.set(id, {
          id,
          kind: 'project',
          x: (projVec.x * 0.5 + 0.5) * w,
          y: (-projVec.y * 0.5 + 0.5) * h,
          visible: projVec.z < 1 && assembleGate > 0.22 && (!selProj || isSelected),
          dimmed: Boolean(selProj && !isSelected),
          focused: isSelected,
        });
      });

      // Update ALL 6 Organization Living Particle Sculptures:
      // - Under-damped spring mouse attraction + viscous velocity wake
      // - Drag-rotation internal matter lag & elastic catch-up
      // - Dramatic 5-stage directional click burst & reassembly
      orgParticleHandles.forEach((pHandle, id) => {
        const grp = orgMeshes.get(id);
        const rotState = heroRotStates.get(id);
        let phys = orgPhysics.get(id);
        if (!phys) {
          phys = {
            active: 0,
            activeVel: 0,
            lastMouseLocal: new THREE.Vector3(),
            mouseVelLocal: new THREE.Vector3(),
            dragAngVel: new THREE.Vector3(),
            dragAngAccel: new THREE.Vector3(),
            hasMouse: false,
          };
          orgPhysics.set(id, phys);
        }

        let targetActive = 0;
        mouseLocalVec.set(99, 99, 0);

        if (grp && pointer.x < 50 && activeDragOrgId !== id) {
          projVec.copy(grp.position).project(camera);
          const ndcDist = Math.hypot(pointer.x - projVec.x, pointer.y - projVec.y);
          const rawProx = Math.max(0, 1 - ndcDist / 0.62);
          targetActive = hovId === id ? 1.0 : rawProx;

          mouseRayDir.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize();
          const tPlane = (grp.position.z - camera.position.z) / (mouseRayDir.z || -1);
          mouseWorldVec.copy(camera.position).addScaledVector(mouseRayDir, tPlane);
          pHandle.group.updateWorldMatrix(true, false);
          mouseLocalVec.copy(mouseWorldVec);
          pHandle.group.worldToLocal(mouseLocalVec);

          if (phys.hasMouse && targetActive > 0.05) {
            const vx = Math.max(-1.6, Math.min(1.6, (mouseLocalVec.x - phys.lastMouseLocal.x) / Math.max(0.008, dt) * 0.14));
            const vy = Math.max(-1.6, Math.min(1.6, (mouseLocalVec.y - phys.lastMouseLocal.y) / Math.max(0.008, dt) * 0.14));
            phys.mouseVelLocal.x += (vx - phys.mouseVelLocal.x) * 0.25;
            phys.mouseVelLocal.y += (vy - phys.mouseVelLocal.y) * 0.25;
          } else {
            phys.mouseVelLocal.multiplyScalar(0.86);
          }
          phys.lastMouseLocal.copy(mouseLocalVec);
          phys.hasMouse = true;
        } else {
          phys.mouseVelLocal.multiplyScalar(0.84);
          phys.hasMouse = false;
        }

        // Under-damped spring for fluid elastic rebound when pointer leaves
        const stiffness = targetActive > phys.active ? 55 : 22;
        const damping = targetActive > phys.active ? 10 : 5.2;
        const accel = (targetActive - phys.active) * stiffness - phys.activeVel * damping;
        phys.activeVel += accel * dt;
        phys.active = Math.max(-0.18, Math.min(1.25, phys.active + phys.activeVel * dt));

        // Under-damped spring for 3D rotational angular-velocity drag-lag (organic overshoot catch-up on release!)
        const targetAngX = rotState ? Math.max(-5.0, Math.min(5.0, rotState.velPitch)) : 0;
        const targetAngY = rotState ? Math.max(-5.0, Math.min(5.0, rotState.velYaw)) : 0;
        const lagStiff = 46;
        const lagDamp = 7.4;
        const axLag = (targetAngX - phys.dragAngVel.x) * lagStiff - phys.dragAngAccel.x * lagDamp;
        const ayLag = (targetAngY - phys.dragAngVel.y) * lagStiff - phys.dragAngAccel.y * lagDamp;
        phys.dragAngAccel.x += axLag * dt;
        phys.dragAngAccel.y += ayLag * dt;
        phys.dragAngVel.x += phys.dragAngAccel.x * dt;
        phys.dragAngVel.y += phys.dragAngAccel.y * dt;

        // Continuous monotonic activation time passed directly to GPU instant-burst dynamics (0..1.85s)
        let activationTime = -1;
        const bAge = orgBurstElapsed.get(id);
        if (bAge !== undefined) {
          const nextAge = bAge + dt;
          if (nextAge < 1.85) {
            orgBurstElapsed.set(id, nextAge);
            activationTime = nextAge;
          } else {
            orgBurstElapsed.delete(id);
          }
        }

        // Directional flow bias: unselected orgs stream inward toward the focused org; focused org expands toward project deployment
        const orgData = orgMap.get(id);
        if (orgData && selOrg && id !== selOrg) {
          burstFlowDirVec.set(-orgData.position[0], -orgData.position[1], 0.95 - orgData.position[2]).normalize();
        } else if (orgData) {
          burstFlowDirVec.set(-orgData.position[0] * 0.35 + 0.4, -orgData.position[1] * 0.25, 0.25).normalize();
        } else {
          burstFlowDirVec.set(1, 0, 0);
        }

        scratchMouseVel.copy(phys.mouseVelLocal).multiplyScalar(curTuning.mouseAttract);
        scratchDragAngVel.copy(phys.dragAngVel).multiplyScalar(curTuning.dragLag);
        pHandle.update({
          elapsed,
          dt,
          pixelRatio: dpr,
          viewportHeight: h,
          cameraFovDeg: camera.fov,
          reducedMotion: rm,
          proximity: Math.max(0, phys.active),
          isFocused: selOrg === id,
          isDragging: activeDragOrgId === id,
          mouseLocal: mouseLocalVec,
          mouseVelLocal: scratchMouseVel,
          mouseActive: phys.active * curTuning.mouseAttract,
          dragAngularVel: scratchDragAngVel,
          activationTime: activationTime >= 0 ? activationTime * curTuning.burstScale : -1,
          burstFlowDir: burstFlowDirVec,
        });
      });

      callbacksRef.current.onProjectionsUpdate(projections);
      renderer.render(scene, camera);

      // Publish perf snapshot once after init (and at 1Hz only when ?debug=1)
      if (!perfPublished || (isDebugPerf && now - lastDebugPerfAt > 1000)) {
        perfPublished = true;
        lastDebugPerfAt = now;
        const dwStats = orgParticleHandles.get('datawhalechina')?.stats ?? null;
        window.__CONSTELLATION_PERF__ = {
          allProcedural: true,
          dwMode,
          quality,
          dpr,
          totalInitMs,
          totalSculptureTriangles,
          totalUniverseParticles,
          flowParticles: particleFlowSystem.particleCount,
          dwParticles: dwStats,
          sceneDrawCalls: renderer.info.render.calls,
          sceneTriangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
        };
      }
    };

    startLoop();

    return () => {
      stopLoop();
      io.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      heroRotStates.forEach((st) => {
        if (st.singleClickTimer) clearTimeout(st.singleClickTimer);
      });
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onWindowBlur);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);

      // Clear single-ownership disposal (no duplicate dispose across scene.traverse + handles)
      particleGeo.dispose();
      particleMat.dispose();
      disposeAllProjectPools();
      proceduralHandles.forEach((h) => h.dispose());
      orgParticleHandles.forEach((h) => h.dispose());
      particleFlowSystem.dispose();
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
