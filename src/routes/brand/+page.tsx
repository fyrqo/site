import { check, download, x } from '@prismora/icons'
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
      <section class="pm-hero">
        <p class="pm-eyebrow">Brand</p>
        <h1 class="pm-display">The Fyrqo spark</h1>
        <p class="pm-lead">
          A spark in four shards, one lifted and lit, on an ember gradient: a static page where only
          the islands ignite. Download the files below for articles, talks and integrations.
        </p>
      </section>
      <section class="pm-site-section" data-space="sm">
        <div class="pm-grid brand-grid" data-fit>
          <For each={ASSETS}>
            {(a) => (
              <figure
                class={a.wide ? 'pm-stack pm-gap-2 brand-wide' : 'pm-stack pm-gap-2'}
                data-reveal
              >
                <div class="pm-card brand-art" data-bg={a.bg}>
                  <img
                    src={`/brand/${a.file}`}
                    alt={`Fyrqo ${a.label.toLowerCase()}`}
                    width={a.wide ? '232' : '96'}
                    height={a.wide ? '64' : '96'}
                    loading="lazy"
                  />
                </div>
                <figcaption class="pm-cluster pm-justify-between">
                  <strong class="pm-text-sm">{a.label}</strong>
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
        <p class="pm-muted">
          PNG: <a href="/brand/fyrqo-1024.png">1024 px</a> ·{' '}
          <a href="/brand/fyrqo-512.png">512 px</a> · <a href="/brand/fyrqo-180.png">180 px</a>
        </p>

        <h2 class="pm-heading pm-text-2xl">Colours</h2>
        <div class="pm-grid" data-fit style="--pm-grid-min: 9rem">
          <For each={COLORS}>
            {(c) => (
              <div class="pm-stack pm-gap-1" data-reveal>
                <span class="pm-card brand-swatch" style={`background:${c.hex}`} />
                <strong class="pm-text-sm">{c.name}</strong>
                <code class="pm-muted pm-text-xs">{c.hex}</code>
              </div>
            )}
          </For>
        </div>

        <h2 class="pm-heading pm-text-2xl">Usage</h2>
        <div class="pm-grid brand-usage" data-fit data-min="lg">
          <div class="pm-alert" data-tone="success" data-variant="outline" role="note">
            <span class="pm-alert-icon">
              <Icon data={check} />
            </span>
            <p class="pm-alert-title">Do</p>
            <ul class="pm-alert-body">
              <li>
                Use the files as they are, with clear space of at least a quarter of the mark's
                width.
              </li>
              <li>Use the dark logo on dark backgrounds and the mono logo on photos.</li>
              <li>Write the name as “Fyrqo”: one word, capital F.</li>
            </ul>
          </div>
          <div class="pm-alert" data-tone="danger" data-variant="outline" role="note">
            <span class="pm-alert-icon">
              <Icon data={x} />
            </span>
            <p class="pm-alert-title">Don't</p>
            <ul class="pm-alert-body">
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
