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
  shape: 'square' | 'shard' | 'dot' | 'streak';
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

export function createInitialBall(radius = 25): BallState {
  return {
    x: -120,
    y: -120,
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
    FOOTER_PALETTE.vermilion,
    FOOTER_PALETTE.acidLime,
    FOOTER_PALETTE.paperSoft,
    FOOTER_PALETTE.ink,
  ];
  const count = Math.round(32 * scale);

  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.42;
    const speed = (180 + Math.random() * 440) * scale;
    const shapes: Array<'square' | 'shard' | 'dot' | 'streak'> = ['shard', 'streak', 'square', 'dot'];
    particles.push({
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed - 95 * scale,
      size: 3.5 + Math.random() * 6,
      color: palette[i % palette.length],
      alpha: 1,
      life: 0,
      maxLife: 0.54 + Math.random() * 0.38,
      rotation: ang,
      vRot: (Math.random() - 0.5) * 16,
      shape: shapes[i % shapes.length],
    });
  }

  rings.push(
    {
      x,
      y,
      radius: 8,
      maxRadius: 112 * scale,
      alpha: 0.96,
      color: FOOTER_PALETTE.acidLime,
      lineWidth: 4,
    },
    {
      x,
      y,
      radius: 5,
      maxRadius: 76 * scale,
      alpha: 0.9,
      color: FOOTER_PALETTE.vermilion,
      lineWidth: 2.8,
    },
    {
      x,
      y,
      radius: 3,
      maxRadius: 46 * scale,
      alpha: 0.85,
      color: FOOTER_PALETTE.paperSoft,
      lineWidth: 2,
    }
  );
}

/** Heavyweight sports-poster football physics with gravity, drag, bounce deformation, spin & sleep */
export function stepFreeBall(
  ball: BallState,
  dt: number,
  bounds: { width: number; height: number; ceilingY?: number },
  periodTarget: { x: number; y: number } | null,
  onPeriodRehit?: () => void
) {
  if (ball.mode !== 'free') return;

  const cfg = FOOTER_MOTION_CONFIG.football;
  const r = ball.radius;
  const bounce = Math.min(0.88, cfg.restitution * 1.18);
  const ceilingY = bounds.ceilingY ?? 56;

  ball.vy += cfg.gravityPx * 1.12 * dt;
  const drag = Math.pow(cfg.airDrag, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Elastic spring recovery for squash & stretch
  const spring = 1 - Math.exp(-dt * 16);
  ball.scaleX += (1 - ball.scaleX) * spring;
  ball.scaleY += (1 - ball.scaleY) * spring;

  if (ball.x - r < 10) {
    ball.x = 10 + r;
    ball.vx = Math.abs(ball.vx) * bounce;
    ball.scaleX = 0.78;
    ball.scaleY = 1.24;
  } else if (ball.x + r > bounds.width - 10) {
    ball.x = bounds.width - 10 - r;
    ball.vx = -Math.abs(ball.vx) * bounce;
    ball.scaleX = 0.78;
    ball.scaleY = 1.24;
  }

  if (ball.y - r < ceilingY) {
    ball.y = ceilingY + r;
    ball.vy = Math.abs(ball.vy) * bounce;
    ball.scaleX = 1.22;
    ball.scaleY = 0.8;
  }

  const floorY = bounds.height - 10;
  const onGround = ball.y + r >= floorY;
  if (onGround) {
    ball.y = floorY - r;
    if (Math.abs(ball.vy) > 65) {
      ball.vy = -Math.abs(ball.vy) * bounce;
      ball.scaleX = 1.24;
      ball.scaleY = 0.76;
    } else {
      ball.vy = 0;
    }
    ball.vx *= Math.pow(cfg.groundFriction, dt * 60);
    ball.omega = ball.vx / Math.max(12, r);
    if (Math.abs(ball.vx) < cfg.sleepVelocityPx && Math.abs(ball.vy) < 1) {
      ball.vx = 0;
      ball.vy = 0;
      ball.omega = 0;
      ball.trail.length = 0;
      ball.mode = 'sleeping';
    }
  } else {
    ball.omega *= Math.pow(0.992, dt * 60);
  }

  ball.angle += ball.omega * dt;

  if (periodTarget && onPeriodRehit) {
    const dx = ball.x - periodTarget.x;
    const dy = ball.y - periodTarget.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ball.vx, ball.vy);
    if (dist < r + 20 && speed > 170) {
      const nx = dx / Math.max(1, dist);
      const ny = dy / Math.max(1, dist);
      ball.vx = nx * speed * 0.68;
      ball.vy = ny * speed * 0.68 - 70;
      ball.scaleX = 0.74;
      ball.scaleY = 1.28;
      onPeriodRehit();
    }
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 120) {
    ball.trail.push({ x: ball.x, y: ball.y, alpha: Math.min(0.55, speed / 1200) });
    if (ball.trail.length > 12) ball.trail.shift();
  }
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    ball.trail[i].alpha -= dt * 2.1;
    if (ball.trail[i].alpha <= 0.01) ball.trail.splice(i, 1);
  }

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

/** Bold Retro Sports Poster Football (thick ink print contour, Vermilion/Lime/Ink pentagons, comet wake) */
export function drawEditorialFootball(ctx: CanvasRenderingContext2D, ball: BallState) {
  if (!ball.visible) return;

  // 1. Bold layered sports-poster comet wake
  for (let i = 0; i < ball.trail.length; i++) {
    const tr = ball.trail[i];
    const frac = (i + 1) / (ball.trail.length + 1);
    ctx.save();
    ctx.globalAlpha = tr.alpha * frac;
    ctx.fillStyle = i % 2 === 0 ? FOOTER_PALETTE.vermilion : FOOTER_PALETTE.acidLime;
    ctx.beginPath();
    ctx.arc(tr.x, tr.y, ball.radius * (0.4 + 0.52 * frac), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.scale(ball.scaleX, ball.scaleY);

  const r = ball.radius;

  // Crisp offset print drop-shadow (vintage sports screenprint look)
  ctx.beginPath();
  ctx.arc(4, 4, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(25, 34, 44, 0.36)';
  ctx.fill();

  // Base cream-white ball body
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = FOOTER_PALETTE.paperSoft;
  ctx.fill();

  // Clipped rotating geometric pentagons & bold stitching
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(ball.angle);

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

  ctx.strokeStyle = FOOTER_PALETTE.ink;
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r * 0.4), Math.sin(a) * (r * 0.4));
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();

    const panelColor =
      i === 0
        ? FOOTER_PALETTE.vermilion
        : i === 2
          ? FOOTER_PALETTE.acidLime
          : FOOTER_PALETTE.ink;
    drawPoly(Math.cos(a) * (r * 0.96), Math.sin(a) * (r * 0.96), r * 0.39, 5, a, panelColor);
  }
  drawPoly(0, 0, r * 0.44, 5, -Math.PI / 2, FOOTER_PALETTE.ink);

  // Inner specular crescent for 3D editorial volume
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.28, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fill();
  ctx.restore();

  // Thick screenprint ink outer ring
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = FOOTER_PALETTE.ink;
  ctx.stroke();

  ctx.restore();
}
