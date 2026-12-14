import {
  arrowRight,
  cloud,
  cpu,
  globe,
  layers,
  rocket,
  smartphone,
  terminal,
} from '@prismora/icons'
import {
  appleLogo,
  bun,
  cloudflare,
  docker,
  github,
  linux,
  netlify,
  nodejs,
  typescript,
  vercel,
} from '@prismora/icons/brands'
import { For } from 'fyrqo'
import { CopyCommand } from '../components/CopyCommand.tsx'
import { FeatureArt, type FeatureArtKind } from '../components/FeatureArt.tsx'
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
import { HOST_GROUPS } from '../lib/hosts.ts'
import { GITHUB } from '../lib/site.ts'

export const head = {
  title: 'Fyrqo: ship HTML, not JavaScript',
  description:
    'A TypeScript web framework with compiled signals, inferred islands and global stores, 0 KB of JavaScript by default. Deploy to any JS host, or compile the same app to native Rust.',
  meta: [
    { property: 'og:title', content: 'Fyrqo: ship HTML, not JavaScript' },
    {
      property: 'og:description',
      content: 'Compiled signals, inferred islands, 0 KB by default. TypeScript or native Rust.',
    },
  ],
}

const RUNTIMES = [
  { name: 'Bun', icon: bun },
  { name: 'Node.js', icon: nodejs },
  { name: 'Deno', icon: terminal },
  { name: 'Cloudflare', icon: cloudflare },
  { name: 'Vercel', icon: vercel },
  { name: 'Netlify', icon: netlify },
  { name: 'AWS Lambda', icon: cloud },
  { name: 'Static hosts', icon: globe },
  { name: 'Rust', icon: cpu },
  { name: 'Docker', icon: docker },
  { name: 'macOS & iOS', icon: appleLogo },
  { name: 'Android', icon: smartphone },
  { name: 'Linux', icon: linux },
  { name: 'TypeScript', icon: typescript },
]

const RUNTIME = kb(sizes.runtime.kb, 1)
/** Lighthouse's category ids (lighthouserc.json) as the report names them. */
const CATEGORY: Record<string, string> = {
  performance: 'Performance',
  accessibility: 'Accessibility',
  'best-practices': 'Best practices',
  seo: 'SEO',
}
/** The lowest score CI accepts in any category. */
const LIGHTHOUSE_MIN = Math.min(...lighthouse.categories.map((c) => c.min))
/** The pages CI runs Lighthouse on, as a sentence names them. */
const LIGHTHOUSE_PAGES = lighthouse.pages.map((p) => (p === '/' ? 'the home page' : p)).join(', ')
/** "98 in Performance and 100 in Accessibility, Best practices and SEO": the categories by their minimum. */
const LIGHTHOUSE_RULE = (() => {
  const byMin = new Map<number, string[]>()
  for (const c of lighthouse.categories)
    byMin.set(c.min, [...(byMin.get(c.min) ?? []), CATEGORY[c.id] ?? c.id])
  const list = (names: string[]) =>
    names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '')
  return [...byMin].map(([min, names]) => `${min} in ${list(names)}`).join(' and ')
})()

