import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HOME_3D_CHAPTERS, type Home3DChapter } from '../../data/home3d';
import { localizePath } from '../../i18n/ui';

interface Props {
  locale: 'zh' | 'en';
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
    // Iconic Argentina sky-blue vertical stripes
    ctx.fillStyle = '#6CB4EE';
    const stripeW = 46;
    for (let x = 0; x < 512; x += stripeW * 2) {
      ctx.fillRect(x, 0, stripeW, 512);
    }
    // Subtle dark navy collar trim at top edge
    ctx.fillStyle = '#1B2A4A';
    ctx.fillRect(0, 0, 512, 26);
    // Gold crest dot + #10 badge on front center-chest region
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
 * Builds an authored matte-clay sculptural studio bust placeholder wearing an
 * Argentina #10 jersey with independent rotatable eyes (`eye_L`, `eye_R`)
 * so the user can preview the full 3D orbit, eye-tracking, and anatomical HUD immediately.
 */
function createSculpturalPlaceholderBust(): {
  group: THREE.Group;
  eyes: THREE.Object3D[];
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const claySkin = new THREE.MeshStandardMaterial({
    color: 0xe8c4a8,
    roughness: 0.72,
    metalness: 0.02,
  });
  const clayHair = new THREE.MeshStandardMaterial({
    color: 0x1d1f24,
    roughness: 0.84,
    metalness: 0.04,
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

  disposables.push(claySkin, clayHair, jerseyTex, jerseyMat, scleraMat, irisMat, browMat);

  // Torso / Shoulders in Argentina #10 jersey
  const torsoGeo = new THREE.CylinderGeometry(0.42, 0.62, 0.92, 48, 1);
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.position.set(0, -0.58, -0.02);
  torso.scale.set(1.16, 1, 0.72);
  torso.rotation.y = -Math.PI * 0.5;
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);
  disposables.push(torsoGeo);

  // Shoulder cap rounding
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

  // Stylized Head
  const headGeo = new THREE.SphereGeometry(0.38, 48, 40);
  const head = new THREE.Mesh(headGeo, claySkin);
  head.position.set(0, 0.36, 0.03);
  head.scale.set(0.92, 1.08, 0.95);
  head.castShadow = true;
  head.receiveShadow = true;
  group.add(head);
  disposables.push(headGeo);

  // Stylized Hair Cap
  const hairGeo = new THREE.SphereGeometry(0.405, 44, 32, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const hair = new THREE.Mesh(hairGeo, clayHair);
  hair.position.set(0, 0.41, 0.0);
  hair.scale.set(0.95, 1.06, 0.99);
  hair.rotation.x = -0.22;
  group.add(hair);
  disposables.push(hairGeo);

  // Ears (Anatomical Anchor 01: Experience)
  const earGeo = new THREE.SphereGeometry(0.082, 24, 20);
  const earL = new THREE.Mesh(earGeo, claySkin);
  earL.position.set(-0.355, 0.32, 0.0);
  earL.scale.set(0.55, 1.15, 0.75);
  const earR = earL.clone();
  earR.position.x = 0.355;
  group.add(earL, earR);
  disposables.push(earGeo);

  // Nose
  const noseGeo = new THREE.CapsuleGeometry(0.036, 0.07, 8, 16);
  const nose = new THREE.Mesh(noseGeo, claySkin);
  nose.position.set(0, 0.31, 0.38);
  nose.rotation.x = -0.18;
  group.add(nose);
  disposables.push(noseGeo);

  // Independent Trackable Eyes (Anatomical Anchor 04: Life)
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
  browL.position.set(-0.125, 0.46, 0.345);
  browL.rotation.z = Math.PI * 0.5 + 0.08;
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.125, 0.46, 0.345);
  browR.rotation.z = Math.PI * 0.5 - 0.08;
  group.add(browL, browR);
  disposables.push(browGeo);

  // Subtle smile arc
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
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

function easeDwell(t: number, dwell = 0.28): number {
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
  const [loadingPct, setLoadingPct] = useState(100);
  const [isLoaded, setIsLoaded] = useState(false);
  const [usingPlaceholder, setUsingPlaceholder] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reticlePos, setReticlePos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 50,
    y: 50,
    visible: false,
  });

  const pausedRef = useRef(false);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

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

    // Studio RoomEnvironment IBL for realistic matte-clay / PBR shading
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    // Warm sage-stone editorial sphere backdrop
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
    const bgSphere = new THREE.Mesh(bgGeo, bgMat);
    scene.add(bgSphere);

    // Studio three-point lighting
    const hemi = new THREE.HemisphereLight(0xfff9ee, 0x7b867d, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.55);
    keyLight.position.set(2.8, 3.6, 4.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xcbe0ff, 0.62);
    fillLight.position.set(-3.2, 1.4, 2.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe7c4, 0.55);
    rimLight.position.set(0.2, 2.5, -3.2);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(
      35,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.08,
      60
    );

    // Model state
    let subjectRoot = new THREE.Group();
    scene.add(subjectRoot);
    let placeholderCleanup: (() => void) | null = null;
    let trackedEyes: THREE.Object3D[] = [];
    let bakedMixer: THREE.AnimationMixer | null = null;
    let bakedCamera: THREE.PerspectiveCamera | null = null;
    let bakedDuration = 0;

    // Mount sculptural placeholder immediately so first paint is never empty
    const placeholder = createSculpturalPlaceholderBust();
    subjectRoot.add(placeholder.group);
    trackedEyes = placeholder.eyes;
    placeholderCleanup = placeholder.dispose;

    // Check manifest.json for custom `me.glb` (zero 404 console noise when not yet provided)
    (async () => {
      try {
        const res = await fetch('/models/manifest.json', { cache: 'no-cache' });
        if (!res.ok) {
          setIsLoaded(true);
          return;
        }
        const manifest = (await res.json()) as { model?: string | null };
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

            // Replace placeholder with user's real 3D model
            subjectRoot.clear();
            placeholderCleanup?.();
            placeholderCleanup = null;

            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            const scale = 1.9 / maxDim;

            model.scale.setScalar(scale);
            model.position.set(-center.x * scale, -center.y * scale + 0.05, -center.z * scale);
            subjectRoot.add(model);

            // Auto-detect trackable eye meshes (`/eye/i`)
            const detectedEyes: THREE.Object3D[] = [];
            model.traverse((obj) => {
              if (/eye/i.test(obj.name) && obj.type !== 'Bone') {
                detectedEyes.push(obj);
              }
            });
            trackedEyes = detectedEyes;

            // Auto-detect baked CameraAction if exported from Blender / intro3d.com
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
          () => {
            setIsLoaded(true);
          }
        );
      } catch {
        setIsLoaded(true);
      }
    })();

