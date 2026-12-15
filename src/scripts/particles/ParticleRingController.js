/**
 * Ambient Three.js particle ring scene controller.
 */
import * as THREE from 'three';
import { GALLERY_IVORY } from '../../data/theme';
import { pointerTracker } from './utils.js';
import { ParticleRingSimulation } from './ParticleRingSimulation.js';

export class ParticleRingController {
  constructor(options) {
    this.loaded = false;
    this.options = options;
    this.interactive = Boolean(options.interactive);

    this.pixelRatio = Math.min(options.pixelRatio || window.devicePixelRatio || 1, 2);
    this.particlesScale = options.particlesScale || 1;
    this.density = options.density || 200;

    this.scene = new THREE.Scene();
    this.scene.background = null;

    this.canvas = document.createElement('canvas');
    this.options.container.appendChild(this.canvas);
    this.width = this.options.container.offsetWidth || window.innerWidth;
    this.height = this.options.container.offsetHeight || window.innerHeight;
    this.canvas.width = this.width;
    this.canvas.height = this.height;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
      stencil: false,
      precision: 'highp',
    });

    this.gl = this.renderer.getContext();
    this.renderer.extensions.get('EXT_color_buffer_float');
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(this.pixelRatio);

    this.onWindowResize = this.onWindowResize.bind(this);

    this.time = 0;
    this.lastFrameMs = performance.now();
    this.dt = 0;
    this.skipFrame = false;
    this.isPaused = false;

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.intersectionPoint = new THREE.Vector3();
    this.isIntersecting = false;
    this.mouseIsOver = false;

    this.colorControls = {
      color1: GALLERY_IVORY.glacierBlue,
      color2: GALLERY_IVORY.ultramarine,
      color3: GALLERY_IVORY.violet,
      color4: GALLERY_IVORY.vermilion,
      color5: GALLERY_IVORY.amberGold,
    };

    this.ringWidth = options.ringWidth || 0.107;
    this.ringWidth2 = options.ringWidth2 || 0.05;
    this.ringDisplacement = options.ringDisplacement || 0.15;

    this.camera = new THREE.PerspectiveCamera(
      40,
      this.gl.drawingBufferWidth / Math.max(1, this.gl.drawingBufferHeight),
      0.1,
      1000
    );
    this.camera.position.z = 3.1;

    this.raycastPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(12.5, 12.5),
      new THREE.MeshBasicMaterial({
        color: 0xff0000,
        visible: false,
        side: THREE.DoubleSide,
      })
    );
    this.scene.add(this.raycastPlane);

    this.particles = new ParticleRingSimulation(this);
    pointerTracker.attach();
    window.addEventListener('resize', this.onWindowResize, { passive: true });
    this.loaded = true;
  }

  onWindowResize() {
    this.width = this.options.container.offsetWidth || window.innerWidth;
    this.height = this.options.container.offsetHeight || window.innerHeight;
    this.renderer.setSize(this.width, this.height);
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.updateProjectionMatrix();
    this.particles?.resize();
  }

  stop() {
    this.isPaused = true;
  }

  resume() {
    this.isPaused = false;
    this.lastFrameMs = performance.now();
  }

  preRender() {
    const now = performance.now();
    this.dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;
    this.time += this.dt;

    this.particles.update();

    if (this.interactive && !this.skipFrame) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.mouse.x = ((pointerTracker.cursor.x - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((pointerTracker.cursor.y - rect.top) / rect.height) * 2 + 1;
        this.mouseIsOver =
          this.mouse.x >= -1 &&
          this.mouse.x <= 1 &&
          this.mouse.y >= -1 &&
          this.mouse.y <= 1;
      }
    }

    this.skipFrame = !this.skipFrame;
    if (this.skipFrame) return;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const hits = this.raycaster.intersectObject(this.raycastPlane);

    if (hits.length > 0 && this.mouseIsOver) {
      this.intersectionPoint.copy(hits[0].point);
      this.isIntersecting = true;
    } else {
      this.isIntersecting = false;
    }
  }

  render() {
    if (!this.loaded || this.isPaused) return;

    this.preRender();

    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = false;
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    this.particles.postRender();
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this.onWindowResize);
    pointerTracker.detach();

    this.particles?.dispose();
    this.particles = null;

    if (this.raycastPlane) {
      this.scene.remove(this.raycastPlane);
      this.raycastPlane.geometry.dispose();
      this.raycastPlane.material.dispose();
      this.raycastPlane = null;
    }

    this.renderer.dispose();
    if (this.canvas.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
  }
}
