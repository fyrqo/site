import {
  arrowRight,
  arrowUpRight,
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
import { FeatureArt, type FeatureArtKind } from '../components/FeatureArt.tsx'
import { HeroArt } from '../components/HeroArt.tsx'
import { Icon } from '../components/Icon.tsx'
import { IslandsDiagram } from '../components/IslandsDiagram.tsx'
import { CopyCommand } from '../components/islands/CopyCommand.tsx'
import { HeroField } from '../components/islands/HeroField.tsx'
import { SparkButton, SparkMeter } from '../components/islands/Spark.tsx'
import { sizes } from '../generated/sizes.ts'
import { snippets } from '../generated/snippets.ts'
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
    { property: 'og:image', content: 'https://fyrqo.com/brand/fyrqo-1024.png' },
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

/** Brotli KB, measured at build time by the same script that gates CI. */
const kb = (n: number, digits = 2): string => `${n.toFixed(digits)} KB`
const RUNTIME = kb(sizes.runtime.kb, 1)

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
    title: 'Lighthouse 100, by design',
    body: 'HTML first, tiny JS, inlined critical CSS and per-page head tags for SEO. This site scores 100 in all four Lighthouse categories.',
  },
  {
    art: 'budgets',
    tone: 'secondary',
    title: 'Budgets that fail CI',
    body: 'Every bundle has a brotli budget. Go over it and the build fails, so the numbers on this page stay true.',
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
    art: 'data',
    tone: 'success',
    title: 'Storage built in',
    body: 'ctx.kv and ctx.db in every loader and endpoint: SQLite locally, Cloudflare KV and D1 in production. The same code on both runtimes.',
  },
  {
    art: 'apps',
    tone: 'accent',
    title: 'Desktop and mobile apps',
    body: 'Ship to Windows, macOS, Linux, Android and iOS with Tauri 2. The Rust backend runs inside the app, so it works offline.',
  },
]

