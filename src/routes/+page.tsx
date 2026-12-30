import { arrowRight, rocket } from '@prismora/icons'
import { github } from '@prismora/icons/brands'
import { For } from 'fyrqo'
import { CopyCommand } from '../components/CopyCommand.tsx'
import { FeatureArt } from '../components/FeatureArt.tsx'
import { HeroArt } from '../components/HeroArt.tsx'
import { Icon } from '../components/Icon.tsx'
import { IslandsDiagram } from '../components/IslandsDiagram.tsx'
import { HeroField } from '../components/islands/HeroField.tsx'
import { SparkButton, SparkMeter } from '../components/islands/Spark.tsx'
import { kb, SizeMeters } from '../components/SizeMeters.tsx'
import { StoreWire } from '../components/StoreWire.tsx'
import { lighthouse } from '../generated/lighthouse.ts'
import { examples } from '../generated/playground.ts'
import { sizes } from '../generated/sizes.ts'
import { snippets } from '../generated/snippets.ts'
import { FYRQO_VERSION } from '../generated/version.ts'
import { docLink } from '../lib/doc-link.ts'
import {
  ALSO,
  CATEGORY,
  CREATE_COMMAND,
  FAQ,
  FEATURES,
  LIGHTHOUSE_HOME,
  LIGHTHOUSE_NOTE,
  MATRIX,
  RUNS_ON,
  SPEED,
  TABS,
} from '../lib/home.ts'
import { DEFAULT_HOST, HOSTS } from '../lib/hosts.ts'
import { ANY_NATIVE, ANY_RUNTIME, EXPERIMENTAL } from '../lib/runtimes.ts'
import { canonical, GITHUB, SITE } from '../lib/site.ts'
import { TAGLINE } from '../lib/tagline.ts'
import { RELEASE } from '../lib/version.ts'
import { countWord } from '../lib/words.ts'

export const head = {
  title: 'Fyrqo: ship HTML, not JavaScript',
  description: `A TypeScript web framework with compiled signals, inferred islands and global stores, 0 KB of JavaScript by default. Deploy to any JS host, or build a native server in ${ANY_NATIVE}.`,
  meta: [
    { property: 'og:title', content: 'Fyrqo: ship HTML, not JavaScript' },
    {
      property: 'og:description',
      content: `Compiled signals, inferred islands, 0 KB by default. Servers in ${ANY_RUNTIME}.`,
    },
  ],
  links: canonical('/'),
}

/** What the site and the framework are, as search engines read it (schema.org). */
const STRUCTURED_DATA = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: 'Fyrqo', url: `${SITE}/`, description: TAGLINE },
    {
      '@type': 'SoftwareApplication',
      name: 'Fyrqo',
      url: `${SITE}/`,
      description: TAGLINE,
      applicationCategory: 'DeveloperApplication',
      softwareVersion: FYRQO_VERSION,
      license: `${GITHUB}/blob/main/LICENSE`,
      sameAs: [GITHUB],
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
    },
  ],
})

/** A generated snippet by key; a key with no snippet fails the build instead of showing an empty panel. */
function snippet(key: string): string {
  const html = snippets[key]
  if (html === undefined)
    throw new Error(`No snippet "${key}" (content/snippets, src/lib/hosts.ts)`)
  return html
}

/** A line of the guide: its `code` as code. */
function CodeText(props: { text: string }) {
  return <For each={props.text.split('`')}>{(part, i) => (i % 2 ? <code>{part}</code> : part)}</For>
}

/** A section's heading: eyebrow, title and lead, centred: one pattern for every section of the page. */
function Intro(props: { eyebrow: string; title: string; lead?: string }) {
  return (
    <div class="pm-site-intro">
      <p class="pm-eyebrow">{props.eyebrow}</p>
      <h2>{props.title}</h2>
      {props.lead ? <p class="pm-lead">{props.lead}</p> : null}
    </div>
  )
}

