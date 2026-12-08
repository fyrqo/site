import { download } from '@prismora/icons'
import { For } from 'fyrqo'
import { Icon } from '../../components/Icon.tsx'

export const head = {
  title: 'Brand · Fyrqo',
  description: 'The Fyrqo logo, wordmark, colours and usage guidelines, with downloads.',
}

const ASSETS = [
  { file: 'logo.svg', label: 'Logo', bg: 'paper' },
  { file: 'logo-dark.svg', label: 'Logo, dark', bg: 'ink' },
  { file: 'logo-mono.svg', label: 'Logo, mono', bg: 'paper' },
  { file: 'glyph.svg', label: 'Glyph', bg: 'paper' },
  { file: 'wordmark.svg', label: 'Wordmark', bg: 'paper', wide: true },
  { file: 'wordmark-dark.svg', label: 'Wordmark, dark', bg: 'ink', wide: true },
]

const COLORS = [
  { name: 'Ember', hex: '#FF8A00' },
  { name: 'Flame', hex: '#FF6A00' },
  { name: 'Magenta', hex: '#FF2D75' },
  { name: 'Ink', hex: '#16121C' },
  { name: 'Paper', hex: '#FFFAF5' },
]

export default function Brand() {
  return (
    <>
      <section class="page-hero">
        <p class="eyebrow">Brand</p>
        <h1>The Fyrqo spark</h1>
        <p class="pm-lead">
          A spark in four shards, one lifted and lit, on an ember gradient: a static page where only
          the islands ignite. Download the files below for articles, talks and integrations.
        </p>
      </section>
      <section class="pm-site-section" data-space="sm">
        <div class="brand-grid">
          <For each={ASSETS}>
            {(a) => (
              <figure class={{ 'brand-tile': true, wide: !!a.wide }} data-reveal>
                <div class="brand-art" data-bg={a.bg}>
                  <img
                    src={`/brand/${a.file}`}
                    alt={`Fyrqo ${a.label.toLowerCase()}`}
                    width={a.wide ? '232' : '96'}
                    height={a.wide ? '64' : '96'}
                    loading="lazy"
                  />
                </div>
                <figcaption>
                  <span>{a.label}</span>
                  <a
                    class="pm-button"
                    data-variant="ghost"
                    data-size="sm"
                    href={`/brand/${a.file}`}
                    download
                  >
                    <Icon data={download} /> SVG
                  </a>
                </figcaption>
              </figure>
            )}
          </For>
        </div>
        <p class="muted">
          PNG: <a href="/brand/fyrqo-1024.png">1024 px</a> ·{' '}
          <a href="/brand/fyrqo-512.png">512 px</a> · <a href="/brand/fyrqo-180.png">180 px</a>
        </p>

        <h2 class="section-title">Colours</h2>
        <div class="swatches">
          <For each={COLORS}>
            {(c) => (
              <div class="swatch" data-reveal>
                <span class="swatch-chip" style={`background:${c.hex}`} />
                <strong>{c.name}</strong>
                <code>{c.hex}</code>
              </div>
            )}
          </For>
        </div>

        <h2 class="section-title">Usage</h2>
        <div class="usage-grid">
          <div class="usage do">
            <h3>Do</h3>
            <ul>
              <li>
                Use the files as they are, with clear space of at least a quarter of the mark's
                width.
              </li>
              <li>Use the dark logo on dark backgrounds and the mono logo on photos.</li>
              <li>Write the name as “Fyrqo”: one word, capital F.</li>
            </ul>
          </div>
          <div class="usage dont">
            <h3>Don't</h3>
            <ul>
              <li>Recolour, stretch, rotate or redraw the mark.</li>
              <li>Combine it with another logo into a new mark.</li>
              <li>Use it in a way that suggests endorsement by the project.</li>
            </ul>
          </div>
        </div>
      </section>
    </>
  )
}