const SIZES = [
  { name: 'A static page', kb: 0, budget: sizes.loader.budget, note: 'no script tag at all' },
  {
    name: 'Island loader',
    kb: sizes.loader.kb,
    budget: sizes.loader.budget,
    note: 'inlined on pages with islands',
  },
  {
    name: 'Runtime: signals + DOM',
    kb: sizes.runtime.kb,
    budget: sizes.runtime.budget,
    note: 'loaded once with the first island, then cached',
  },
  {
    name: 'Global store + persistence',
    kb: sizes.store.kb,
    budget: sizes.store.budget,
    note: 'only when an island uses one',
  },
  {
    name: 'Client navigation (opt-in)',
    kb: sizes.router.kb,
    budget: sizes.router.budget,
    note: 'router, page diffing, navigation state and +loading',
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

const DEPLOY = [
  { name: 'Bun', icon: bun, cmd: 'bun dist/index.js', pkg: 'adapter-bun' },
  { name: 'Node.js', icon: nodejs, cmd: 'node dist/node/index.js', pkg: 'adapter-node' },
  { name: 'Deno', icon: terminal, cmd: 'deno run -A dist/deno/server.js', pkg: 'adapter-deno' },
  {
    name: 'Cloudflare',
    icon: cloudflare,
    cmd: 'wrangler pages deploy dist/cloudflare',
    pkg: 'adapter-cloudflare',
  },
  { name: 'Vercel', icon: vercel, cmd: 'vercel deploy --prebuilt', pkg: 'adapter-vercel' },
  { name: 'Netlify', icon: netlify, cmd: 'netlify deploy', pkg: 'adapter-netlify' },
  { name: 'AWS Lambda', icon: cloud, cmd: 'zip -r fn.zip dist/lambda', pkg: 'adapter-aws-lambda' },
  { name: 'Static', icon: globe, cmd: 'any CDN: dist/static', pkg: 'adapter-static' },
  { name: 'Rust binary', icon: cpu, cmd: './dist/server/app', pkg: 'adapter-rust' },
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
    a: 'Client navigation already behaves like a native app: a real back button and overlays that close on back. Desktop and mobile apps ship with Tauri 2, with the whole backend running offline inside the app. PWA and browser extension targets are on the roadmap.',
  },
]

export default function Home() {
  return (
    <>
      <section class="home-hero">
        <HeroField client:idle />
        <div class="home-hero-copy">
          <a class="announce" href="/docs/routing#typed-routes">
            <span class="pm-badge" data-variant="solid">
              0.5
            </span>
            Typed routes, params and loader data <Icon data={arrowRight} />
          </a>
          <h1>
            Ship HTML,
            <br />
            <span class="gradient-text">not JavaScript.</span>
          </h1>
          <p class="pm-lead">
            Fyrqo is a TypeScript framework where pages are server-rendered HTML and only the
            interactive parts load code. The compiler finds them for you, and can build the server
            side as native Rust.
          </p>
          <div class="hero-actions">
            <a class="pm-button" data-variant="solid" data-size="lg" href="/docs/quick-start">
              Get started <Icon data={arrowRight} />
            </a>
            <a class="pm-button" data-variant="outline" data-size="lg" href={GITHUB}>
              <Icon data={github} /> Star on GitHub
            </a>
          </div>
          <CopyCommand command="bun create fyrqo my-app" />
          <ul class="hero-facts" aria-label="At a glance">
            <li>
              <strong>0 KB</strong> static pages
            </li>
            <li>
              <strong>{RUNTIME}</strong> runtime
            </li>
            <li>
              <strong>100</strong> Lighthouse
            </li>
          </ul>
        </div>
        <div class="home-hero-art">
          <HeroArt />
        </div>
      </section>

      <section class="runs-on" aria-label="Runs on">
        <p class="runs-on-title">One build, every runtime and host</p>
        <div class="marquee">
          <ul class="marquee-track">
            <For each={[...RUNTIMES, ...RUNTIMES.map((r) => ({ ...r, copy: true }))]}>
              {(r) => (
                <li aria-hidden={'copy' in r ? 'true' : undefined}>
                  <Icon data={r.icon} />
                  <span>{r.name}</span>
                </li>
              )}
            </For>
          </ul>
        </div>
      </section>

      <section class="pm-site-section" id="islands">
        <div class="pm-site-intro">
          <p class="eyebrow">How it works</p>
          <h2>The page arrives complete. Code goes only where it's needed.</h2>
          <p class="pm-lead">
            The server sends finished HTML, readable and indexable immediately. Each island loads on
            its own, when it scrolls into view or the browser is idle. A click that lands early is
            replayed once it's ready.
          </p>
        </div>
        <div class="diagram-frame" data-reveal>
          <IslandsDiagram />
        </div>
        <ol class="steps">
          <li data-reveal>
            <span class="step-n">1</span>
            <strong>Render</strong>
            <span>Every route renders to HTML on the server, at build time or per request.</span>
          </li>
          <li data-reveal>
            <span class="step-n">2</span>
            <strong>Infer</strong>
            <span>
              The compiler marks components that use signals, stores or events as islands.
            </span>
          </li>
          <li data-reveal>
            <span class="step-n">3</span>
            <strong>Wake</strong>
            <span>
              A {kb(sizes.loader.kb, 1)} loader brings islands to life on visibility, idle time or
              first interaction.
            </span>
          </li>
        </ol>
      </section>

      <section class="pm-site-section">
        <div class="pm-site-intro">
          <p class="eyebrow">Features</p>
          <h2>Everything you need, nothing you ship by accident</h2>
        </div>
        <div class="feature-grid">
          <For each={FEATURES}>
            {(f) => (
              <article class="pm-feature feature-card" data-tone={f.tone} data-reveal>
                <FeatureArt kind={f.art} />
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </article>
            )}
          </For>
        </div>
      </section>

      <section class="pm-site-section" id="runtimes">
        <div class="pm-site-intro">
          <p class="eyebrow">Two runtimes</p>
          <h2>Write TypeScript. Ship it as TypeScript or Rust.</h2>
          <p class="pm-lead">
            The same app builds for either runtime, as a full app or API only. Both serve the same
            HTML byte for byte, checked in CI.
          </p>
        </div>
        <div class="runtime-grid">
          <For each={MATRIX}>
            {(r) => (
              <a class="runtime-card" href="/docs/runtimes" data-reveal>
                <span class="deploy-icon">
                  <Icon data={r.icon} />
                </span>
                <strong>{r.name}</strong>
                <code>{r.cmd}</code>
                <span>{r.hosts}</span>
                <span class="runtime-note">{r.note}</span>
              </a>
            )}
          </For>
        </div>
      </section>

      <section class="pm-site-section numbers">
        <div class="pm-site-intro">
          <p class="eyebrow">Measured, not promised</p>
          <h2>Small enough to stop thinking about</h2>
          <p class="pm-lead">
            Brotli sizes, measured when this site was built by the same script that gates CI. Each
            bar is drawn against its budget; going over fails the build.
          </p>
        </div>
        <div class="numbers-grid">
          <div class="size-bars" data-reveal>
            <For each={SIZES}>
              {(s) => (
                <div class="size-row" style={`--w:${Math.max(s.kb / s.budget, 0.012)}`}>
                  <div class="size-head">
                    <span>{s.name}</span>
                    <span class="size-value">
                      <strong>{s.kb === 0 ? '0 KB' : kb(s.kb)}</strong>
                      {s.kb === 0 ? null : <span> / {kb(s.budget)}</span>}
                    </span>
                  </div>
                  <div class="size-track">
                    <span class="size-fill" />
                  </div>
                  <span class="size-note">{s.note}</span>
                </div>
              )}
            </For>
          </div>
          <div class="rings" data-reveal>
            <For each={['Performance', 'Accessibility', 'Best practices', 'SEO']}>
              {(label) => (
                <div class="ring">
                  <div class="ring-dial">
                    <span>100</span>
                  </div>
                  <span class="ring-label">{label}</span>
                </div>
              )}
            </For>
            <p class="rings-note">
              Lighthouse (mobile) on this site’s home, docs and showcase pages. The examples are
              gated in CI.
            </p>
          </div>
        </div>
      </section>

      <section class="pm-site-section">
        <div class="pm-site-intro">
          <p class="eyebrow">Developer experience</p>
          <h2>Write components. Get islands.</h2>
          <p class="pm-lead">
            File routes, loaders, global stores and a one-line deploy target. All TypeScript.
          </p>
        </div>
        <div class="code-tabs" data-reveal>
          <For each={TABS}>
            {(t, i) => (
              <input
                class="code-tab-input"
                type="radio"
                name="code-tab"
                id={`tab-${t.id}`}
                checked={i === 0}
                aria-label={t.label}
              />
            )}
          </For>
          <div class="code-tab-list">
            <For each={TABS}>{(t) => <label for={`tab-${t.id}`}>{t.label}</label>}</For>
          </div>
          <For each={TABS}>
            {(t) => (
              <div class="code-tab-panel" data-panel={t.id} innerHTML={snippets[t.id] ?? ''} />
            )}
          </For>
        </div>
      </section>

      <section class="pm-site-section" id="demo">
        <div class="pm-site-intro">
          <p class="eyebrow">Live demo</p>
          <h2>Two islands. One store. Every tab.</h2>
          <p class="pm-lead">
            The button and the meter are separate islands that load independently. They share one
            global store saved to localStorage. Open this page in a second tab and press Ignite.
          </p>
        </div>
        <div class="demo-card" data-reveal>
          <div class="demo-pane">
            <span class="demo-tag">island · SparkButton</span>
            <SparkButton />
            <a class="demo-tab-link" href="/#demo" target="_blank" rel="noopener">
              Open a second tab <Icon data={arrowUpRight} />
            </a>
          </div>
          <div class="demo-pane">
            <span class="demo-tag">island · SparkMeter</span>
            <SparkMeter />
          </div>
        </div>
        <p class="demo-more">
          More in the <a href="/showcase">showcase</a>: an IndexedDB cart, URL-synced filters and
          cached async data.
        </p>
      </section>

      <section class="pm-site-section">
        <div class="pm-site-intro">
          <p class="eyebrow">Deploy anywhere</p>
          <h2>One app, every host</h2>
          <p class="pm-lead">
            Switch hosts by changing one line in fyrqo.config.ts. Desktop and mobile apps build with
            Tauri.
          </p>
        </div>
        <div class="deploy-grid">
          <For each={DEPLOY}>
            {(d) => (
              <a class="deploy-card" href="/docs/deployment" data-reveal>
                <span class="deploy-icon">
                  <Icon data={d.icon} />
                </span>
                <strong>{d.name}</strong>
                <code>@fyrqo/{d.pkg}</code>
                <span class="deploy-cmd">{d.cmd}</span>
              </a>
            )}
          </For>
        </div>
      </section>

      <section class="pm-site-section">
        <div class="pm-site-intro">
          <p class="eyebrow">FAQ</p>
          <h2>Questions, answered</h2>
        </div>
        <div class="pm-accordion pm-measure faq">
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
        <div class="pm-cta cta">
          <Icon data={rocket} size="2rem" />
          <h2>Build something that loads instantly</h2>
          <p class="pm-lead">
            One command to start. Deploy wherever you like, as TypeScript or Rust.
          </p>
          <CopyCommand command="bun create fyrqo my-app" />
          <div class="hero-actions">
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
