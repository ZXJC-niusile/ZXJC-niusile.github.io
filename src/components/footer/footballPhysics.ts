import { FOOTER_MOTION_CONFIG, FOOTER_PALETTE } from '../../data/brandConfig';

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  radius: number;
  scaleX: number;
  scaleY: number;
  visible: boolean;
  mode: 'hidden' | 'incoming' | 'free' | 'dragging' | 'sleeping';
  trail: Array<{ x: number; y: number; alpha: number }>;
}

export interface ImpactParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  vRot: number;
  shape: 'square' | 'shard' | 'dot';
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export function createInitialBall(radius = FOOTER_MOTION_CONFIG.football.radiusPx): BallState {
  return {
    x: -100,
    y: -100,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    radius,
    scaleX: 1,
    scaleY: 1,
    visible: false,
    mode: 'hidden',
    trail: [],
  };
}

export function spawnImpactBurst(
  x: number,
  y: number,
  particles: ImpactParticle[],
  rings: ShockwaveRing[],
  scale = 1
) {
  const palette = [
    FOOTER_PALETTE.ink,
    FOOTER_PALETTE.vermilion,
    FOOTER_PALETTE.cobalt,
    FOOTER_PALETTE.acidLime,
  ];
  const count = Math.round(FOOTER_MOTION_CONFIG.football.impactParticleCount * scale);

  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const speed = (120 + Math.random() * 340) * scale;
    const shapes: Array<'square' | 'shard' | 'dot'> = ['square', 'shard', 'dot'];
    particles.push({
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed - 70 * scale,
      size: 2.5 + Math.random() * 4.5,
      color: palette[i % palette.length],
      alpha: 1,
      life: 0,
      maxLife: 0.48 + Math.random() * 0.36,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 14,
      shape: shapes[i % shapes.length],
    });
  }

  rings.push(
    {
      x,
      y,
      radius: 6,
      maxRadius: 64 * scale,
      alpha: 0.92,
      color: FOOTER_PALETTE.vermilion,
    },
    {
      x,
      y,
      radius: 4,
      maxRadius: 42 * scale,
      alpha: 0.72,
      color: FOOTER_PALETTE.cobalt,
    }
  );
}

/** Steps free-moving ball physics with gravity, drag, bounce restitution, spin, and sleep */
export function stepFreeBall(
  ball: BallState,
  dt: number,
  bounds: { width: number; height: number },
  periodTarget: { x: number; y: number } | null,
  onPeriodRehit?: () => void
) {
  if (ball.mode !== 'free') return;

  const cfg = FOOTER_MOTION_CONFIG.football;
  const r = ball.radius;

  // Gravity & air drag
  ball.vy += cfg.gravityPx * dt;
  const drag = Math.pow(cfg.airDrag, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Recover squash/stretch elastically toward (1, 1)
  const spring = 1 - Math.exp(-dt * 18);
  ball.scaleX += (1 - ball.scaleX) * spring;
  ball.scaleY += (1 - ball.scaleY) * spring;

  // Wall collisions
  if (ball.x - r < 8) {
    ball.x = 8 + r;
    ball.vx = Math.abs(ball.vx) * cfg.restitution;
    ball.scaleX = 0.84;
    ball.scaleY = 1.16;
  } else if (ball.x + r > bounds.width - 8) {
    ball.x = bounds.width - 8 - r;
    ball.vx = -Math.abs(ball.vx) * cfg.restitution;
    ball.scaleX = 0.84;
    ball.scaleY = 1.16;
  }

  // Ceiling collision
  if (ball.y - r < 8) {
    ball.y = 8 + r;
    ball.vy = Math.abs(ball.vy) * cfg.restitution;
    ball.scaleX = 1.14;
    ball.scaleY = 0.86;
  }

  // Floor collision & rolling friction
  const floorY = bounds.height - 10;
  const onGround = ball.y + r >= floorY;
  if (onGround) {
    ball.y = floorY - r;
    if (Math.abs(ball.vy) > 65) {
      ball.vy = -Math.abs(ball.vy) * cfg.restitution;
      ball.scaleX = 1.18;
      ball.scaleY = 0.82;
    } else {
      ball.vy = 0;
    }
    ball.vx *= Math.pow(cfg.groundFriction, dt * 60);
    ball.omega = ball.vx / Math.max(10, r);
  } else {
    ball.omega *= Math.pow(0.992, dt * 60);
  }

  ball.angle += ball.omega * dt;

  // Optional re-hit check against the ZXJC period target
  if (periodTarget && onPeriodRehit) {
    const dx = ball.x - periodTarget.x;
    const dy = ball.y - periodTarget.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ball.vx, ball.vy);
    if (dist < r + 14 && speed > 180) {
      const nx = dx / Math.max(1, dist);
      const ny = dy / Math.max(1, dist);
      ball.vx = nx * speed * 0.65;
      ball.vy = ny * speed * 0.65 - 60;
      ball.scaleX = 0.8;
      ball.scaleY = 1.22;
      onPeriodRehit();
    }
  }

  // Record velocity-aligned motion trail
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 130) {
    ball.trail.push({ x: ball.x, y: ball.y, alpha: Math.min(0.45, speed / 1400) });
    if (ball.trail.length > 10) ball.trail.shift();
  }
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    ball.trail[i].alpha -= dt * 2.2;
    if (ball.trail[i].alpha <= 0.01) ball.trail.splice(i, 1);
  }

  // Sleep when resting on ground with negligible speed
  if (onGround && Math.abs(ball.vx) < cfg.sleepVelocityPx && Math.abs(ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
    ball.omega = 0;
    ball.scaleX = 1;
    ball.scaleY = 1;
    ball.trail.length = 0;
    ball.mode = 'sleeping';
  }
}