const FEATURES: { art: FeatureArtKind; tone: string; title: string; body: string }[] = [
  {
    art: 'zero',
    tone: 'accent',
    title: '0 KB by default',
    body: 'Pages render to HTML on the server. A page without interactivity ships no JavaScript at all.',
  },
  {
    art: 'islands',
    tone: 'secondary',
    title: 'Islands, inferred',
    body: 'Use a signal, a store or an event handler and the compiler makes that component an island. No directives to forget.',
  },
  {
    art: 'signals',
    tone: 'info',
    title: 'Compiled signals',
    body: `TSX compiles to cloned templates with direct bindings. No virtual DOM, no re-renders, ${RUNTIME} of runtime.`,
  },
  {
    art: 'stores',
    tone: 'success',
    title: 'Global state, persisted',
    body: 'Stores shared by every island, saved to localStorage or IndexedDB, synced live across tabs.',
  },
  {
    art: 'navigation',
    tone: 'warning',
    title: 'Navigation, your way',
    body: 'Prerendered page loads by default. Or turn on client navigation: no reloads, +loading skeletons and a navigation state for your own animations.',
  },
  {
    art: 'errors',
    tone: 'danger',
    title: 'Errors, contained',
    body: '+error and +404 pages render inside your layouts with the right status. A crashing island keeps its HTML; the page keeps working.',
  },
  {
    art: 'forms',
    tone: 'success',
    title: 'Forms that just work',
    body: 'Forms post to server actions, even before JavaScript loads. With client navigation they submit in the background, with a submitting state.',
  },
  {
    art: 'back',
    tone: 'info',
    title: 'A real back button',
    body: 'Every navigation is a history entry and back closes open menus and dialogs first. Android back and the iOS swipe never exit by surprise.',
  },
  {
    art: 'streaming',
    tone: 'info',
    title: 'Streaming, not waiting',
    body: 'The page is sent at once; slow data streams into place when it arrives. defer, <Await>, <Suspense>, async components and +loading.',
  },
  {
    art: 'rendering',
    tone: 'secondary',
    title: 'Every rendering mode',
    body: 'SSR, prerendered at build, regenerated in the background (ISR), client-only or fully static. One export per page picks it.',
  },
  {
    art: 'middleware',
    tone: 'warning',
    title: 'Middleware and HTTP done right',
    body: 'One handle() in src/hooks.ts for auth, locals and headers. ETags and 304s, proper HEAD, and server code that never reaches the browser.',
  },
  {
    art: 'everywhere',
    tone: 'accent',
    title: 'Runs everywhere',
    body: 'One web-standard Request → Response handler. Adapters for Bun, Node, Deno, Cloudflare, Vercel, Netlify, Lambda and static.',
  },
  {
    art: 'lighthouse',
    tone: 'success',
    title: 'Lighthouse, gated in CI',
    body: `HTML first, tiny JS, inlined critical CSS and per-page head tags for SEO. CI fails this site below ${LIGHTHOUSE_RULE}.`,
  },
  {
    art: 'images',
    tone: 'info',
    title: 'Responsive images',
    body: '<Image> builds AVIF and WebP at several widths with srcset and sizes, keeps the space so nothing shifts, and fetches the LCP image first.',
  },
  {
    art: 'caching',
    tone: 'warning',
    title: 'Cached and compressed',
    body: 'Hashed assets are cached for good, HTML caching is one option, and the self-hosted adapters serve brotli and gzip.',
  },
  {
    art: 'budgets',
    tone: 'secondary',
    title: 'Budgets that fail CI',
    body: 'Every bundle has a brotli budget. Go over it and the build fails, so the numbers on this page stay true.',
  },
  {
    art: 'styling',
    tone: 'secondary',
    title: 'Bring your own CSS',
    body: 'Write plain CSS; a small stylesheet is inlined into the page. Bring the design system you like: this site uses Prismora.',
  },
  {
    art: 'safe',
    tone: 'info',
    title: 'Safe by default',
    body: 'Escaped output, same-origin form actions, security headers, hidden error details in production and per-request state on the server.',
  },
  {
    art: 'runtime',
    tone: 'warning',
    title: 'TypeScript or native Rust',
    body: 'Write TypeScript, then build for a JS host or compile the same server code to a Rust binary or Wasm worker. No JS engine inside, the same HTML byte for byte.',
  },
  {
    art: 'api',
    tone: 'info',
    title: 'APIs with OpenAPI 3.2',
    body: 'Describe an endpoint once with s.* schemas: validated input, RFC 9457 errors, an OpenAPI document, a reference page and a typed client. Or run API-only.',
  },
  {
    art: 'realtime',
    tone: 'secondary',
    title: 'Typed realtime',
    body: 'Channels with typed events, RPC, rooms and presence over WebSocket or SSE, plus WebRTC signalling. One contract for the server and the browser.',
  },
  {
    art: 'i18n',
    tone: 'success',
    title: 'Translation without keys',
    body: 'Write plain text in TSX. The build extracts it into gettext catalogs and compiles the lookups, routed by path prefix, domain, query or cookie, on both runtimes.',
  },
  {
    art: 'data',
    tone: 'success',
    title: 'Storage built in',
    body: 'ctx.kv and ctx.db in every loader and endpoint: SQLite locally, Cloudflare KV and D1 in production. The same code on both runtimes.',
  },
  {
    art: 'apps',
    tone: 'accent',
    title: 'Desktop, mobile and PWA',
    body: 'Ship to Windows, macOS, Linux, Android and iOS with Tauri 2, the backend running offline inside the app, or as an installable PWA from two config options.',
  },
]

const TABS = [
  { id: 'page', label: 'Page' },
  { id: 'island', label: 'Island' },
  { id: 'store', label: 'Store' },
  { id: 'config', label: 'Deploy' },
]