export default function Home() {
  return (
    <>
      <script type="application/ld+json">{STRUCTURED_DATA}</script>
      <section class="pm-hero" data-layout="split">
        <HeroField client:idle />
        <div class="pm-hero-copy">
          {/* The release this site is built with, and its notes: never a version typed here. */}
          <a
            class="pm-announce"
            href={`${GITHUB}/releases/tag/${encodeURIComponent(`fyrqo@${FYRQO_VERSION}`)}`}
          >
            <span class="pm-badge">{RELEASE}</span>
            What’s new in this release <Icon data={arrowRight} />
          </a>
          <h1>
            Ship HTML,
            <br />
            <span class="pm-gradient-text">not JavaScript.</span>
          </h1>
          <p class="pm-lead">
            Fyrqo is a TypeScript framework where pages are server-rendered HTML and only the
            interactive parts load code. The compiler finds them for you, and can build the server
            as a native program in {ANY_NATIVE}.
          </p>
          <div class="pm-cluster pm-gap-3">
            <a class="pm-button" data-variant="solid" data-size="lg" href="/docs/quick-start">
              Get started <Icon data={arrowRight} />
            </a>
            <a class="pm-button" data-variant="outline" data-size="lg" href={GITHUB}>
              <Icon data={github} /> Star on GitHub
            </a>
          </div>
          <CopyCommand command={CREATE_COMMAND} />
          <ul class="pm-facts" aria-label="At a glance">
            <li>
              <strong>0 KB</strong> static pages
            </li>
            <li>
              <strong>{kb(sizes.runtime.kb)}</strong> runtime
            </li>
            <li>
              <strong>{LIGHTHOUSE_HOME}</strong> Lighthouse in CI
            </li>
          </ul>
        </div>
        <HeroArt />
      </section>

      <div class="pm-site-section" data-space="sm">
        <p class="pm-eyebrow pm-text-center" id="runs-on">
          One app, every runtime and host
        </p>
        {/* Prismora's marquee: the row moves, stops while pointed at or focused, and with reduced motion is a row
            the reader scrolls. The second copy makes the loop seamless and is hidden from assistive technology. Its
            time follows the number of names, so a longer row moves no faster. */}
        <section class="pm-marquee" tabindex="0" aria-labelledby="runs-on">
          <div class="pm-marquee-track" style={`--pm-marquee-duration: ${RUNS_ON.length * 2}s`}>
            <For each={[...RUNS_ON, ...RUNS_ON.map((r) => ({ ...r, copy: true }))]}>
              {(r) => (
                <div class="pm-logo" aria-hidden={'copy' in r ? 'true' : undefined}>
                  <Icon data={r.icon} />
                  {r.name}
                </div>
              )}
            </For>
          </div>
        </section>
      </div>

      <section class="pm-site-section">
        <Intro
          eyebrow="Developer experience"
          title="Write components. Get islands."
          lead="File routes, loaders, global stores and a one-line deploy target. All TypeScript."
        />
        {/* Prismora tabs, one per snippet. Defined when they come into view (Fyrqo); until then, and
            without JavaScript, every snippet shows, each under its file name. */}
        <pm-tabs class="pm-measure" label="Example code" align="center">
          <For each={TABS}>{(t) => <pm-tab>{t.label}</pm-tab>}</For>
          <For each={TABS}>{(t) => <pm-tab-panel innerHTML={snippet(t.id)} />}</For>
        </pm-tabs>
      </section>

      <section class="pm-site-section" id="islands">
        <Intro
          eyebrow="How it works"
          title="The page arrives complete. Code goes only where it's needed."
          lead="The server sends finished HTML, readable and indexable immediately. Each island loads on its own, when it scrolls into view or the browser is idle. A click that lands early is replayed once it's ready."
        />
        <div class="pm-site-split">
          <figure class="pm-site-split-visual pm-card">
            <IslandsDiagram />
          </figure>
          <ol class="pm-site-steps pm-site-split-copy">
            <li>
              <h3>Render</h3>
              <p>Every route renders to HTML on the server, at build time or per request.</p>
            </li>
            <li>
              <h3>Infer</h3>
              <p>The compiler marks components that use signals, stores or events as islands.</p>
            </li>
            <li>
              <h3>Wake</h3>
              <p>
                A {kb(sizes.loader.kb)} loader brings islands to life on visibility, idle time or
                first interaction.
              </p>
            </li>
          </ol>
        </div>
      </section>

      <section class="pm-site-section">
        <Intro
          eyebrow="Features"
          title="Everything you need, nothing you ship by accident"
          lead="Each card opens the guide that tells the rest."
        />
        {/* A grid on wide screens; on a phone a row to swipe, so the cards are not many screens of scrolling. */}
        <ul class="pm-grid" data-fit data-narrow="scroll" tabindex="0" aria-label="Features">
          <For each={FEATURES}>
            {(f) => (
              <li class="pm-card pm-feature" data-interactive>
                <div class="pm-card-media">
                  <FeatureArt kind={f.art} />
                </div>
                <h3>
                  <a class="pm-card-link" href={`/docs/${f.doc}`}>
                    {f.title}
                  </a>
                </h3>
                <p>{f.body}</p>
              </li>
            )}
          </For>
        </ul>
        {/* What has no card, named by its guide page. */}
        <div class="pm-stack pm-gap-4">
          <h3 class="pm-text-center" id="also">
            Also in the box
          </h3>
          <ul class="pm-cluster pm-justify-center" aria-labelledby="also">
            <For each={ALSO.map(docLink)}>
              {(page) => (
                <li>
                  <a
                    class="pm-button"
                    data-variant="outline"
                    data-tone="neutral"
                    data-size="sm"
                    href={page.href}
                  >
                    {page.label}
                  </a>
                </li>
              )}
            </For>
          </ul>
        </div>
      </section>

      <section class="pm-site-section" id="runtimes">
        <Intro
          eyebrow={`${countWord(MATRIX.length)} runtimes`}
          title={`Write TypeScript. Ship it as ${ANY_RUNTIME}.`}
          lead="The same app builds for each runtime, as a full app or API only. All serve the same HTML byte for byte, checked in CI."
        />
        {/* All beside each other, or one under the other: never one alone in a second row. */}
        <div class="pm-switcher" style="--pm-switch-at: 56rem">
          <For each={MATRIX}>
            {(r) => (
              <article class="pm-card pm-feature" data-interactive>
                <div class="pm-cluster pm-justify-between">
                  <span class="pm-feature-icon">
                    <Icon data={r.icon} />
                  </span>
                  {r.experimental ? (
                    <span class="pm-badge" data-variant="outline">
                      Experimental
                    </span>
                  ) : null}
                </div>
                <h3>
                  <a class="pm-card-link" href={docLink(r.doc).href}>
                    {r.name} runtime
                  </a>
                </h3>
                <p>{r.hosts}</p>
                <p>{r.note}</p>
                <CopyCommand command={r.build} />
              </article>
            )}
          </For>
        </div>
        <p class="pm-caption pm-text-center">
          {EXPERIMENTAL}: some rare cases still behave differently there.{' '}
          <a href="/docs/support#hosts">How each host is tested</a>.
        </p>
      </section>

      <section class="pm-site-section" id="speed">
        <Intro
          eyebrow="Speed"
          title="The same app, measured on every runtime"
          lead="Requests per second, by the kind of route. Every runtime gave the same answers, on the same machine."
        />
        <div class="pm-grid" data-fit data-min="lg">
          <For each={SPEED}>
            {(s) => (
              <div class="pm-card pm-stack pm-gap-4">
                <div>
                  <h3>{s.route}</h3>
                  <p class="pm-caption">
                    <CodeText text={s.does} />
                  </p>
                </div>
                <For each={s.hosts}>
                  {(h) => (
                    <div class="pm-meter" data-fill="gradient">
                      <div class="pm-meter-head">
                        <span>{h.name}</span>
                        <span class="pm-meter-value">{h.rps}</span>
                      </div>
                      <div class="pm-meter-track">
                        <div class="pm-meter-fill" style={`--pm-value:${h.share}`} />
                      </div>
                    </div>
                  )}
                </For>
              </div>
            )}
          </For>
        </div>
        <p class="pm-caption pm-text-center">
          <a href="/docs/performance">The guide</a> has the machine, the versions, the times and the
          memory, a server without a framework beside each, and how to measure it yourself.
        </p>
      </section>

      <section class="pm-site-section">
        <Intro
          eyebrow="Measured, not promised"
          title="Small enough to stop thinking about"
          lead="Brotli sizes, measured when this site was built by the same script that gates CI, and the Lighthouse scores CI asks of this page."
        />
        <div class="pm-grid" data-fit data-min="lg">
          <div class="pm-card">
            <SizeMeters />
          </div>
          <div class="pm-card pm-stack pm-gap-6 pm-justify-center">
            <div class="pm-grid" data-fit data-min="2xs">
              <For each={lighthouse.home}>
                {(c) => (
                  <div
                    class="pm-score"
                    data-tone="success"
                    style={`--pm-value: ${c.min}`}
                    role="img"
                    aria-label={`${CATEGORY[c.id] ?? c.id}: ${c.min}`}
                  >
                    <span class="pm-score-value">{c.min}</span>
                    <span class="pm-score-label">{CATEGORY[c.id] ?? c.id}</span>
                  </div>
                )}
              </For>
            </div>
            <p class="pm-caption">{LIGHTHOUSE_NOTE}</p>
          </div>
        </div>
      </section>

      <section class="pm-site-section" id="demo">
        <Intro
          eyebrow="Live demo"
          title="Two islands. One store. Every tab."
          lead="The button and the meter are separate islands that load independently. They share one global store saved to localStorage. Open this page in a second tab and press Ignite."
        />
        <div class="pm-card spark-demo">
          <div>
            <span class="pm-badge pm-font-mono" data-variant="outline">
              island · SparkButton
            </span>
            <SparkButton />
          </div>
          <div>
            <span class="pm-badge pm-font-mono">store · spark</span>
            <StoreWire />
            <span class="pm-caption">localStorage, every tab</span>
          </div>
          <div>
            <span class="pm-badge pm-font-mono" data-variant="outline">
              island · SparkMeter
            </span>
            <SparkMeter />
          </div>
        </div>
        <p class="pm-caption pm-text-center">
          Try it in the <a href="/playground">playground</a>: {examples.length} small apps, from
          signals to streaming, to edit and run in your browser.
        </p>
      </section>

      <section class="pm-site-section">
        <Intro
          eyebrow="Deploy anywhere"
          title="One app, every host"
          lead="Pick a host: change the adapter in fyrqo.config.ts, then build. The code of the app stays as it is."
        />
        {/* Prismora's choice cards with panels: the checked card's config and command show under all of them, with no
            script. Each panel follows its card, so after the radios a keyboard reaches the shown panel first. */}
        <fieldset class="pm-choice-grid" data-columns="4" data-panels>
          <legend class="pm-visually-hidden">Host</legend>
          <For each={HOSTS}>
            {(host) => (
              <>
                <label class="pm-check-label" data-card>
                  <input
                    type="radio"
                    class="pm-radio"
                    name="host"
                    value={host.id}
                    checked={host.id === DEFAULT_HOST}
                  />
                  <span class="pm-check-text">
                    <span>{host.name}</span>
                    <span class="pm-check-desc">
                      {host.kind}
                      {host.experimental ? ', experimental' : ''}
                    </span>
                  </span>
                </label>
                {/* The panel is a plain block, which the choice grid shows or hides; its layout is inside it (a
                    .pm-stack's own display would win over the grid's hiding). */}
                <div>
                  <div class="pm-stack pm-gap-3">
                    <div innerHTML={snippet(`host-${host.id}`)} />
                    <CopyCommand command={host.command} />
                    <p class="pm-caption">
                      {host.note} <a href={host.doc}>Read the {host.name} guide</a>
                    </p>
                  </div>
                </div>
              </>
            )}
          </For>
        </fieldset>
      </section>

      <section class="pm-site-section">
        <Intro eyebrow="FAQ" title="Questions, answered" />
        <div class="pm-accordion pm-measure">
          <For each={FAQ}>
            {(item) => (
              <details class="pm-accordion-item" name="faq">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            )}
          </For>
        </div>
      </section>

      <section class="pm-site-section">
        <div class="pm-cta">
          <span class="pm-feature-icon">
            <Icon data={rocket} />
          </span>
          <h2>Build something that loads instantly</h2>
          <p class="pm-lead">One command to start. Deploy wherever you like, as {ANY_RUNTIME}.</p>
          <div class="pm-cluster pm-justify-center pm-gap-3">
            <a class="pm-button" data-variant="solid" data-size="lg" href="/docs/quick-start">
              Read the quick start <Icon data={arrowRight} />
            </a>
            <a class="pm-button" data-variant="outline" data-size="lg" href="/docs/islands">
              How islands work
            </a>
          </div>
          <CopyCommand command={CREATE_COMMAND} />
        </div>
      </section>
    </>
  )
}
