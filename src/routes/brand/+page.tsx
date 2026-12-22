import { download } from '@prismora/icons'
import { For, type JSX } from 'fyrqo'
import { Icon } from '../../components/Icon.tsx'
import { BRAND } from '../../lib/brand.ts'
import { callout } from '../../lib/callout.ts'
import { canonical } from '../../lib/site.ts'

export const head = {
  title: 'Brand · Fyrqo',
  description: 'The Fyrqo logo, wordmark, colours and usage guidelines, with downloads.',
  links: canonical('/brand'),
}

/** The logo files, each on the background it is made for. */
const ASSETS = [
  { file: 'logo.svg', label: 'Logo', bg: BRAND.paper },
  { file: 'logo-dark.svg', label: 'Logo, dark', bg: BRAND.ink },
  { file: 'logo-mono.svg', label: 'Logo, mono', bg: BRAND.paper },
  { file: 'glyph.svg', label: 'Glyph', bg: BRAND.paper },
  { file: 'wordmark.svg', label: 'Wordmark', bg: BRAND.paper, wide: true },
  { file: 'wordmark-dark.svg', label: 'Wordmark, dark', bg: BRAND.ink, wide: true },
]

const PNG_SIZES = [1024, 512, 180]

const COLORS = [
  { name: 'Ember', hex: BRAND.ember },
  { name: 'Flame', hex: BRAND.flame },
  { name: 'Magenta', hex: BRAND.magenta },
  { name: 'Ink', hex: BRAND.ink },
  { name: 'Paper', hex: BRAND.paper },
]

const list = (items: string[]): string => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`

/** The usage rules, as the docs' callouts are drawn. */
const DO = callout(
  'TIP',
  list([
    "Use the files as they are, with clear space of at least a quarter of the mark's width.",
    'Use the dark logo on dark backgrounds and the mono logo on photos.',
    'Write the name as “Fyrqo”: one word, capital F. The package and the CLI are lowercase: <code>fyrqo</code>.',
  ]),
  'Do',
)
const DONT = callout(
  'CAUTION',
  list([
    'Recolour, stretch, rotate or redraw the mark.',
    'Combine it with another logo into a new mark.',
    'Use it in a way that suggests endorsement by the project.',
  ]),
  "Don't",
)

/** A part of the page: its heading over its content, as every section of the site is headed. */
function Part(props: { title: string; lead?: string; children: JSX.Element }) {
  return (
    <section class="pm-site-section" data-space="sm">
      <div class="pm-site-intro">
        <h2>{props.title}</h2>
        {props.lead ? <p class="pm-lead">{props.lead}</p> : null}
      </div>
      {props.children}
    </section>
  )
}

export default function Brand() {
  return (
    <>
      <section class="pm-hero">
        <p class="pm-eyebrow">Brand</p>
        <h1 class="pm-display">The Fyrqo spark</h1>
        <p class="pm-lead">
          Fyrqo, said “fir-ko”. The mark is a spark-shaped F cut from an ember gradient: a page that
          ignites only where it needs to. Download the files below for articles, talks and
          integrations.
        </p>
      </section>
      <Part title="Logo">
        <ul class="pm-grid brand-grid" data-fit>
          <For each={ASSETS}>
            {(a) => (
              <li class={a.wide ? 'pm-card brand-wide' : 'pm-card'}>
                {/* The file on its own background: a brand colour, the same in both colour modes. */}
                <div class="pm-card-media brand-art" data-fit="contain" style={`--tile:${a.bg}`}>
                  <img
                    src={`/brand/${a.file}`}
                    alt={`Fyrqo ${a.label.toLowerCase()}`}
                    width={a.wide ? '232' : '96'}
                    height={a.wide ? '64' : '96'}
                    loading="lazy"
                  />
                </div>
                <div class="pm-cluster pm-justify-between">
                  <h3 class="pm-card-title">{a.label}</h3>
                  <a class="pm-button" data-variant="ghost" href={`/brand/${a.file}`} download>
                    <Icon data={download} /> SVG
                  </a>
                </div>
              </li>
            )}
          </For>
        </ul>
        <div class="pm-cluster pm-justify-center pm-gap-2">
          <span class="pm-muted">The logo as PNG:</span>
          <For each={PNG_SIZES}>
            {(px) => (
              <a class="pm-button" data-variant="ghost" href={`/brand/fyrqo-${px}.png`} download>
                <Icon data={download} /> {px} px
              </a>
            )}
          </For>
        </div>
      </Part>
      <Part title="Colours" lead="Ember to Flame to Magenta, on Ink or Paper.">
        <ul class="pm-grid" data-fit data-min="xs">
          <For each={COLORS}>
            {(c) => (
              <li class="pm-stack pm-gap-2">
                <span class="brand-swatch" style={`--swatch:${c.hex}`} />
                <strong>{c.name}</strong>
                <code>{c.hex}</code>
              </li>
            )}
          </For>
        </ul>
      </Part>
      <Part title="Usage">
        <div class="pm-grid" data-fit data-min="lg">
          <div innerHTML={DO} />
          <div innerHTML={DONT} />
        </div>
      </Part>
    </>
  )
}
