import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  HOME_3D_CHAPTERS,
  ORGAN_HOTSPOTS,
  SOCIAL_STICKERS,
  type Home3DChapter,
} from '../../data/home3d';
import { localizePath } from '../../i18n/ui';

interface Props {
  locale: 'zh' | 'en';
}

interface ProjectedHotspot {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  organLabel: string;
  pageLabel: string;
  href: string;
  accent: string;
}

/**
 * Generates an Argentina #10 sky-blue & white vertical striped jersey texture
 * for the sculptural preview bust before the user drops in their personal `me.glb`.
 */
function createArgentinaJerseyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#6CB4EE';
    const stripeW = 46;
    for (let x = 0; x < 512; x += stripeW * 2) {
      ctx.fillRect(x, 0, stripeW, 512);
    }
    ctx.fillStyle = '#1B2A4A';
    ctx.fillRect(0, 0, 512, 26);
    // Gold AFA crest accent + #10 chest number
    ctx.fillStyle = '#D4AF37';
    ctx.beginPath();
    ctx.arc(312, 138, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#142038';
    ctx.font = '700 64px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('10', 256, 206);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a sculpted 3D cerebral hemisphere with organic gyri ridges
 * so the Left Brain (Research) and Right Brain (Projects & OSS) are clearly visible
 * through the translucent frosted-glass cranium.
 */
function createBrainHemisphere(
  side: -1 | 1,
  baseColor: number,
  emissiveColor: number,
  disposables: Array<{ dispose: () => void }>
): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: emissiveColor,
    emissiveIntensity: 0.24,
    roughness: 0.42,
    metalness: 0.08,
  });
  disposables.push(mat);

  // Core cerebral lobe volume
  const coreGeo = new THREE.SphereGeometry(0.145, 28, 22);
  const core = new THREE.Mesh(coreGeo, mat);
  core.scale.set(0.76, 0.88, 1.18);
  core.position.set(side * 0.108, 0.54, 0.01);
  group.add(core);
  disposables.push(coreGeo);

  // Sculpted cortical gyri folds wrapping the hemisphere
  const foldSpecs: Array<[number, number, number, number, number, number, number]> = [
    [side * 0.125, 0.62, 0.07, 0.052, 0.022, 0.4, 0.3],
    [side * 0.145, 0.56, 0.02, 0.056, 0.021, 1.1, -0.4],
    [side * 0.12, 0.59, -0.07, 0.052, 0.021, -0.6, 0.5],
    [side * 0.135, 0.48, 0.06, 0.048, 0.019, 0.8, 0.2],
    [side * 0.13, 0.49, -0.05, 0.05, 0.02, -0.9, -0.2],
    [side * 0.075, 0.635, 0.01, 0.046, 0.019, 0.1, 1.2],
  ];

  for (const [x, y, z, r, tube, rx, ry] of foldSpecs) {
    const foldGeo = new THREE.TorusGeometry(r, tube, 12, 24, Math.PI * 1.45);
    const fold = new THREE.Mesh(foldGeo, mat);
    fold.position.set(x, y, z);
    fold.rotation.set(rx, ry, side * 0.35);
    group.add(fold);
    disposables.push(foldGeo);
  }

  return { group, mat };
}

/**
 * Builds the designer-toy 3D bust featuring:
 * - Translucent frosted-glass upper cranium revealing glowing 3D Left & Right Brain hemispheres
 * - Sculpted Ears (Experience), Trackable Eyes (Life)
 * - Argentina #10 striped football jersey
 */