/** Renders crisp 2D geometric editorial football (NO Emoji!) */
export function drawEditorialFootball(ctx: CanvasRenderingContext2D, ball: BallState) {
  if (!ball.visible) return;

  // 1. Velocity-aligned ghost motion trail
  for (let i = 0; i < ball.trail.length; i++) {
    const tr = ball.trail[i];
    const frac = (i + 1) / (ball.trail.length + 1);
    ctx.save();
    ctx.globalAlpha = tr.alpha * frac;
    ctx.fillStyle = FOOTER_PALETTE.vermilion;
    ctx.beginPath();
    ctx.arc(tr.x, tr.y, ball.radius * (0.45 + 0.42 * frac), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Subtle contact shadow on stage floor
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.scale(ball.scaleX, ball.scaleY);

  const r = ball.radius;

  // Base crisp editorial paper ball body
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = FOOTER_PALETTE.paperSoft;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = FOOTER_PALETTE.ink;
  ctx.stroke();

  // Clip interior geometric pentagon & seam pattern so it rotates authentically
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(ball.angle);

  // Center pentagon (Ink)
  const drawPoly = (cx: number, cy: number, pr: number, sides: number, rot: number, fill: string) => {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i * Math.PI * 2) / sides;
      const px = cx + Math.cos(a) * pr;
      const py = cy + Math.sin(a) * pr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  // Editorial seam spokes
  ctx.strokeStyle = FOOTER_PALETTE.ink;
  ctx.lineWidth = 1.35;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r * 0.4), Math.sin(a) * (r * 0.4));
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
    // Perimeter accent panels (alternating ink & vermilion/cobalt sports editorial touch)
    const panelColor = i === 0 ? FOOTER_PALETTE.vermilion : i === 2 ? FOOTER_PALETTE.cobalt : FOOTER_PALETTE.ink;
    drawPoly(Math.cos(a) * (r * 0.96), Math.sin(a) * (r * 0.96), r * 0.36, 5, a, panelColor);
  }
  drawPoly(0, 0, r * 0.42, 5, -Math.PI / 2, FOOTER_PALETTE.ink);

  // Subtle rim highlight
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.28, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fill();

  ctx.restore();
  ctx.restore();
}
