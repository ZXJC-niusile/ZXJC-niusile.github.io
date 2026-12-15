import type { RefObject } from 'react';
import type { ReservoirChar } from '../../scripts/tokenReservoir';

interface TokenGlassBottleProps {
  chars: ReservoirChar[];
  droppingIds: ReadonlySet<number>;
  reducedMotion: boolean;
  mouthRef: RefObject<HTMLDivElement | null>;
}

interface PileSlot {
  x: number;
  y: number;
  fontSize: number;
  angle: number;
}

/**
 * Computes organic, bottom-up resting pile coordinates inside the bottle cavity
 * (cavity x: 16..60, bottom y: 100 -> shoulder y: 39, up to 120 chars).
 */
function computePileSlot(ch: ReservoirChar, index: number): PileSlot {
  const perRow = 8;
  const row = Math.floor(index / perRow);
  const col = index % perRow;

  // Slightly narrow horizontal spread near shoulder (row >= 11)
  const shoulderTaper = row >= 11 ? Math.min(10, (row - 10) * 2.4) : 0;
  const minX = 18 + shoulderTaper;
  const maxX = 58 - shoulderTaper;
  const span = Math.max(12, maxX - minX);

  // Combine deterministic column distribution + character's own horizontal bias for natural irregular piling
  const colFrac = (col + 0.5) / perRow;
  const blended = colFrac * 0.58 + ch.xNorm * 0.42;
  const x = minX + blended * span;

  // Stack tightly from bottom (y=98) upward with slight organic vertical jitter
  const rowStep = 4.35;
  const jitterY = ((ch.id * 17) % 5) - 2; // -2..+2
  const y = Math.max(39, 98 - row * rowStep + jitterY * 0.65);

  // Scale 12..24px source size cleanly into bottle interior (8.5..13.5 SVG units)
  const fontSize = Number((8.4 + ((ch.size - 12) / 12) * 5.2).toFixed(1));

  return {
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
    fontSize,
    angle: ch.angle,
  };
}