    // Pointer & scroll state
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

    // Pre-allocated math objects (zero per-frame GC churn)
    const camPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const posA = new THREE.Vector3();
    const posB = new THREE.Vector3();
    const lookA = new THREE.Vector3();
    const lookB = new THREE.Vector3();
    const anchorVec = new THREE.Vector3();
    const eyeTarget = new THREE.Vector3();
    const tempQuat = new THREE.Quaternion();
    const tempMatrix = new THREE.Matrix4();
    const upVec = new THREE.Vector3(0, 1, 0);

    let lastTs = performance.now();
    let elapsed = 0;
    let reticleTick = 0;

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

          // Mobile pullback so 3D portrait stays cleanly framed above bottom text card
          if (isMobile) {
            camPos.sub(lookTarget).multiplyScalar(1.26).add(lookTarget);
            camPos.y -= 0.08;
            lookTarget.y -= 0.14;
          }

          // Subtle cursor orbital parallax (max ~4 deg)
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

        // Subtle organic idle breathing on bust
        if (!reducedMotion) {
          subjectRoot.position.y = Math.sin(elapsed * 1.45) * 0.014;
          subjectRoot.rotation.y = Math.sin(elapsed * 0.65) * 0.025;
        }

        // 3D Eye-tracking (automatically works on placeholder eyes AND Blender `/eye/i` meshes)
        if (!reducedMotion && !isCoarsePointer && trackedEyes.length > 0 && window.innerWidth > 640) {
          eyeTarget.set(pointerSmooth.x * 1.15, 0.36 + pointerSmooth.y * 0.65, 2.2);
          for (const eye of trackedEyes) {
            const worldPos = new THREE.Vector3();
            eye.getWorldPosition(worldPos);
            tempMatrix.lookAt(eyeTarget, worldPos, upVec);
            tempQuat.setFromRotationMatrix(tempMatrix);
            eye.quaternion.slerp(tempQuat, Math.min(1, dt * 8));
          }
        }

