/** The Fyrqo spark: three settled shards and one lifted, lit shard (an island). */
const SPARK =
  'M27.7 33.7V12.7Q20.2 26.2 6.7 33.7ZM27.7 36.3V57.3Q20.2 43.8 6.7 36.3ZM30.3 36.3V57.3Q37.8 43.8 51.3 36.3Z'
const ISLAND = 'M34 30V9Q41.5 22.5 55 30Z'

const WIRES = [
  { d: 'M280 220 C 220 170 170 120 118 100', delay: 0, calm: false },
  { d: 'M280 220 C 360 180 400 120 448 96', delay: 0.9, calm: false },
  { d: 'M280 220 C 360 270 410 320 452 340', delay: 1.8, calm: false },
  { d: 'M280 220 C 210 270 160 310 108 334', delay: 0, calm: true },
]

const SPARKS = [
  { x: 262, d: 0 },
  { x: 290, d: 1.1 },
  { x: 276, d: 2.3 },
  { x: 300, d: 0.6 },
  { x: 254, d: 1.7 },
  { x: 284, d: 2.9 },
]

/**
 * The hero illustration: the Fyrqo spark at the centre of a static page, with
 * islands orbiting it. Static HTML cards stay calm; island cards light up as code
 * reaches them. Pure SVG + CSS; motion stops for prefers-reduced-motion.
 */
export function HeroArt() {
  return (
    <svg class="hero-art" viewBox="0 0 560 440" role="img" aria-labelledby="hero-art-title">
      <title id="hero-art-title">
        The Fyrqo spark sends code only to interactive islands; the rest of the page stays static
        HTML
      </title>
      <defs>
        <linearGradient id="ha-brand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#FF8A00" />
          <stop offset="0.5" stop-color="#FF6A00" />
          <stop offset="1" stop-color="#FF2D75" />
        </linearGradient>
        <radialGradient id="ha-glow">
          <stop offset="0" stop-color="#FF6A00" stop-opacity="0.55" />
          <stop offset="0.6" stop-color="#FF2D75" stop-opacity="0.12" />
          <stop offset="1" stop-color="#FF2D75" stop-opacity="0" />
        </radialGradient>
      </defs>

      <g class="ha-orbits" fill="none">
        <ellipse class="ha-orbit" cx="280" cy="220" rx="236" ry="150" />
        <ellipse class="ha-orbit ha-orbit-2" cx="280" cy="220" rx="170" ry="104" />
        <ellipse class="ha-orbit ha-orbit-3" cx="280" cy="220" rx="104" ry="64" />
      </g>

      <g class="ha-wires" fill="none">
        {WIRES.map((w) => (
          <>
            <path class="ha-wire-base" d={w.d} />
            {w.calm ? null : (
              <path class="ha-wire-pulse" d={w.d} pathLength="100" style={`--d:${w.delay}s`} />
            )}
          </>
        ))}
      </g>

      <circle class="ha-glow" cx="280" cy="220" r="120" fill="url(#ha-glow)" />

      <g class="ha-core">
        <rect x="236" y="176" width="88" height="88" rx="20.6" fill="url(#ha-brand)" />
        {/* Its own viewport, the same 64×64 geometry as the logo (no transform: the art's
            transform-box would shift it). */}
        <svg x="236" y="176" width="88" height="88" viewBox="0 0 64 64" aria-hidden="true">
          <path fill="#fff" fill-opacity="0.6" d={SPARK} />
          <path fill="#fff" d={ISLAND} />
        </svg>
      </g>

      <g class="ha-sparks">
        {SPARKS.map((s) => (
          <circle class="ha-spark" cx={s.x} cy="178" r="2.6" style={`--d:${s.d}s`} />
        ))}
      </g>

      {/* Island: counter */}
      <g class="ha-card ha-island" style="--d:0s">
        <rect class="ha-card-bg" x="28" y="56" width="160" height="88" rx="14" />
        <text class="ha-tag" x="44" y="80">
          island · Counter
        </text>
        <rect class="ha-btn" x="44" y="94" width="34" height="34" rx="9" />
        <text class="ha-btn-t" x="61" y="117">
          −
        </text>
        <text class="ha-num" x="108" y="120">
          42
        </text>
        <rect class="ha-btn ha-btn-solid" x="138" y="94" width="34" height="34" rx="9" />
        <text class="ha-btn-t ha-btn-t-solid" x="155" y="117">
          +
        </text>
      </g>

      {/* Island: cart */}
      <g class="ha-card ha-island" style="--d:.9s">
        <rect class="ha-card-bg" x="388" y="44" width="148" height="92" rx="14" />
        <text class="ha-tag" x="404" y="68">
          island · Cart
        </text>
        <rect class="ha-line" x="404" y="82" width="70" height="8" rx="4" />
        <rect class="ha-line ha-line-2" x="404" y="100" width="48" height="8" rx="4" />
        <circle class="ha-badge" cx="506" cy="104" r="15" />
        <text class="ha-badge-t" x="506" y="109">
          3
        </text>
      </g>

      {/* Island: search */}
      <g class="ha-card ha-island" style="--d:1.8s">
        <rect class="ha-card-bg" x="372" y="300" width="164" height="80" rx="14" />
        <text class="ha-tag" x="388" y="324">
          island · Search
        </text>
        <rect class="ha-input" x="388" y="336" width="132" height="28" rx="8" />
        <text class="ha-kbd" x="492" y="355">
          ⌘K
        </text>
        <rect class="ha-caret" x="398" y="343" width="2" height="14" />
      </g>

      {/* Static HTML: never hydrated */}
      <g class="ha-card ha-static">
        <rect class="ha-card-bg" x="20" y="290" width="172" height="104" rx="14" />
        <text class="ha-tag ha-tag-static" x="36" y="314">
          static HTML · 0 KB
        </text>
        <rect class="ha-line" x="36" y="328" width="136" height="8" rx="4" />
        <rect class="ha-line" x="36" y="344" width="112" height="8" rx="4" />
        <rect class="ha-line" x="36" y="360" width="124" height="8" rx="4" />
      </g>
    </svg>
  )
}