const MATRIX = [
  {
    icon: typescript,
    name: 'TypeScript runtime',
    cmd: 'fyrqo build',
    hosts: 'Bun, Node, Deno, Cloudflare, Vercel, Netlify, AWS Lambda, static',
    note: 'Use any npm package on the server.',
  },
  {
    icon: cpu,
    name: 'Rust runtime',
    cmd: 'fyrqo build --runtime rust',
    hosts: 'A native binary (Docker, VPS, Fly), a Cloudflare Wasm worker, a Tauri app',
    note: 'No JS engine on the server. Call Rust crates from TS with rust: imports.',
  },
]

const FAQ = [
  {
    q: 'Is Fyrqo ready for production?',
    a: 'Fyrqo is pre-1.0. The core is tested end to end in real browsers and this site runs on it, but APIs can still change in minor versions, always with migration notes. Pin your version and read the changelog.',
  },
  {
    q: 'Do I need Bun?',
    a: 'Bun 1.4 or newer runs the tooling (dev server and build) because it is fast. What you deploy is a web-standard handler that runs on Node, Deno, Cloudflare, Vercel, Netlify, AWS Lambda, as plain static files, or as a native Rust binary.',
  },
  {
    q: 'Why a Rust runtime, and do I have to write Rust?',
    a: 'No Rust needed: you write TypeScript. The Rust build compiles your pages, loaders and endpoints into a native binary for lower latency and memory, with no JS engine inside. dev always runs your TS on Bun and checks, as you type, that the server code can be compiled. Rust code of your own is optional, through rust: imports.',
  },
  {
    q: 'Can I use npm packages?',
    a: 'In islands and browser code, any package. On the server, with the TypeScript runtime, too. For the Rust runtime, server code sticks to what can be compiled (Fyrqo’s built-ins cover data, fetch, formatting and validation), or pairs an npm package with a Rust crate per function.',
  },
  {
    q: 'Can Fyrqo serve only an API?',
    a: 'Yes. mode: api (or --mode api when the server starts) serves only endpoints, hooks, channels and the OpenAPI document, with CORS, from the same build. Use it for a separate frontend or a mobile app.',
  },
  {
    q: 'How do islands share state?',
    a: 'With stores. defineStore() gives every island on the page the same instance, one instance per request on the server, and optional persistence to localStorage or IndexedDB with cross-tab sync.',
  },
  {
    q: 'Can I use React components?',
    a: 'No. Fyrqo compiles TSX to its own tiny runtime, so React libraries won’t run. Plain DOM libraries and web components work inside islands, and CSS-only design systems like Prismora work everywhere.',
  },
  {
    q: 'Does it work without JavaScript?',
    a: 'Yes. Pages are complete HTML and forms post to server actions, so content and core flows work before (or without) any script.',
  },
  {
    q: 'What about mobile, desktop and browser extensions?',
    a: 'Client navigation already behaves like a native app: a real back button and overlays that close on back. Desktop and mobile apps ship with Tauri 2, with the whole backend running offline inside the app, and an installable PWA that opens offline takes two config options. Browser extensions are on the roadmap.',
  },
]