        renderer.render(scene, camera);

        // Update 2D projected anatomical HUD reticle (~20fps for lightweight React updates)
        reticleTick++;
        if (reticleTick % 3 === 0) {
          const activeCh = HOME_3D_CHAPTERS[lastActiveIdx];
          if (activeCh && activeCh.id !== 'hero') {
            anchorVec.set(...activeCh.reticleAnchor).project(camera);
            const rx = (anchorVec.x * 0.5 + 0.5) * 100;
            const ry = (-anchorVec.y * 0.5 + 0.5) * 100;
            setReticlePos({
              x: Math.max(12, Math.min(88, rx)),
              y: Math.max(14, Math.min(84, ry)),
              visible: anchorVec.z < 1,
            });
          } else {
            setReticlePos((prev) => (prev.visible ? { ...prev, visible: false } : prev));
          }
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(animate);
      }
    };

    // Draw initial frame immediately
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
  }, []);

  const scrollToChapter = (id: Home3DChapter['id']) => {
    document.getElementById(`chapter-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeChapter = HOME_3D_CHAPTERS[activeIdx] ?? HOME_3D_CHAPTERS[0];

  return (
    <div ref={trackRef} className="relative w-full">
      {/* =================================================================
          FIXED FULLSCREEN 3D PORTRAIT STAGE
         ================================================================= */}
      <div className="sticky top-16 h-[calc(100vh-4rem)] w-full overflow-hidden">
        <div
          ref={mountRef}
          className="absolute inset-0 w-full h-full"
          aria-label={
            isZh
              ? '松鹤猫院 3D 个人形象互动舞台'
              : 'Interactive 3D portrait narrative stage for 松鹤猫院 / ZXJC'
          }
        />

        {/* Subtle editorial HUD chrome corners */}
        <div className="pointer-events-none absolute inset-4 sm:inset-6 flex flex-col justify-between z-10 font-mono text-[0.68rem] tracking-[0.14em] uppercase text-[#141517]/70">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2 bg-[#F5F3EE]/70 backdrop-blur-sm px-2.5 py-1 rounded-full border border-black/10">
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activeChapter.accent }} />
              <span>{activeChapter.anatomicalCode}</span>
            </div>

            <div className="hidden sm:flex items-center gap-2 bg-[#F5F3EE]/70 backdrop-blur-sm px-2.5 py-1 rounded-full border border-black/10">
              <span>{usingPlaceholder ? (isZh ? '3D 预览人偶 · 待替换为 me.glb' : '3D Preview Bust · Ready for me.glb') : '3D PORTRAIT · LIVE'}</span>
            </div>
          </div>

          <div className="flex items-end justify-between gap-4">
            <span className="hidden sm:inline-block bg-[#F5F3EE]/70 backdrop-blur-sm px-2.5 py-1 rounded-full border border-black/10">
              {isZh ? '松鹤猫院 · ZXJC · 北京' : '松鹤猫院 · ZXJC · BEIJING'}
            </span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              className="pointer-events-auto cursor-pointer bg-[#F5F3EE]/88 hover:bg-white px-3 py-1 rounded-full border border-black/15 text-[#141517] transition-colors"
            >
              {paused ? (isZh ? '继续动效' : 'Resume') : isZh ? '暂停动效' : 'Pause'}
            </button>
          </div>
        </div>

        {/* Dynamic Projected 3D Anatomical Reticle Callout */}
        {reticlePos.visible && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 hidden md:flex items-center gap-2 transition-[left,top] duration-150 ease-out"
            style={{
              left: `${reticlePos.x}%`,
              top: `${reticlePos.y}%`,
              transform: 'translate(-12px, -50%)',
            }}
          >
            <span
              className="w-6 h-6 rounded-full border-2 flex items-center justify-center bg-white/25 backdrop-blur-[2px]"
              style={{ borderColor: activeChapter.accent }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: activeChapter.accent }}
              />
            </span>
            <span className="w-10 h-px bg-[#141517]/55" />
            <span className="font-mono text-[0.68rem] tracking-[0.12em] uppercase px-2.5 py-1 rounded bg-[#141517]/82 text-[#F5F3EE] whitespace-nowrap shadow-sm">
              {activeChapter.organTag[locale]}
            </span>
          </div>
        )}

        {/* Right-edge Chapter Rail */}
        <nav
          aria-label={isZh ? '3D 章节跳转' : '3D chapter navigation'}
          className="hidden md:flex flex-col gap-2.5 absolute right-6 top-1/2 -translate-y-1/2 z-20"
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
                  className={`transition-opacity px-2 py-0.5 rounded bg-[#F5F3EE]/85 border border-black/10 text-[#141517] ${
                    active ? 'opacity-100 font-semibold' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {ch.index} · {ch.organTag[locale]}
                </span>
                <span
                  className={`block rounded-full transition-all ${
                    active ? 'w-3 h-3 bg-[#141517]' : 'w-2 h-2 bg-[#141517]/35 group-hover:bg-[#141517]/70'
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
          SCROLLABLE NARRATIVE CHAPTERS OVER THE STICKY 3D STAGE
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
                <div className="studio-shell flex flex-col items-center text-center space-y-4 pointer-events-auto">
                  <div className="max-w-2xl rounded-3xl bg-[#F5F3EE]/82 backdrop-blur-md border border-black/12 px-6 py-6 sm:px-9 sm:py-7 shadow-[0_20px_50px_-24px_rgba(20,21,23,0.28)] space-y-3">
                    <p className="font-mono text-[0.7rem] tracking-[0.16em] uppercase text-[#5C5F66]">
                      བཀྲ་ཤིས་བདེ་ལེགས · {ch.organTag[locale]}
                    </p>
                    <h1 className="display-serif text-4xl sm:text-6xl text-[#141517] leading-none">
                      {ch.title[locale]}
                      <span className="italic text-[#C84B31] text-[0.55em] ml-3">/ ZXJC</span>
                    </h1>
                    <p className="text-sm sm:text-base font-medium text-[#141517]">
                      {ch.subtitle[locale]}
                    </p>
                    <p className="text-xs sm:text-sm text-[#4A4E57] leading-relaxed">
                      {ch.summary[locale]}
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => scrollToChapter('experience')}
                        className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#141517] text-[#F5F3EE] text-xs font-mono tracking-[0.08em] hover:bg-[#C84B31] transition-colors"
                      >
                        <span>{isZh ? '向下滚动开始漫游 ↓' : 'Scroll to Explore ↓'}</span>
                      </button>
                      <a
                        href={localizePath('/projects/', locale)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-black/15 bg-white/80 text-[#141517] text-xs font-mono hover:border-[#141517] transition-colors"
                      >
                        <span>{isZh ? '直接看项目 →' : 'Projects →'}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          // Alternate card placement left/right on desktop so 3D bust stays clearly visible
          const alignRight = idx % 2 === 1;

          return (
            <section
              key={ch.id}
              id={`chapter-${ch.id}`}
              className="min-h-[92vh] flex items-end md:items-center py-14 px-4 sm:px-8"
            >
              <div
                className={`studio-shell flex ${
                  alignRight ? 'justify-end' : 'justify-start'
                }`}
              >
                <article className="pointer-events-auto w-full max-w-lg rounded-3xl bg-[#F5F3EE]/88 backdrop-blur-md border border-black/12 p-6 sm:p-8 shadow-[0_24px_60px_-24px_rgba(20,21,23,0.3)] space-y-5">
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
            </section>
          );
        })}
      </div>
    </div>
  );
}
