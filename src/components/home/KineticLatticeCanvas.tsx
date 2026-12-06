import { useEffect, useRef, useState } from 'react';

interface Props {
  locale: 'zh' | 'en';
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * Original GLSL Computational Lattice & Discrete Flow-Field Shader.
 * Grounded directly in ZXJC's real domains: discrete graph diffusion / flow matching
 * and multimodal token alignment on warm studio archival paper.
 */
const FRAG_SRC = `
precision mediump float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_pointerActive;
uniform float u_scroll;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p = rot * p * 2.02;
    amp *= 0.5;
  }
  return v;
}

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  vec2 ptr = vec2((u_pointer.x - 0.5) * aspect, (1.0 - u_pointer.y - 0.5));

  float t = u_time * 0.28 + u_scroll * 0.9;

  // Smooth pointer flow perturbation
  vec2 dPtr = p - ptr;
  float distPtr = length(dPtr);
  float influence = exp(-distPtr * 4.2) * u_pointerActive;
  vec2 flow = p + dPtr * influence * 0.16;

  // Dual harmonic flow potential
  float f1 = fbm(flow * 2.4 + vec2(t * 0.4, -t * 0.25));
  float f2 = fbm(flow * 3.6 - vec2(f1 * 1.35, t * 0.3));
  float field = mix(f1, f2, 0.52);

  // Architectural coordinate lattice
  vec2 gridUv = p * 7.5 + vec2(f1 - 0.5, f2 - 0.5) * 0.42;
  vec2 cell = fract(gridUv) - 0.5;
  vec2 cellId = floor(gridUv);
  float lineX = smoothstep(0.026, 0.0, abs(cell.x));
  float lineY = smoothstep(0.026, 0.0, abs(cell.y));
  float grid = max(lineX, lineY) * 0.14;

  // Graph node anchors + local neighbor edges
  float h = hash21(cellId);
  vec2 nodeOffset = (vec2(hash21(cellId + 7.3), hash21(cellId + 19.1)) - 0.5) * 0.46;
  nodeOffset += vec2(sin(t * 1.3 + h * 6.283), cos(t * 1.0 + h * 6.283)) * 0.11;

  // Deterministic edge connecting to adjacent right/top displaced anchor
  vec2 rightId = cellId + vec2(1.0, 0.0);
  float hR = hash21(rightId);
  vec2 rightPos = vec2(1.0, 0.0) + (vec2(hash21(rightId + 7.3), hash21(rightId + 19.1)) - 0.5) * 0.46;
  rightPos += vec2(sin(t * 1.3 + hR * 6.283), cos(t * 1.0 + hR * 6.283)) * 0.11;

  vec2 upId = cellId + vec2(0.0, 1.0);
  float hU = hash21(upId);
  vec2 upPos = vec2(0.0, 1.0) + (vec2(hash21(upId + 7.3), hash21(upId + 19.1)) - 0.5) * 0.46;
  upPos += vec2(sin(t * 1.3 + hU * 6.283), cos(t * 1.0 + hU * 6.283)) * 0.11;

  float edgeR = smoothstep(0.024, 0.005, segDist(cell, nodeOffset, rightPos)) * step(0.45, h) * step(0.45, hR);
  float edgeU = smoothstep(0.024, 0.005, segDist(cell, nodeOffset, upPos)) * step(0.45, h) * step(0.45, hU);
  float edges = max(edgeR, edgeU);

  float nodeDist = length(cell - nodeOffset);
  float nodeRing = smoothstep(0.14, 0.11, nodeDist) * smoothstep(0.08, 0.11, nodeDist) * step(0.72, h);
  float nodeMask = smoothstep(0.095, 0.05, nodeDist) * step(0.38, h);
  float activeNode = smoothstep(0.13, 0.055, nodeDist) * step(0.80, h);

  // Abstract alignment wave bands (non-topographic vector harmonics)
  float wave = sin((flow.x * 4.8 + flow.y * 2.9) + field * 6.0 - t * 1.1);
  float filament = smoothstep(0.82, 0.99, abs(wave)) * 0.24;

  // Studio palette: Warm Archival Stone, Sumi Ink, Vermilion Seal, Signal Cobalt
  vec3 paper = vec3(0.961, 0.953, 0.933);
  vec3 warmWash = vec3(0.906, 0.886, 0.843);
  vec3 ink = vec3(0.078, 0.082, 0.090);
  vec3 vermilion = vec3(0.784, 0.294, 0.192);
  vec3 cobalt = vec3(0.114, 0.306, 0.847);

  vec3 col = mix(paper, warmWash, smoothstep(0.24, 0.78, field));
  col = mix(col, ink, grid);
  col = mix(col, cobalt, filament * smoothstep(0.32, 0.85, f2));
  col = mix(col, cobalt, edges * 0.36);
  col = mix(col, ink, nodeMask * 0.72);
  col = mix(col, vermilion, nodeRing * 0.65);
  col = mix(col, vermilion, activeNode * 0.95);

  // Subtle pointer focus halo
  float halo = smoothstep(0.30, 0.0, distPtr) * u_pointerActive;
  col = mix(col, vermilion, halo * 0.16);

  // Gentle studio plate framing vignette
  float edge = smoothstep(1.02, 0.30, length(uv - 0.5) * 1.38);
  col = mix(paper, col, edge);

  gl_FragColor = vec4(col, 1.0);
}
`;

export default function KineticLatticeCanvas({ locale }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState<'webgl' | 'canvas2d'>('webgl');
  const [coords, setCoords] = useState({ x: '0.52', y: '0.44' });
  const pausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let inView = true;
    let isVisible = !document.hidden;
    let pointerX = 0.52;
    let pointerY = 0.44;
    let targetX = 0.52;
    let targetY = 0.44;
    let pointerActive = 0;
    let targetActive = 0;
    let scrollNorm = 0;

    // Strict bounded pixel sizing from explicit CSS container height (zero resize feedback loop)
    const resize = () => {
      const wCss = Math.max(240, Math.min(1600, Math.round(container.clientWidth)));
      const hCss = Math.max(240, Math.min(900, Math.round(container.clientHeight)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(wCss * dpr);
      const h = Math.floor(hCss * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      targetY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      targetActive = 1;
      setCoords({ x: targetX.toFixed(2), y: targetY.toFixed(2) });
    };

    const onPointerLeave = () => {
      targetActive = 0;
    };

    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollNorm = Math.min(1, window.scrollY / maxScroll);
    };

    const onVisChange = () => {
      isVisible = !document.hidden;
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisChange);

    // Attempt WebGL first with preserveDrawingBuffer for clean snapshots & crisp paints
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });

    const tryInitWebGL = () => {
      if (!gl) return null;
      const compile = (type: number, src: string) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };
      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      const prog = gl.createProgram();
      if (!vs || !fs || !prog) return null;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.deleteProgram(prog);
        return null;
      }
      return { vs, fs, prog };
    };

    const glBundle = tryInitWebGL();
    if (gl && glBundle) {
      setMode('webgl');
      const { vs, fs, prog } = glBundle;
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const posLoc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      const uRes = gl.getUniformLocation(prog, 'u_res');
      const uTime = gl.getUniformLocation(prog, 'u_time');
      const uPtr = gl.getUniformLocation(prog, 'u_pointer');
      const uPtrAct = gl.getUniformLocation(prog, 'u_pointerActive');
      const uScroll = gl.getUniformLocation(prog, 'u_scroll');

      let elapsed = 2.4;
      let lastTs = performance.now();

      const renderFrame = (ts: number) => {
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;

        if (!pausedRef.current && inView && isVisible && !reducedMotion) {
          elapsed += dt;
        }

        pointerX += (targetX - pointerX) * 0.08;
        pointerY += (targetY - pointerY) * 0.08;
        pointerActive += (targetActive - pointerActive) * 0.08;

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, elapsed);
        gl.uniform2f(uPtr, pointerX, pointerY);
        gl.uniform1f(uPtrAct, reducedMotion ? 0 : pointerActive);
        gl.uniform1f(uScroll, scrollNorm);
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        if (!reducedMotion) {
          rafId = requestAnimationFrame(renderFrame);
        }
      };

      renderFrame(performance.now());

      return () => {
        cancelAnimationFrame(rafId);
        io.disconnect();
        ro.disconnect();
        container.removeEventListener('pointermove', onPointerMove);
        container.removeEventListener('pointerleave', onPointerLeave);
        window.removeEventListener('scroll', onScroll);
        document.removeEventListener('visibilitychange', onVisChange);
        gl.deleteBuffer(buf);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.deleteProgram(prog);
      };
    }

    // Fallback: crisp Canvas 2D architectural node lattice
    setMode('canvas2d');
    const ctx = canvas.getContext('2d');
    const drawFallback = (ts: number) => {
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#F5F3EE';
      ctx.fillRect(0, 0, w, h);

      const cols = 10;
      const rows = 8;
      const stepX = w / cols;
      const stepY = h / rows;
      const t = reducedMotion || pausedRef.current ? 1.2 : ts * 0.0005;

      ctx.strokeStyle = 'rgba(20, 21, 23, 0.09)';
      ctx.lineWidth = 1;
      for (let i = 1; i < cols; i++) {
        ctx.beginPath();
        ctx.moveTo(i * stepX, 0);
        ctx.lineTo(i * stepX, h);
        ctx.stroke();
      }
      for (let j = 1; j < rows; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * stepY);
        ctx.lineTo(w, j * stepY);
        ctx.stroke();
      }

      const nodes: Array<{ x: number; y: number; accent: boolean }> = [];
      for (let i = 1; i < cols; i++) {
        for (let j = 1; j < rows; j++) {
          const seed = i * 13 + j * 7;
          if (seed % 3 === 0) continue;
          const x = i * stepX + Math.sin(t + seed) * 14;
          const y = j * stepY + Math.cos(t * 0.9 + seed) * 14;
          nodes.push({ x, y, accent: seed % 5 === 0 });
        }
      }

      ctx.strokeStyle = 'rgba(29, 78, 216, 0.22)';
      for (let a = 0; a < nodes.length; a++) {
        for (let b = a + 1; b < nodes.length; b++) {
          const dx = nodes[a].x - nodes[b].x;
          const dy = nodes[a].y - nodes[b].y;
          if (dx * dx + dy * dy < stepX * stepX * 2.1) {
            ctx.beginPath();
            ctx.moveTo(nodes[a].x, nodes[a].y);
            ctx.lineTo(nodes[b].x, nodes[b].y);
            ctx.stroke();
          }
        }
      }

      for (const n of nodes) {
        ctx.fillStyle = n.accent ? '#C84B31' : '#141517';
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.accent ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFallback);
      }
    };

    rafId = requestAnimationFrame(drawFallback);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[360px] sm:h-[430px] lg:h-[520px] rounded-2xl overflow-hidden border border-[var(--hairline-strong)] bg-[#F5F3EE] select-none"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block w-full h-full"
        aria-label={
          locale === 'zh'
            ? '离散图流与多模态晶格交互着色器画布'
            : 'Interactive discrete graph-flow & token-lattice GLSL shader canvas'
        }
      />

      {/* Top architectural telemetry bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 py-3 text-[0.68rem] font-mono tracking-[0.1em] uppercase text-[#141517]/80">
        <span className="inline-flex items-center gap-2 bg-[#F5F3EE]/88 backdrop-blur-sm px-2.5 py-1 rounded-full border border-black/10">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C84B31]" />
          <span>{mode === 'webgl' ? 'GLSL · GRAPH-FLOW LATTICE' : 'CANVAS2D · LATTICE'}</span>
        </span>
        <span className="hidden sm:inline-block bg-[#F5F3EE]/88 backdrop-blur-sm px-2.5 py-1 rounded-full border border-black/10">
          PTR [{coords.x}, {coords.y}]
        </span>
      </div>

      {/* Bottom caption + accessible pause toggle */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-4 py-3 text-[0.7rem] font-mono text-[#141517]/80">
        <span className="bg-[#F5F3EE]/90 backdrop-blur-sm px-2.5 py-1 rounded-md border border-black/10">
          {locale === 'zh' ? '移动指针扰动离散流场' : 'Move pointer to perturb flow lattice'}
        </span>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="cursor-pointer bg-[#F5F3EE]/95 hover:bg-white px-2.5 py-1 rounded-md border border-black/15 text-[#141517] transition-colors"
          aria-pressed={paused}
        >
          {paused
            ? locale === 'zh'
              ? '继续动效'
              : 'Resume'
            : locale === 'zh'
              ? '暂停动效'
              : 'Pause'}
        </button>
      </div>
    </div>
  );
}