export default function Home() {
  return (
    <>
      <section class="pm-hero" data-layout="split">
        <HeroField client:idle />
        <div class="pm-hero-copy">
          {/* The release this site is built with, and its notes: never a version typed here. */}
          <a
            class="pm-announce"
            href={`${GITHUB}/releases/tag/${encodeURIComponent(`fyrqo@${FYRQO_VERSION}`)}`}
          >
            <span class="pm-badge" data-variant="solid">
              {FYRQO_VERSION}
            </span>
            What’s new in this release <Icon data={arrowRight} />
          </a>
          <h1>
            Ship HTML,
            <br />
            <span class="pm-gradient-text" data-motion="sweep">
              not JavaScript.
            </span>
          </h1>
          <p class="pm-lead">
            Fyrqo is a TypeScript framework where pages are server-rendered HTML and only the
            interactive parts load code. The compiler finds them for you, and can build the server
            side as native Rust.
          </p>
          <div class="pm-cluster pm-gap-3">
            <a class="pm-button" data-variant="solid" data-size="lg" href="/docs/quick-start">
              Get started <Icon data={arrowRight} />
            </a>
            <a class="pm-button" data-variant="outline" data-size="lg" href={GITHUB}>
              <Icon data={github} /> Star on GitHub
            </a>
          </div>
          <CopyCommand command="bun create fyrqo my-app" />
          <ul class="pm-facts" aria-label="At a glance">
            <li>
              <strong>0 KB</strong> static pages
            </li>
            <li>
              <strong>{RUNTIME}</strong> runtime
            </li>
            <li>
              <strong>{LIGHTHOUSE_MIN}+</strong> Lighthouse in CI
            </li>
          </ul>
        </div>
        <HeroArt />
      </section>

      <section class="pm-stack pm-gap-3" aria-label="Runs on">
        <p class="pm-caption pm-text-center">One build, every runtime and host</p>
        {/* Prismora's marquee: pauses on hover and focus, and is a row to scroll with reduced motion. */}
        {/* biome-ignore lint/a11y/useSemanticElements: a scrollable group of logos, not a form fieldset */}
        <div class="pm-marquee" tabindex="0" role="group" aria-label="Runtimes and hosts">
          <div class="pm-marquee-track">
            <For each={RUNTIMES}>
              {(r) => (
                <span class="pm-logo">
                  <Icon data={r.icon} />
                  {r.name}
                </span>
              )}
            </For>
            {/* The second pass is the loop's seam, hidden from assistive tech so each name is read once. */}
            <For each={RUNTIMES}>
              {(r) => (
                <span class="pm-logo" aria-hidden="true">
                  <Icon data={r.icon} />
                  {r.name}
                </span>
              )}
            </For>
          </div>
        </div>
      </section>

      <section class="pm-site-section">
        <div class="pm-site-intro">
          <p class="pm-eyebrow">Developer experience</p>
          <h2>Write components. Get islands.</h2>
          <p class="pm-lead">
            File routes, loaders, global stores and a one-line deploy target. All TypeScript.
          </p>
        </div>
        {/* Prismora tabs, one per snippet. Defined when they come into view (the Elements island); until then, and
            without JavaScript, every snippet shows, each under its file name. */}
        <pm-tabs class="pm-measure" label="Example code" variant="pills" align="center" data-reveal>
          <For each={TABS}>{(t) => <pm-tab>{t.label}</pm-tab>}</For>
          <For each={TABS}>{(t) => <pm-tab-panel innerHTML={snippets[t.id] ?? ''} />}</For>
        </pm-tabs>
      </section>

      <section class="pm-site-section" id="islands">
        <div class="pm-site-split">
          <div class="pm-site-split-copy">
            <p class="pm-eyebrow">How it works</p>
            <h2>The page arrives complete. Code goes only where it's needed.</h2>
            <p class="pm-lead">
              The server sends finished HTML, readable and indexable immediately. Each island loads
              on its own, when it scrolls into view or the browser is idle. A click that lands early
              is replayed once it's ready.
            </p>
          </div>
          <figure class="pm-site-split-visual pm-card" data-reveal>
            <IslandsDiagram />
          </figure>
        </div>
        <ol class="pm-site-steps">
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
              A {kb(sizes.loader.kb, 1)} loader brings islands to life on visibility, idle time or
              first interaction.
            </p>
          </li>
        </ol>
      </section>

      <section class="pm-site-section">
        <div class="pm-site-intro">
          <p class="pm-eyebrow">Features</p>
          <h2>Everything you need, nothing you ship by accident</h2>
        </div>
        {/* A grid on wide screens; on a phone a row to swipe, so twenty cards are not six screens of scrolling. */}
        <section class="pm-grid" data-fit data-narrow="scroll" tabindex="0" aria-label="Features">
          <For each={FEATURES}>
            {(f) => (
              <article class="pm-card pm-feature" data-tone={f.tone} data-reveal>
                <FeatureArt kind={f.art} />
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </article>
            )}
          </For>
        </section>
      </section>

      <section class="pm-site-section" id="runtimes">
        <div class="pm-site-intro">
          <p class="pm-eyebrow">Two runtimes</p>
          <h2>Write TypeScript. Ship it as TypeScript or Rust.</h2>
          <p class="pm-lead">
            The same app builds for either runtime, as a full app or API only. Both serve the same
            HTML byte for byte, checked in CI.
          </p>
        </div>
        <div class="pm-grid" data-fit data-min="lg">
          <For each={MATRIX}>
            {(r) => (
              <article class="pm-card pm-feature" data-interactive data-reveal>
                <span class="pm-feature-icon">
                  <Icon data={r.icon} />
                </span>
                <h3>
                  <a class="pm-card-link" href="/docs/runtimes">
                    {r.name}
                  </a>
                </h3>
                <code class="pm-text-accent pm-text-sm">{r.cmd}</code>
                <p>{r.hosts}</p>
                <p class="pm-text-fg">{r.note}</p>
              </article>
            )}
          </For>
        </div>
      </section>

      <section class="pm-site-section">
        <div class="pm-site-intro">
          <p class="pm-eyebrow">Measured, not promised</p>
          <h2>Small enough to stop thinking about</h2>
          <p class="pm-lead">
            Brotli sizes, measured when this site was built by the same script that gates CI. Each
            bar is drawn against its budget; going over fails the build.
          </p>
        </div>
        <div class="pm-grid" data-fit data-min="lg">
          <div class="pm-card" data-reveal>
            <SizeMeters />
          </div>
          <div class="pm-card pm-justify-center" data-reveal>
            <div class="pm-grid" data-fit style="--pm-grid-min: 7rem">
              <For each={lighthouse.categories}>
                {(c) => (
                  <div
                    class="pm-score"
                    data-tone="success"
                    data-reveal
                    style={`--pm-value: ${c.min}`}
                  >
                    <span class="pm-score-value">{c.min}</span>
                    <span class="pm-score-label">{CATEGORY[c.id] ?? c.id}</span>
                  </div>
                )}
              </For>
            </div>
            <p class="pm-caption pm-text-center">
              {`The lowest scores CI accepts from Lighthouse (mobile) on ${LIGHTHOUSE_PAGES}: a commit that scores lower fails.`}
            </p>
          </div>
        </div>
      </section>

      <section class="pm-site-section" id="demo">
        <div class="pm-site-intro">
          <p class="pm-eyebrow">Live demo</p>
          <h2>Two islands. One store. Every tab.</h2>
          <p class="pm-lead">
            The button and the meter are separate islands that load independently. They share one
            global store saved to localStorage. Open this page in a second tab and press Ignite.
          </p>
        </div>
        <div class="pm-card spark-demo" data-reveal>
          <div>
            <span class="pm-badge pm-font-mono" data-variant="outline">
              island · SparkButton
            </span>
            <SparkButton />
          </div>
          <div>
            <span class="pm-badge pm-font-mono" data-tone="accent">
              store · spark
            </span>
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
        <p class="pm-muted pm-text-center">
          Try it in the <a href="/playground">playground</a>: {examples.length} small apps, from
          signals to streaming, to edit and run in your browser.
        </p>
      </section>

      <section class="pm-site-section">
        <div class="pm-site-intro">
          <p class="pm-eyebrow">Deploy anywhere</p>
          <h2>One app, every host</h2>
          <p class="pm-lead">
            Pick a host: one line of fyrqo.config.ts changes, and one command ships it. Desktop and
            mobile apps build with Tauri.
          </p>
        </div>
        <fieldset class="pm-field hosts">
          <legend class="pm-visually-hidden">Host</legend>
          <For each={HOST_GROUPS}>
            {(group) => (
              <>
                <p class="pm-eyebrow">{group.name}</p>
                <For each={group.hosts}>
                  {(host) => (
                    <>
                      <label class="pm-check-label" data-card>
                        <input
                          type="radio"
                          class="pm-radio"
                          name="host"
                          value={host.id}
                          checked={host.id === 'cloudflare'}
                        />
                        <span class="pm-cluster pm-gap-2">
                          <Icon data={host.icon} />
                          {host.name}
                        </span>
                      </label>
                      <div class="pm-stack pm-gap-3">
                        <div innerHTML={snippets[`host-${host.id}`] ?? ''} />
                        <CopyCommand command={host.command} />
                        <p class="pm-muted pm-text-sm">
                          {host.note} <a href={host.doc}>Read the guide</a>
                        </p>
                      </div>
                    </>
                  )}
                </For>
              </>
            )}
          </For>
        </fieldset>
      </section>

      <section class="pm-site-section">
        <div class="pm-site-intro">
          <p class="pm-eyebrow">FAQ</p>
          <h2>Questions, answered</h2>
        </div>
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
          <span class="pm-text-accent">
            <Icon data={rocket} size="2rem" />
          </span>
          <h2>Build something that loads instantly</h2>
          <p class="pm-lead">
            One command to start. Deploy wherever you like, as TypeScript or Rust.
          </p>
          <CopyCommand command="bun create fyrqo my-app" />
          <div class="pm-cluster pm-gap-3">
            <a class="pm-button" data-variant="solid" data-size="lg" href="/docs/quick-start">
              Read the quick start <Icon data={arrowRight} />
            </a>
            <a class="pm-button" data-variant="ghost" data-size="lg" href="/docs/islands">
              <Icon data={layers} /> How islands work
            </a>
          </div>
        </div>
      </section>
    </>
  )
}