function createTranslucentArtToyBust(): {
  group: THREE.Group;
  eyes: THREE.Object3D[];
  leftBrainMat: THREE.MeshStandardMaterial;
  rightBrainMat: THREE.MeshStandardMaterial;
  craniumMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const claySkin = new THREE.MeshStandardMaterial({
    color: 0xe8c4a8,
    roughness: 0.72,
    metalness: 0.02,
  });

  // Translucent frosted crystal-resin upper skull dome (reveals 3D Left & Right Brain inside!)
  const craniumMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f1ea,
    roughness: 0.14,
    metalness: 0.02,
    transmission: 0.76,
    thickness: 0.45,
    ior: 1.44,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });

  const jerseyTex = createArgentinaJerseyTexture();
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    roughness: 0.78,
    metalness: 0.02,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    color: 0xfbfaf7,
    roughness: 0.18,
    metalness: 0.05,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b18,
    roughness: 0.15,
    metalness: 0.1,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.85,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: 0xd6a687,
    roughness: 0.78,
  });

  disposables.push(claySkin, craniumMat, jerseyTex, jerseyMat, scleraMat, irisMat, browMat, earInnerMat);

  // Torso / Shoulders in Argentina #10 jersey
  const torsoGeo = new THREE.CylinderGeometry(0.42, 0.62, 0.92, 48, 1);
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.position.set(0, -0.58, -0.02);
  torso.scale.set(1.16, 1, 0.72);
  torso.rotation.y = -Math.PI * 0.5;
  group.add(torso);
  disposables.push(torsoGeo);

  const shoulderGeo = new THREE.SphereGeometry(0.46, 36, 24);
  const shoulders = new THREE.Mesh(shoulderGeo, jerseyMat);
  shoulders.position.set(0, -0.18, -0.02);
  shoulders.scale.set(1.22, 0.44, 0.72);
  shoulders.rotation.y = -Math.PI * 0.5;
  group.add(shoulders);
  disposables.push(shoulderGeo);

  // Neck
  const neckGeo = new THREE.CylinderGeometry(0.145, 0.175, 0.34, 32);
  const neck = new THREE.Mesh(neckGeo, claySkin);
  neck.position.set(0, 0.02, 0.0);
  group.add(neck);
  disposables.push(neckGeo);

  // Lower Face (opaque matte-clay jaw/cheeks/eyes zone up to brow line)
  const lowerHeadGeo = new THREE.SphereGeometry(
    0.38,
    48,
    36,
    0,
    Math.PI * 2,
    Math.PI * 0.42,
    Math.PI * 0.58
  );
  const lowerHead = new THREE.Mesh(lowerHeadGeo, claySkin);
  lowerHead.position.set(0, 0.36, 0.03);
  lowerHead.scale.set(0.92, 1.08, 0.95);
  group.add(lowerHead);
  disposables.push(lowerHeadGeo);

  // Inner Cranial Base Rim (clean sculptural separation ring between clay face and crystal skull dome)
  const rimGeo = new THREE.TorusGeometry(0.345, 0.012, 12, 48);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.15 });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(0, 0.465, 0.03);
  rim.rotation.x = Math.PI * 0.5;
  rim.scale.set(0.92, 0.95, 1);
  group.add(rim);
  disposables.push(rimGeo, rimMat);

  // Sculpted 3D Left Brain (Research — Analytical Cobalt) & Right Brain (Projects/OSS — Creative Coral/Teal)
  const leftBrain = createBrainHemisphere(-1, 0x60a5fa, 0x1d4ed8, disposables);
  const rightBrain = createBrainHemisphere(1, 0x34d399, 0x0f766e, disposables);
  group.add(leftBrain.group, rightBrain.group);

  // Translucent Frosted Glass Cranium Dome (rendered over the brains so you can see right through!)
  const upperDomeGeo = new THREE.SphereGeometry(
    0.388,
    48,
    32,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.46
  );
  const upperDome = new THREE.Mesh(upperDomeGeo, craniumMat);
  upperDome.position.set(0, 0.36, 0.03);
  upperDome.scale.set(0.93, 1.1, 0.96);
  upperDome.renderOrder = 2;
  group.add(upperDome);
  disposables.push(upperDomeGeo);

  // Sculpted Ears with inner helix detail (Anchor 01: Experience)
  const earGeo = new THREE.SphereGeometry(0.084, 24, 20);
  const earInnerGeo = new THREE.TorusGeometry(0.04, 0.012, 10, 20, Math.PI * 1.35);

  const makeEar = (side: -1 | 1) => {
    const earGrp = new THREE.Group();
    const outer = new THREE.Mesh(earGeo, claySkin);
    outer.scale.set(0.55, 1.18, 0.78);
    const inner = new THREE.Mesh(earInnerGeo, earInnerMat);
    inner.position.set(side * 0.025, 0, 0.01);
    inner.rotation.y = side * Math.PI * 0.45;
    earGrp.add(outer, inner);
    earGrp.position.set(side * 0.355, 0.31, 0.0);
    return earGrp;
  };
  group.add(makeEar(-1), makeEar(1));
  disposables.push(earGeo, earInnerGeo);

  // Nose
  const noseGeo = new THREE.CapsuleGeometry(0.036, 0.07, 8, 16);
  const nose = new THREE.Mesh(noseGeo, claySkin);
  nose.position.set(0, 0.31, 0.38);
  nose.rotation.x = -0.18;
  group.add(nose);
  disposables.push(noseGeo);

  // Independent Trackable Eyes (Anchor 04: Life)
  const eyeGeo = new THREE.SphereGeometry(0.056, 24, 20);
  const pupilGeo = new THREE.SphereGeometry(0.029, 20, 16);
  const catchGeo = new THREE.SphereGeometry(0.009, 10, 10);
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  disposables.push(eyeGeo, pupilGeo, catchGeo, catchMat);

  const makeEye = (x: number, name: string) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(x, 0.37, 0.335);

    const ball = new THREE.Mesh(eyeGeo, scleraMat);
    const pupil = new THREE.Mesh(pupilGeo, irisMat);
    pupil.position.set(0, 0, 0.038);
    const catchlight = new THREE.Mesh(catchGeo, catchMat);
    catchlight.position.set(0.012, 0.012, 0.058);

    pivot.add(ball, pupil, catchlight);
    return pivot;
  };

  const eyeL = makeEye(-0.125, 'eye_L');
  const eyeR = makeEye(0.125, 'eye_R');
  group.add(eyeL, eyeR);

  // Eyebrows
  const browGeo = new THREE.CapsuleGeometry(0.016, 0.095, 6, 12);
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(-0.125, 0.45, 0.345);
  browL.rotation.z = Math.PI * 0.5 + 0.08;
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.125, 0.45, 0.345);
  browR.rotation.z = Math.PI * 0.5 - 0.08;
  group.add(browL, browR);
  disposables.push(browGeo);

  // Subtle confident smile
  const mouthGeo = new THREE.TorusGeometry(0.068, 0.012, 10, 24, Math.PI * 0.72);
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x9b5a4a, roughness: 0.65 });
  const mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.position.set(0, 0.215, 0.355);
  mouth.rotation.z = Math.PI * 1.14;
  mouth.rotation.x = 0.25;
  group.add(mouth);
  disposables.push(mouthGeo, mouthMat);

  return {
    group,
    eyes: [eyeL, eyeR],
    leftBrainMat: leftBrain.mat,
    rightBrainMat: rightBrain.mat,
    craniumMat,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

function easeDwell(t: number, dwell = 0.26): number {
  const half = dwell * 0.5;
  if (t <= half) return 0;
  if (t >= 1 - half) return 1;
  const u = (t - half) / (1 - dwell);
  return u * u * (3 - 2 * u);
}

export default function Home3DStage({ locale }: Props) {
  const isZh = locale === 'zh';
  const mountRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveredHotspot, setHoveredHotspot] = useState<string | null>(null);
  const [loadingPct, setLoadingPct] = useState(100);
  const [isLoaded, setIsLoaded] = useState(false);
  const [usingPlaceholder, setUsingPlaceholder] = useState(true);
  const [paused, setPaused] = useState(false);
  const [hotspots2D, setHotspots2D] = useState<ProjectedHotspot[]>([]);

  const pausedRef = useRef(false);
  const hoveredRef = useRef<string | null>(null);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    hoveredRef.current = hoveredHotspot;
  }, [hoveredHotspot]);

  useEffect(() => {
    const container = mountRef.current;
    const track = trackRef.current;
    if (!container || !track) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let disposed = false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setIsLoaded(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    // Warm studio sage-to-linen radial backdrop
    const bgGeo = new THREE.SphereGeometry(24, 32, 24);
    const bgMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color('#8BA08E') },
        uMid: { value: new THREE.Color('#D5CEB9') },
        uBot: { value: new THREE.Color('#EFEAE0') },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uBot;
        varying vec3 vPos;
        void main() {
          float h = vPos.y * 0.5 + 0.5;
          vec3 col = mix(uBot, uMid, smoothstep(0.15, 0.58, h));
          col = mix(col, uTop, smoothstep(0.55, 0.95, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(bgGeo, bgMat));

    const hemi = new THREE.HemisphereLight(0xfff9ee, 0x7b867d, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.55);
    keyLight.position.set(2.8, 3.6, 4.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xcbe0ff, 0.65);
    fillLight.position.set(-3.2, 1.4, 2.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe7c4, 0.6);
    rimLight.position.set(0.2, 2.5, -3.2);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(
      35,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.08,
      60
    );

    const subjectRoot = new THREE.Group();
    scene.add(subjectRoot);

    const placeholder = createTranslucentArtToyBust();
    subjectRoot.add(placeholder.group);
    let placeholderCleanup: (() => void) | null = placeholder.dispose;
    let trackedEyes: THREE.Object3D[] = placeholder.eyes;
    let leftBrainMat: THREE.MeshStandardMaterial | null = placeholder.leftBrainMat;
    let rightBrainMat: THREE.MeshStandardMaterial | null = placeholder.rightBrainMat;
    let customHeadMats: THREE.MeshStandardMaterial[] = [];
    let bakedMixer: THREE.AnimationMixer | null = null;
    let bakedCamera: THREE.PerspectiveCamera | null = null;
    let bakedDuration = 0;

    // Optional drop-in loader for `public/models/me.glb` (and optional `brain.glb`)
    (async () => {
      try {
        const res = await fetch('/models/manifest.json', { cache: 'no-cache' });
        if (!res.ok) {
          setIsLoaded(true);
          return;
        }
        const manifest = (await res.json()) as {
          model?: string | null;
          brainModel?: string | null;
          translucentHeadOnBrainFocus?: boolean;
        };
        if (!manifest?.model) {
          setIsLoaded(true);
          return;
        }

        setLoadingPct(12);
        const loader = new GLTFLoader();
        loader.load(
          manifest.model,
          (gltf) => {
            if (disposed) return;

            subjectRoot.clear();
            placeholderCleanup?.();
            placeholderCleanup = null;
            leftBrainMat = null;
            rightBrainMat = null;

            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            const scale = 1.9 / maxDim;

            model.scale.setScalar(scale);
            model.position.set(-center.x * scale, -center.y * scale + 0.05, -center.z * scale);
            subjectRoot.add(model);

            const detectedEyes: THREE.Object3D[] = [];
            const headMats: THREE.MeshStandardMaterial[] = [];
            model.traverse((obj) => {
              if (/eye/i.test(obj.name) && obj.type !== 'Bone') {
                detectedEyes.push(obj);
              }
              if ((obj as THREE.Mesh).isMesh && manifest.translucentHeadOnBrainFocus) {
                const m = (obj as THREE.Mesh).material;
                if (m && !Array.isArray(m) && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                  headMats.push(m as THREE.MeshStandardMaterial);
                }
              }
            });
            trackedEyes = detectedEyes;
            customHeadMats = headMats;

            // Mount sculpted 3D Left & Right Brain inside the user's bust if no separate brain.glb is supplied
            if (!manifest.brainModel) {
              const brainDisposables: Array<{ dispose: () => void }> = [];
              const lb = createBrainHemisphere(-1, 0x60a5fa, 0x1d4ed8, brainDisposables);
              const rb = createBrainHemisphere(1, 0x34d399, 0x0f766e, brainDisposables);
              subjectRoot.add(lb.group, rb.group);
              leftBrainMat = lb.mat;
              rightBrainMat = rb.mat;
              placeholderCleanup = () => brainDisposables.forEach((d) => d.dispose());
            }

            if (gltf.cameras?.length > 0 && gltf.animations?.length > 0) {
              const camClip =
                gltf.animations.find((a) => /camera/i.test(a.name)) || gltf.animations[0];
              if (camClip) {
                bakedMixer = new THREE.AnimationMixer(model);
                const action = bakedMixer.clipAction(camClip);
                action.play();
                bakedDuration = camClip.duration;
                bakedCamera = gltf.cameras[0] as THREE.PerspectiveCamera;
              }
            }

            setUsingPlaceholder(false);
            setLoadingPct(100);
            setIsLoaded(true);
          },
          (progress) => {
            if (progress.total > 0) {
              setLoadingPct(Math.min(99, Math.round((progress.loaded / progress.total) * 100)));
            }
          },
          () => setIsLoaded(true)
        );
      } catch {
        setIsLoaded(true);
      }
    })();

    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

    const onPointerMove = (e: PointerEvent) => {
      if (isCoarsePointer) return;
      pointerTarget.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerTarget.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    };

    const getScrollProgress = () => {
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      return Math.max(0, Math.min(1, -rect.top / scrollable));
    };

    let currentProgress = getScrollProgress();
    let targetProgress = currentProgress;
    let lastActiveIdx = 0;

    const onScroll = () => {
      targetProgress = getScrollProgress();
      const segments = HOME_3D_CHAPTERS.length - 1;
      const idx = Math.min(
        HOME_3D_CHAPTERS.length - 1,
        Math.max(0, Math.round(targetProgress * segments))
      );
      if (idx !== lastActiveIdx) {
        lastActiveIdx = idx;
        setActiveIdx(idx);
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    const camPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const posA = new THREE.Vector3();
    const posB = new THREE.Vector3();
    const lookA = new THREE.Vector3();
    const lookB = new THREE.Vector3();
    const projVec = new THREE.Vector3();
    const eyeTarget = new THREE.Vector3();
    const tempQuat = new THREE.Quaternion();
    const tempMatrix = new THREE.Matrix4();
    const upVec = new THREE.Vector3(0, 1, 0);

    let lastTs = performance.now();
    let elapsed = 0;
    let hotspotTick = 0;

    const animate = (ts: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (!document.hidden && !pausedRef.current) {
        elapsed += dt;
        const damp = 1 - Math.pow(0.0018, dt);
        currentProgress += (targetProgress - currentProgress) * (reducedMotion ? 1 : damp);
        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * damp;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * damp;

        const isMobile = window.innerWidth < 768;
        const segments = HOME_3D_CHAPTERS.length - 1;
        const scaled = currentProgress * segments;
        const segIdx = Math.min(segments - 1, Math.floor(scaled));
        const localT = easeDwell(scaled - segIdx, 0.24);
        const chA = HOME_3D_CHAPTERS[segIdx];
        const chB = HOME_3D_CHAPTERS[segIdx + 1];

        if (bakedMixer && bakedCamera && bakedDuration > 0) {
          bakedMixer.setTime(currentProgress * bakedDuration);
          bakedCamera.updateWorldMatrix(true, false);
          camera.position.setFromMatrixPosition(bakedCamera.matrixWorld);
          camera.quaternion.setFromRotationMatrix(bakedCamera.matrixWorld);
          camera.fov = bakedCamera.fov;
          camera.updateProjectionMatrix();
        } else {
          posA.set(...chA.camera.pos);
          posB.set(...chB.camera.pos);
          lookA.set(...chA.camera.lookAt);
          lookB.set(...chB.camera.lookAt);

          camPos.lerpVectors(posA, posB, localT);
          lookTarget.lerpVectors(lookA, lookB, localT);

          if (isMobile) {
            camPos.sub(lookTarget).multiplyScalar(1.26).add(lookTarget);
            camPos.y -= 0.06;
            lookTarget.y -= 0.14;
          }

          if (!reducedMotion && !isCoarsePointer) {
            const offset = camPos.clone().sub(lookTarget);
            const rotY = -pointerSmooth.x * 0.075;
            const rotX = pointerSmooth.y * 0.045;
            offset.applyAxisAngle(upVec, rotY);
            offset.y += rotX * offset.length() * 0.45;
            camPos.copy(lookTarget).add(offset);
          }

          camera.position.copy(camPos);
          camera.fov = THREE.MathUtils.lerp(chA.camera.fov, chB.camera.fov, localT);
          camera.updateProjectionMatrix();
          camera.lookAt(lookTarget);
        }

        if (!reducedMotion) {
          subjectRoot.position.y = Math.sin(elapsed * 1.45) * 0.014;
          subjectRoot.rotation.y = Math.sin(elapsed * 0.65) * 0.025;
        }

        // Dynamic Left/Right Brain illumination when active or hovered
        const activeId = HOME_3D_CHAPTERS[lastActiveIdx]?.id;
        const hov = hoveredRef.current;
        if (leftBrainMat) {
          const targetEmissive = activeId === 'research' || hov === 'research' ? 0.85 : 0.22;
          leftBrainMat.emissiveIntensity += (targetEmissive - leftBrainMat.emissiveIntensity) * 0.12;
        }
        if (rightBrainMat) {
          const targetEmissive = activeId === 'projects' || hov === 'projects' ? 0.85 : 0.22;
          rightBrainMat.emissiveIntensity += (targetEmissive - rightBrainMat.emissiveIntensity) * 0.12;
        }
        // Smooth X-ray translucency on custom opaque `me.glb` when focusing on Left/Right Brain
        if (customHeadMats.length > 0) {
          const wantXray =
            activeId === 'research' ||
            activeId === 'projects' ||
            hov === 'research' ||
            hov === 'projects';
          const targetOp = wantXray ? 0.36 : 1.0;
          for (const m of customHeadMats) {
            m.transparent = targetOp < 0.99;
            m.opacity += (targetOp - m.opacity) * 0.1;
          }
        }

        // 3D Eye-tracking
        if (!reducedMotion && !isCoarsePointer && trackedEyes.length > 0 && window.innerWidth > 640) {
          eyeTarget.set(pointerSmooth.x * 1.15, 0.37 + pointerSmooth.y * 0.65, 2.2);
          for (const eye of trackedEyes) {
            const worldPos = new THREE.Vector3();
            eye.getWorldPosition(worldPos);
            tempMatrix.lookAt(eyeTarget, worldPos, upVec);
            tempQuat.setFromRotationMatrix(tempMatrix);
            eye.quaternion.slerp(tempQuat, Math.min(1, dt * 8));
          }
        }

        renderer.render(scene, camera);

        // Project all 4 clickable white pulsing organ hotspots onto 2D viewport coordinates (~20fps)
        hotspotTick++;
        if (hotspotTick % 3 === 1) {
          subjectRoot.updateMatrixWorld(true);
          const projected: ProjectedHotspot[] = ORGAN_HOTSPOTS.map((hs) => {
            projVec.set(...hs.anchor3D).applyMatrix4(subjectRoot.matrixWorld).project(camera);
            const x = (projVec.x * 0.5 + 0.5) * 100;
            const y = (-projVec.y * 0.5 + 0.5) * 100;
            const inFront = projVec.z > -1 && projVec.z < 1;
            const inBounds = x >= 4 && x <= 96 && y >= 6 && y <= 94;
            return {
              id: hs.id,
              x,
              y,
              visible: inFront && inBounds,
              organLabel: hs.organLabel[locale],
              pageLabel: hs.pageLabel[locale],
              href: localizePath(hs.href, locale),
              accent: hs.accent,
            };
          });
          setHotspots2D(projected);
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(animate);
      }
    };

    animate(performance.now());
    if (!reducedMotion) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      placeholderCleanup?.();
      bgGeo.dispose();
      bgMat.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [locale]);

  const scrollToChapter = (id: Home3DChapter['id']) => {
    document.getElementById(`chapter-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeChapter = HOME_3D_CHAPTERS[activeIdx] ?? HOME_3D_CHAPTERS[0];

  return (
    <div ref={trackRef} className="relative w-full">
      {/* =================================================================
          STICKY FULLSCREEN 3D PORTRAIT STAGE + CLICKABLE WHITE ORGAN DOTS
         ================================================================= */}
      <div className="sticky top-16 h-[calc(100vh-4rem)] w-full overflow-hidden">
        <div
          ref={mountRef}
          className="absolute inset-0 w-full h-full"
          aria-label={
            isZh
              ? '松鹤猫院 3D 透明颅顶与器官交互舞台'
              : 'Interactive 3D translucent cranium portrait stage for 松鹤猫院 / ZXJC'
          }
        />

        {/* Clickable White Pulsing Hotspot Circles on 3D Organs (Ear / Left Brain / Right Brain / Eyes) */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {hotspots2D.map((hs) => {
            if (!hs.visible) return null;
            const isActive = activeChapter.id === hs.id || hoveredHotspot === hs.id;
            return (
              <a
                key={hs.id}
                href={hs.href}
                onMouseEnter={() => setHoveredHotspot(hs.id)}
                onMouseLeave={() => setHoveredHotspot(null)}
                onFocus={() => setHoveredHotspot(hs.id)}
                onBlur={() => setHoveredHotspot(null)}
                aria-label={`${hs.organLabel} — ${hs.pageLabel}`}
                style={{
                  left: `${hs.x}%`,
                  top: `${hs.y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="pointer-events-auto group absolute flex items-center justify-center focus-visible:outline-none"
              >
                {/* Pulsing White Outer Ring */}
                <span
                  aria-hidden="true"
                  className={`absolute w-8 h-8 rounded-full border border-white/80 transition-transform duration-300 ${
                    isActive ? 'scale-125 opacity-95 animate-ping' : 'scale-100 opacity-60 group-hover:scale-125'
                  }`}
                />
                {/* Crisp White Circle Indicator */}
                <span
                  aria-hidden="true"
                  className={`relative flex items-center justify-center rounded-full border-2 border-white bg-white/25 backdrop-blur-[2px] shadow-[0_0_16px_rgba(255,255,255,0.75)] transition-all duration-200 ${
                    isActive ? 'w-5 h-5 scale-110' : 'w-4 h-4 group-hover:w-5 group-hover:h-5'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                </span>

                {/* Floating Label Tooltip (shown on hover/focus or when chapter is active) */}
                <span
                  className={`pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-full px-3 py-1 font-mono text-[0.68rem] tracking-[0.06em] shadow-md border transition-all duration-200 ${
                    isActive
                      ? 'opacity-100 translate-x-0 bg-[#141517]/88 text-[#F5F3EE] border-white/25'
                      : 'opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 bg-[#141517]/88 text-[#F5F3EE] border-white/25'
                  }`}
                >
                  <span className="font-semibold">{hs.organLabel}</span>
                  <span className="mx-1.5 opacity-45">·</span>
                  <span className="text-sky-300">{hs.pageLabel} ↗</span>
                </span>
              </a>
            );
          })}

          {/* Reserved decorative social stickers (Douyin / Bilibili / YouTube) */}
          {SOCIAL_STICKERS.map((st) => (
            <a
              key={st.id}
              href={st.href}
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto hidden"
            >
              {st.label[locale]}
            </a>
          ))}
        </div>

        {/* Subtle Editorial HUD Chrome Corners */}
        <div className="pointer-events-none absolute inset-4 sm:inset-6 flex flex-col justify-between z-10 font-mono text-[0.68rem] tracking-[0.14em] uppercase text-[#141517]/75">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2 bg-[#F5F3EE]/75 backdrop-blur-sm px-2.5 py-1 rounded-full border border-black/10">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: activeChapter.accent }}
              />
              <span>{activeChapter.anatomicalCode}</span>
            </div>

            <div className="hidden sm:flex items-center gap-2 bg-[#F5F3EE]/75 backdrop-blur-sm px-2.5 py-1 rounded-full border border-black/10">
              <span>
                {usingPlaceholder
                  ? isZh
                    ? '透明脑壳 3D 预览 · 支持替换为 me.glb'
                    : 'Translucent 3D Preview · Ready for me.glb'
                  : '3D PORTRAIT · LIVE'}
              </span>
            </div>
          </div>

          <div className="flex items-end justify-between gap-4">
            <span className="hidden sm:inline-block bg-[#F5F3EE]/75 backdrop-blur-sm px-2.5 py-1 rounded-full border border-black/10">
              {isZh ? '点击白色圆点直达各页 · 滚动沿轴体漫游' : 'Click white dots to jump · Scroll along axis'}
            </span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              className="pointer-events-auto cursor-pointer bg-[#F5F3EE]/90 hover:bg-white px-3 py-1 rounded-full border border-black/15 text-[#141517] transition-colors"
            >
              {paused ? (isZh ? '继续动效' : 'Resume') : isZh ? '暂停动效' : 'Pause'}
            </button>
          </div>
        </div>

        {/* Right-edge Vertical Timeline Spine Navigation */}
        <nav
          aria-label={isZh ? '3D 轴体章节导航' : '3D timeline axis navigation'}
          className="hidden md:flex flex-col items-end gap-3 absolute right-6 top-1/2 -translate-y-1/2 z-20"
        >
          {HOME_3D_CHAPTERS.map((ch, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => scrollToChapter(ch.id)}
                className="cursor-pointer group flex items-center justify-end gap-2 font-mono text-[0.66rem] uppercase tracking-[0.12em]"
                aria-current={active ? 'step' : undefined}
              >
                <span
                  className={`transition-opacity px-2 py-0.5 rounded bg-[#F5F3EE]/88 border border-black/10 text-[#141517] ${
                    active ? 'opacity-100 font-semibold' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {ch.index} · {ch.organTag[locale]}
                </span>
                <span
                  className={`block rounded-full transition-all ${
                    active
                      ? 'w-3 h-3 bg-[#141517] ring-4 ring-white/60'
                      : 'w-2 h-2 bg-[#141517]/35 group-hover:bg-[#141517]/75'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Loading Ring Overlay */}
        {!isLoaded && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#141517] text-[#F5F3EE] gap-3">
            <div className="w-12 h-12 rounded-full border-2 border-white/20 border-t-white animate-spin" />
            <span className="font-mono text-xs tracking-[0.14em]">{loadingPct}%</span>
          </div>
        )}
      </div>

      {/* =================================================================
          SCROLLABLE TIMELINE AXIS OVERLAY (轴体简介)
         ================================================================= */}
      <div className="relative z-10 -mt-[calc(100vh-4rem)] pointer-events-none">
        {HOME_3D_CHAPTERS.map((ch, idx) => {
          if (ch.id === 'hero') {
            return (
              <section
                key={ch.id}
                id={`chapter-${ch.id}`}
                className="min-h-[calc(100vh-4rem)] flex flex-col justify-end pb-12 sm:pb-16 px-4 sm:px-8"
              >
                <div className="studio-shell flex flex-col items-center text-center pointer-events-auto">
                  <div className="max-w-2xl rounded-3xl bg-[#F5F3EE]/82 backdrop-blur-md border border-black/12 px-6 py-5 sm:px-9 sm:py-6 shadow-[0_20px_50px_-24px_rgba(20,21,23,0.28)] space-y-2.5">
                    <p className="font-mono text-[0.7rem] tracking-[0.16em] uppercase text-[#5C5F66]">
                      བཀྲ་ཤིས་བདེ་ལེགས · {ch.organTag[locale]}
                    </p>
                    <h1 className="display-serif text-4xl sm:text-6xl text-[#141517] leading-none">
                      {ch.title[locale]}
                      <span className="italic text-[#C84B31] text-[0.55em] ml-3">/ ZXJC</span>
                    </h1>
                    <p className="text-sm sm:text-[0.95rem] font-medium text-[#141517]">
                      {ch.subtitle[locale]}
                    </p>
                    <p className="text-xs sm:text-sm text-[#4A4E57] leading-relaxed">
                      {ch.summary[locale]}
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => scrollToChapter('experience')}
                        className="cursor-pointer inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#141517] text-[#F5F3EE] text-xs font-mono tracking-[0.08em] hover:bg-[#C84B31] transition-colors"
                      >
                        <span>{isZh ? '沿轴体向下漫游 ↓' : 'Scroll Timeline Axis ↓'}</span>
                      </button>
                      <a
                        href={localizePath('/projects/', locale)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/15 bg-white/80 text-[#141517] text-xs font-mono hover:border-[#141517] transition-colors"
                      >
                        <span>{isZh ? '精选作品 →' : 'Projects →'}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          const alignRight = idx % 2 === 1;

          return (
            <section
              key={ch.id}
              id={`chapter-${ch.id}`}
              className="min-h-[90vh] flex items-end md:items-center py-14 px-4 sm:px-8"
            >
              <div
                className={`studio-shell flex ${alignRight ? 'justify-end' : 'justify-start'}`}
              >
                {/* Vertical Spine Axis + Narrative Card */}
                <div className="pointer-events-auto relative pl-6 sm:pl-8 w-full max-w-lg">
                  <span
                    aria-hidden="true"
                    className="absolute left-1.5 top-2 bottom-2 w-px bg-gradient-to-b from-transparent via-[#141517]/35 to-transparent"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-8 w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm"
                    style={{ backgroundColor: ch.accent }}
                  />

                  <article className="rounded-3xl bg-[#F5F3EE]/88 backdrop-blur-md border border-black/12 p-6 sm:p-8 shadow-[0_24px_60px_-24px_rgba(20,21,23,0.3)] space-y-4">
                    <div className="flex items-center justify-between gap-2 font-mono text-xs">
                      <span
                        className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-white"
                        style={{ backgroundColor: ch.accent }}
                      >
                        <span>{ch.index}</span>
                        <span>{ch.organTag[locale]}</span>
                      </span>
                      <span className="text-[#62666F]">{ch.anatomicalCode.split('//')[0]}</span>
                    </div>

                    <div className="space-y-2">
                      <h2 className="display-serif text-3xl sm:text-4xl text-[#141517] leading-tight">
                        {ch.title[locale]}
                      </h2>
                      <p className="text-sm font-medium text-[#2E323A]">{ch.subtitle[locale]}</p>
                      <p className="text-sm text-[#525660] leading-relaxed">{ch.summary[locale]}</p>
                    </div>

                    {ch.bullets.length > 0 && (
                      <ul className="space-y-2.5 pt-2 border-t border-black/10">
                        {ch.bullets.map((b, i) => (
                          <li key={i} className="text-xs sm:text-sm flex flex-col gap-0.5">
                            <span className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-[#62666F]">
                              {b.label[locale]}
                            </span>
                            {b.href ? (
                              <a
                                href={b.external ? b.href : localizePath(b.href, locale)}
                                target={b.external ? '_blank' : undefined}
                                rel={b.external ? 'noopener noreferrer' : undefined}
                                className="text-[#141517] font-medium hover:text-[#C84B31] underline decoration-black/25 underline-offset-4 transition-colors"
                              >
                                {b.value[locale]} {b.external ? '↗' : '→'}
                              </a>
                            ) : (
                              <span className="text-[#141517] font-medium">{b.value[locale]}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}

                    {ch.cta && (
                      <div className="pt-2">
                        <a
                          href={localizePath(ch.cta.href, locale)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#141517] text-[#F5F3EE] text-xs font-mono tracking-[0.06em] hover:bg-[#C84B31] transition-colors"
                        >
                          <span>{ch.cta.label[locale]}</span>
                        </a>
                      </div>
                    )}
                  </article>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