export default function TokenGlassBottle({
  chars,
  droppingIds,
  reducedMotion,
  mouthRef,
}: TokenGlassBottleProps) {
  return (
    <div
      className="relative w-[68px] h-[114px] shrink-0 select-none pointer-events-none"
      data-token-bottle
      data-bottle-count={chars.length}
      aria-hidden="true"
    >
      {/* Anchor positioned at the open bottle mouth for flying character extraction */}
      <div
        ref={mouthRef}
        className="absolute left-1/2 top-[7px] w-1 h-1 -translate-x-1/2 pointer-events-none"
      />

      <svg
        viewBox="0 0 76 118"
        className="w-full h-full overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Interior cavity clipPath: characters stay strictly inside the glass walls */}
          <clipPath id="footer-bottle-cavity">
            <path d="M27.5 23 L48.5 23 L48.5 27 C48.5 32 61 36 61 45 L61 98 C61 102.2 57.6 105 53 105 L23 105 C18.4 105 15 102.2 15 98 L15 45 C15 36 27.5 32 27.5 27 Z" />
          </clipPath>

          {/* Subtle transparent laboratory glass body wash */}
          <linearGradient id="fb-glass-body" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#BCC5CA" stopOpacity="0.28" />
            <stop offset="14%" stopColor="#FFFFFF" stopOpacity="0.34" />
            <stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="72%" stopColor="#BCC5CA" stopOpacity="0.05" />
            <stop offset="88%" stopColor="#FFFFFF" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#92999D" stopOpacity="0.30" />
          </linearGradient>

          {/* Thick refractive glass base gradient */}
          <linearGradient id="fb-glass-base" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#BCC5CA" stopOpacity="0.16" />
            <stop offset="52%" stopColor="#C7CDD0" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#92999D" stopOpacity="0.48" />
          </linearGradient>

          {/* Crisp vertical glass specular reflection */}
          <linearGradient id="fb-specular" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {/* Subtle ground contact shadow */}
        <ellipse cx="38" cy="113.5" rx="25" ry="2.6" fill="#92999D" opacity="0.22" />

        {/* Back lip of open bottle mouth */}
        <ellipse
          cx="38"
          cy="7.5"
          rx="14"
          ry="3.1"
          fill="#BCC5CA"
          fillOpacity="0.22"
          stroke="#92999D"
          strokeWidth="1.05"
        />

        {/* Back transparent glass silhouette */}
        <path
          d="M25.5 8.5 L25.5 25 C25.5 31 11.5 35.5 11.5 45.5 L11.5 101.5 C11.5 107.2 16 111.5 22.5 111.5 L53.5 111.5 C60 111.5 64.5 107.2 64.5 101.5 L64.5 45.5 C64.5 35.5 50.5 31 50.5 25 L50.5 8.5"
          fill="url(#fb-glass-body)"
        />

        {/* Thick refractive glass base band */}
        <path
          d="M12 99.5 C12 103.5 17 105.5 23 105.5 L53 105.5 C59 105.5 64 103.5 64 99.5 L64 102 C64 107.2 59.8 111.2 53.5 111.2 L22.5 111.2 C16.2 111.2 12 107.2 12 102 Z"
          fill="url(#fb-glass-base)"
        />

        {/* Piled collected characters strictly clipped inside glass cavity */}
        <g clipPath="url(#footer-bottle-cavity)">
          {chars.map((ch, idx) => {
            const slot = computePileSlot(ch, idx);
            const isDropping = !reducedMotion && droppingIds.has(ch.id);
            return (
              <g
                key={ch.id}
                transform={`translate(${slot.x}, ${slot.y})`}
              >
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={ch.color}
                  fontSize={slot.fontSize}
                  fontWeight="700"
                  fontFamily="var(--font-sans)"
                  className={isDropping ? 'bottle-char-drop' : undefined}
                  style={
                    isDropping
                      ? ({ '--bc-rot': `${slot.angle}deg` } as React.CSSProperties)
                      : undefined
                  }
                  transform={isDropping ? undefined : `rotate(${slot.angle})`}
                >
                  {ch.glyph}
                </text>
              </g>
            );
          })}
        </g>

        {/* Inner glass wall thickness lines (refraction edges) */}
        <path
          d="M28 11.5 L28 26.5 C28 31.8 15.2 36.2 15.2 45 L15.2 98.5 C15.2 102.2 18.2 104.8 22.8 104.8 L53.2 104.8 C57.8 104.8 60.8 102.2 60.8 98.5 L60.8 45 C60.8 36.2 48 31.8 48 26.5 L48 11.5"
          stroke="#C7CDD0"
          strokeWidth="0.95"
          strokeOpacity="0.82"
        />

        {/* Front specular highlight streaks (left shoulder + body + right rim glint) */}
        <path
          d="M17.8 45.5 C17.8 39.5 23.8 35.8 28.5 31.5"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          opacity="0.85"
        />
        <path
          d="M17.5 51 L17.5 95"
          stroke="url(#fb-specular)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M58.4 49 L58.4 92"
          stroke="#FFFFFF"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.52"
        />
        {/* Internal base refractive highlight */}
        <path
          d="M21 107.8 Q38 110.2 55 107.8"
          stroke="#FFFFFF"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.78"
        />

        {/* Outer glass contour (crisp silver-gray shadow outline) */}
        <path
          d="M24 8.5 L25.5 11.5 L25.5 25 C25.5 31 11.5 35.5 11.5 45.5 L11.5 101.5 C11.5 107.2 16 111.5 22.5 111.5 L53.5 111.5 C60 111.5 64.5 107.2 64.5 101.5 L64.5 45.5 C64.5 35.5 50.5 31 50.5 25 L50.5 11.5 L52 8.5"
          stroke="#92999D"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Flared open mouth front rim */}
        <path
          d="M24 7.8 C24 10.2 52 10.2 52 7.8"
          stroke="#92999D"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M26.5 8.8 C31 10.2 45 10.2 49.5 8.8"
          stroke="#FFFFFF"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.9"
        />
      </svg>
    </div>
  );
}
