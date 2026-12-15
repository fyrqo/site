import { lighthouse } from '../generated/lighthouse.ts'

/** The gauge's circumference (2πr, r = 15): a dash offset of it is an empty gauge. */
const GAUGE = 94.25

/**
 * Small looping illustrations for the home page feature cards. Pure SVG + CSS (features.css),
 * coloured by the card's tone, still for prefers-reduced-motion. Decorative: hidden from AT.
 */
export type FeatureArtKind =
  | 'zero'
  | 'islands'
  | 'signals'
  | 'stores'
  | 'navigation'
  | 'errors'
  | 'forms'
  | 'back'
  | 'everywhere'
  | 'budgets'
  | 'safe'
  | 'runtime'
  | 'api'
  | 'realtime'
  | 'data'
  | 'apps'
  | 'streaming'
  | 'rendering'
  | 'middleware'
  | 'lighthouse'
  | 'images'
  | 'i18n'
  | 'caching'
  | 'styling'

const SHIELD = 'M100 6 L132 18 V42 C132 62 118 76 100 82 C82 76 68 62 68 42 V18 Z'

function Art(props: { kind: FeatureArtKind }) {
  switch (props.kind) {
    case 'streaming':
      // The shell arrives at once; a chunk travels in and replaces the skeleton.
      return (
        <>
          <rect class="fa-frame art-control" x="8" y="30" width="32" height="28" rx="6" />
          <path class="fa-wire" d="M40 44 H66" />
          <circle class="fa-dot fa-stream" cx="40" cy="44" r="4" />
          <rect class="fa-frame art-surface" x="66" y="8" width="126" height="72" rx="8" />
          <rect class="fa-solid art-chip" x="78" y="18" width="50" height="7" rx="3.5" />
          <rect class="fa-line art-chip" x="78" y="31" width="100" height="5" rx="2.5" />
          <rect
            class="fa-line fa-shimmer art-control"
            x="78"
            y="44"
            width="102"
            height="26"
            rx="5"
          />
          <g class="fa-pop">
            <rect class="fa-soft art-control" x="78" y="44" width="102" height="26" rx="5" />
            <rect class="fa-solid art-chip" x="86" y="52" width="40" height="5" rx="2.5" />
            <rect class="fa-line art-chip" x="86" y="61" width="70" height="4" rx="2" />
          </g>
        </>
      )
    case 'rendering':
      // One app, a mode per page: each lights up in turn.
      return (
        <>
          {(['SSR', 'SSG', 'ISR', 'SPA'] as const).map((label, i) => (
            <>
              <rect
                class="fa-cell fa-wake art-surface"
                x={12 + i * 46}
                y="22"
                width="38"
                height="44"
                rx="7"
                style={`--d:${(i * 0.6).toFixed(1)}s`}
              />
              <text class="fa-label" x={31 + i * 46} y="48">
                {label}
              </text>
            </>
          ))}
        </>
      )
    case 'lighthouse':
      // A gauge per category CI checks, filling to the score it must reach (lighthouserc.json).
      return (
        <>
          {lighthouse.categories.slice(0, 4).map((c, i) => (
            <>
              <circle class="fa-ring" cx={34 + i * 44} cy="40" r="15" />
              <circle
                class="fa-gauge"
                cx={34 + i * 44}
                cy="40"
                r="15"
                style={`--d:${(i * 0.15).toFixed(2)}s;--to:${(GAUGE * (1 - c.min / 100)).toFixed(2)}`}
              />
              <text class="fa-label fa-score" x={34 + i * 44} y="44">
                {c.min}
              </text>
              <rect class="fa-line art-chip" x={22 + i * 44} y="66" width="24" height="4" rx="2" />
            </>
          ))}
        </>
      )
    case 'middleware':
      // Every request passes one gate on its way to the page.
      return (
        <>
          <path class="fa-wire" d="M18 44 H122" />
          <circle class="fa-dot fa-travel" cx="30" cy="44" r="5" />
          <circle class="fa-dot fa-travel" cx="30" cy="44" r="5" style="--d:1s" />
          <rect class="fa-soft art-surface" x="62" y="16" width="26" height="56" rx="8" />
          <rect class="fa-solid fa-beat art-chip" x="71" y="26" width="8" height="36" rx="4" />
          <rect class="fa-frame art-surface" x="122" y="14" width="64" height="60" rx="8" />
          <rect class="fa-line art-chip" x="132" y="26" width="34" height="6" rx="3" />
          <rect class="fa-line art-chip" x="132" y="40" width="44" height="5" rx="2.5" />
          <rect class="fa-line art-chip" x="132" y="51" width="38" height="5" rx="2.5" />
        </>
      )
    case 'zero':
      return (
        <>
          <rect class="fa-frame art-surface" x="20" y="8" width="104" height="72" rx="8" />
          <rect class="fa-line fa-type art-chip" x="32" y="22" width="60" height="6" rx="3" />
          <rect
            class="fa-line fa-type art-chip"
            x="32"
            y="36"
            width="80"
            height="6"
            rx="3"
            style="--d:.3s"
          />
          <rect
            class="fa-line fa-type art-chip"
            x="32"
            y="50"
            width="70"
            height="6"
            rx="3"
            style="--d:.6s"
          />
          <rect
            class="fa-line fa-type art-chip"
            x="32"
            y="64"
            width="44"
            height="6"
            rx="3"
            style="--d:.9s"
          />
          <g class="fa-pop">
            <rect class="fa-solid art-control" x="130" y="30" width="62" height="28" rx="14" />
            <text class="fa-label fa-on-solid" x="161" y="48">
              0 KB JS
            </text>
          </g>
        </>
      )
    case 'islands':
      return (
        <>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect
              class="art-control"
              class={i === 1 || i === 5 ? 'fa-cell fa-wake' : 'fa-cell'}
              x={28 + (i % 3) * 50}
              y={10 + Math.floor(i / 3) * 38}
              width="42"
              height="30"
              rx="6"
              style={i === 5 ? '--d:1.2s' : undefined}
            />
          ))}
        </>
      )
    case 'signals':
      return (
        <>
          <circle class="fa-solid" cx="40" cy="44" r="18" />
          <text class="fa-label fa-on-solid" x="40" y="48">
            n
          </text>
          <path class="fa-wire" d="M58 44 H136" />
          <circle class="fa-dot fa-travel" cx="58" cy="44" r="4" />
          <rect class="fa-frame art-control" x="136" y="26" width="44" height="36" rx="8" />
          <svg x="136" y="26" width="44" height="36" viewBox="0 0 44 36" aria-hidden="true">
            <g class="fa-count">
              {[1, 2, 3, 4].map((n, i) => (
                <text class="fa-digit" x="22" y={25 + i * 36}>
                  {n}
                </text>
              ))}
            </g>
          </svg>
        </>
      )
    case 'stores':
      return (
        <>
          <rect class="fa-frame art-surface" x="12" y="14" width="70" height="60" rx="8" />
          <rect class="fa-frame art-surface" x="118" y="14" width="70" height="60" rx="8" />
          <path class="fa-wire" d="M82 44 H118" />
          <circle class="fa-dot fa-sync" cx="82" cy="44" r="4" />
          <circle class="fa-solid fa-beat" cx="47" cy="44" r="12" />
          <circle class="fa-solid fa-beat" cx="153" cy="44" r="12" style="--d:.9s" />
          <rect class="fa-line art-chip" x="22" y="22" width="24" height="4" rx="2" />
          <rect class="fa-line art-chip" x="128" y="22" width="24" height="4" rx="2" />
        </>
      )
    case 'navigation':
      return (
        <>
          <rect class="fa-frame art-surface" x="20" y="8" width="160" height="72" rx="8" />
          <rect
            class="fa-solid fa-progress art-chip"
            x="20"
            y="8"
            width="160"
            height="3"
            rx="1.5"
          />
          <rect class="fa-line art-chip" x="32" y="22" width="30" height="50" rx="4" />
          <rect class="fa-line fa-shimmer art-chip" x="72" y="22" width="96" height="8" rx="4" />
          <rect class="fa-line fa-shimmer art-chip" x="72" y="38" width="80" height="6" rx="3" />
          <rect class="fa-line fa-shimmer art-chip" x="72" y="50" width="88" height="6" rx="3" />
          <rect class="fa-line fa-shimmer art-chip" x="72" y="62" width="60" height="6" rx="3" />
        </>
      )
    case 'errors':
      return (
        <g class="fa-shake">
          <rect class="fa-frame art-surface" x="40" y="10" width="120" height="68" rx="8" />
          <rect class="fa-line art-chip" x="54" y="24" width="70" height="6" rx="3" />
          <rect class="fa-line art-chip" x="54" y="38" width="90" height="6" rx="3" />
          <g class="fa-fail">
            <rect class="fa-soft art-surface" x="40" y="10" width="120" height="68" rx="8" />
            <circle class="fa-solid" cx="100" cy="36" r="11" />
            <text class="fa-label fa-on-solid" x="100" y="40">
              !
            </text>
            <rect class="fa-solid art-control" x="80" y="54" width="40" height="12" rx="6" />
          </g>
        </g>
      )
    case 'forms':
      return (
        <>
          <rect class="fa-frame art-control" x="30" y="10" width="140" height="18" rx="5" />
          <rect class="fa-line fa-type art-chip" x="38" y="17" width="60" height="4" rx="2" />
          <rect class="fa-frame art-control" x="30" y="34" width="140" height="18" rx="5" />
          <rect
            class="fa-line fa-type art-chip"
            x="38"
            y="41"
            width="84"
            height="4"
            rx="2"
            style="--d:.4s"
          />
          <rect class="fa-solid fa-press art-control" x="30" y="60" width="62" height="20" rx="6" />
          <g class="fa-done">
            <circle class="fa-soft" cx="150" cy="70" r="10" />
            <path class="fa-tick" d="M145 70 l4 4 l7 -8" />
          </g>
        </>
      )
    case 'back':
      return (
        <>
          <rect class="fa-frame art-surface" x="70" y="2" width="60" height="84" rx="10" />
          <rect class="fa-line art-chip" x="78" y="12" width="44" height="64" rx="4" />
          <g class="fa-swipe">
            <rect class="fa-card art-surface" x="78" y="12" width="44" height="64" rx="4" />
            <rect class="fa-solid art-chip" x="84" y="18" width="22" height="5" rx="2.5" />
          </g>
          <path class="fa-chevron" d="M50 32 l-12 12 l12 12" />
        </>
      )
    case 'everywhere':
      return (
        <>
          {(
            [
              [30, 18],
              [30, 70],
              [100, 6],
              [100, 82],
              [170, 18],
              [170, 70],
            ] as const
          ).map(([x, y], i) => (
            <>
              <path class="fa-wire" d={`M100 44 L${x} ${y}`} />
              <path
                class="fa-pulse"
                d={`M100 44 L${x} ${y}`}
                pathLength="100"
                style={`--d:${(i * 0.35).toFixed(2)}s`}
              />
              <circle class="fa-node" cx={x} cy={y} r="6" />
            </>
          ))}
          <circle class="fa-solid" cx="100" cy="44" r="13" />
        </>
      )
    case 'budgets':
      return (
        <>
          <path class="fa-limit" d="M150 6 V82" />
          {[0.55, 0.85, 0.7].map((w, i) => (
            <>
              <rect
                class="fa-line art-control"
                x="24"
                y={14 + i * 24}
                width="126"
                height="12"
                rx="6"
              />
              <rect
                class="fa-solid fa-grow art-control"
                x="24"
                y={14 + i * 24}
                width={126 * w}
                height="12"
                rx="6"
                style={`--d:${i * 0.25}s`}
              />
            </>
          ))}
          <g class="fa-done">
            <circle class="fa-soft" cx="174" cy="44" r="12" />
            <path class="fa-tick" d="M168 44 l4 4 l8 -9" />
          </g>
        </>
      )
    case 'safe':
      return (
        <>
          <defs>
            <clipPath id="fa-shield">
              <path d={SHIELD} />
            </clipPath>
          </defs>
          <path class="fa-frame" d={SHIELD} />
          <g clip-path="url(#fa-shield)">
            <rect class="fa-soft fa-scan art-control" x="68" y="-10" width="64" height="16" />
          </g>
          <path class="fa-tick fa-tick-lg" d="M88 44 l8 8 l16 -18" />
        </>
      )
    case 'runtime':
      // One codebase, two builds: the switch flips between the TS and the Rust runtime.
      return (
        <>
          <rect class="fa-frame art-control" x="56" y="6" width="88" height="26" rx="13" />
          <rect class="fa-solid fa-knob art-control" x="58" y="8" width="42" height="22" rx="11" />
          <text class="fa-label fa-tsx-a" x="79" y="23">
            TS
          </text>
          <text class="fa-label fa-tsx-b" x="121" y="23">
            RUST
          </text>
          <rect class="fa-line art-chip" x="40" y="44" width="40" height="6" rx="3" />
          <rect class="fa-soft fa-type-ann art-chip" x="82" y="44" width="34" height="6" rx="3" />
          <rect class="fa-line art-chip" x="40" y="58" width="110" height="6" rx="3" />
          <rect class="fa-line art-chip" x="40" y="72" width="76" height="6" rx="3" />
        </>
      )
    case 'api':
      // Endpoints appear in the generated document, one by one.
      return (
        <>
          <rect class="fa-frame art-surface" x="34" y="6" width="132" height="76" rx="8" />
          {(
            [
              ['GET', 18, 64, '0s'],
              ['POST', 40, 52, '.4s'],
              ['GET', 62, 72, '.8s'],
            ] as const
          ).map(([method, y, w, d]) => (
            <g class="fa-pop" style={`--d:${d}`}>
              <rect class="fa-solid art-control" x="44" y={y - 9} width="36" height="16" rx="5" />
              <text class="fa-label fa-on-solid" x="62" y={y + 3}>
                {method}
              </text>
              <rect class="fa-line art-chip" x="88" y={y - 3} width={w} height="5" rx="2.5" />
            </g>
          ))}
        </>
      )
    case 'realtime':
      // Messages travel both ways between the server and two clients.
      return (
        <>
          <path class="fa-wire" d="M56 26 H100 M56 62 H100" />
          <path class="fa-pulse" d="M100 26 H56" pathLength="100" />
          <path class="fa-pulse" d="M56 62 H100" pathLength="100" style="--d:.7s" />
          <path class="fa-wire" d="M100 26 H144 M100 62 H144" />
          <path class="fa-pulse" d="M100 26 H144" pathLength="100" style="--d:.35s" />
          <path class="fa-pulse" d="M144 62 H100" pathLength="100" style="--d:1.05s" />
          <rect class="fa-frame art-control" x="14" y="12" width="42" height="28" rx="6" />
          <rect class="fa-frame art-control" x="14" y="48" width="42" height="28" rx="6" />
          <rect class="fa-frame art-control" x="144" y="12" width="42" height="28" rx="6" />
          <rect class="fa-frame art-control" x="144" y="48" width="42" height="28" rx="6" />
          <circle class="fa-solid fa-beat" cx="100" cy="44" r="13" />
        </>
      )
    case 'data':
      // A database and a key-value store, filled in as rows arrive.
      return (
        <>
          <path class="fa-frame" d="M30 20 C30 10 90 10 90 20 V68 C90 78 30 78 30 68 Z" />
          <path class="fa-wire" d="M30 20 C30 30 90 30 90 20 M30 44 C30 54 90 54 90 44" />
          {[0, 1, 2].map((i) => (
            <>
              <rect
                class="fa-card art-control"
                x="110"
                y={14 + i * 22}
                width="70"
                height="16"
                rx="4"
              />
              <rect class="fa-soft art-chip" x="116" y={19 + i * 22} width="18" height="6" rx="3" />
              <rect
                class="fa-line fa-grow art-chip"
                x="140"
                y={19 + i * 22}
                width="34"
                height="6"
                rx="3"
                style={`--d:${(i * 0.4).toFixed(1)}s`}
              />
            </>
          ))}
        </>
      )
    case 'images':
      // One picture at three widths: each size wakes in turn, as srcset picks the one a screen needs.
      return (
        <>
          {[
            { x: 14, w: 40, h: 30, label: '480' },
            { x: 62, w: 54, h: 44, label: '960' },
            { x: 124, w: 64, h: 60, label: '1920' },
          ].map((s, i) => (
            <>
              <rect
                class="fa-cell fa-wake art-control"
                x={s.x}
                y={76 - s.h}
                width={s.w}
                height={s.h}
                rx="6"
                style={`--d:${(i * 0.6).toFixed(1)}s`}
              />
              <text class="fa-label" x={s.x + s.w / 2} y={80 - s.h / 2}>
                {s.label}
              </text>
            </>
          ))}
        </>
      )
    case 'i18n':
      // One page, its text in one language after another.
      return (
        <>
          <rect class="fa-frame art-surface" x="12" y="12" width="84" height="64" rx="8" />
          <rect class="fa-solid art-chip" x="24" y="24" width="40" height="7" rx="3.5" />
          <rect class="fa-line art-chip" x="24" y="38" width="60" height="5" rx="2.5" />
          <rect class="fa-line art-chip" x="24" y="50" width="48" height="5" rx="2.5" />
          {['Hello', 'Hallo', 'Hola'].map((word, i) => (
            <>
              <rect
                class="fa-cell fa-wake art-control"
                x="112"
                y={14 + i * 22}
                width="76"
                height="18"
                rx="9"
                style={`--d:${(i * 0.8).toFixed(1)}s`}
              />
              <text class="fa-label" x="150" y={27 + i * 22}>
                {word}
              </text>
            </>
          ))}
        </>
      )
    case 'caching':
      // A hashed file is fetched once, squeezed on the way; after that the cache answers.
      return (
        <>
          <rect class="fa-frame art-control" x="10" y="26" width="70" height="36" rx="7" />
          <text class="fa-label" x="45" y="48">
            app.3f9a
          </text>
          <path class="fa-wire" d="M80 44 H122" />
          <circle class="fa-dot fa-travel" cx="80" cy="44" r="4" />
          <rect class="fa-soft art-control" x="122" y="30" width="30" height="28" rx="6" />
          <text class="fa-label" x="137" y="48">
            br
          </text>
          <rect class="fa-cell fa-wake art-control" x="160" y="30" width="32" height="28" rx="6" />
          <text class="fa-label" x="176" y="48">
            304
          </text>
        </>
      )
    case 'styling':
      // One page, its look from a stylesheet: a palette, its last colour still being picked.
      return (
        <>
          <rect class="fa-frame art-surface" x="12" y="12" width="96" height="64" rx="8" />
          <rect class="fa-solid art-chip" x="24" y="24" width="44" height="7" rx="3.5" />
          <rect class="fa-line art-chip" x="24" y="38" width="72" height="5" rx="2.5" />
          <rect class="fa-soft art-control" x="24" y="52" width="32" height="14" rx="7" />
          <circle class="fa-solid" cx="136" cy="44" r="9" />
          <circle class="fa-soft" cx="158" cy="44" r="9" />
          <circle class="fa-cell fa-wake" cx="180" cy="44" r="9" />
        </>
      )
    case 'apps':
      // The same app in a desktop window and on a phone.
      return (
        <>
          <rect class="fa-frame art-surface" x="18" y="10" width="110" height="68" rx="8" />
          <rect class="fa-line art-control" x="18" y="10" width="110" height="12" rx="6" />
          <rect class="fa-soft art-control" x="28" y="30" width="40" height="38" rx="5" />
          <rect class="fa-line art-chip" x="76" y="32" width="42" height="6" rx="3" />
          <rect class="fa-line art-chip" x="76" y="44" width="34" height="6" rx="3" />
          <rect class="fa-frame art-surface" x="142" y="8" width="42" height="74" rx="9" />
          <rect class="fa-soft art-control" x="150" y="20" width="26" height="22" rx="4" />
          <rect class="fa-line art-chip" x="150" y="48" width="26" height="5" rx="2.5" />
          <rect class="fa-line art-chip" x="150" y="58" width="20" height="5" rx="2.5" />
          <circle class="fa-solid fa-beat" cx="48" cy="49" r="8" />
          <circle class="fa-solid fa-beat" cx="163" cy="31" r="6" style="--d:.9s" />
        </>
      )
  }
}

export function FeatureArt(props: { kind: FeatureArtKind }) {
  return (
    <svg class="feature-art" viewBox="0 0 200 88" aria-hidden="true">
      <Art kind={props.kind} />
    </svg>
  )
}
