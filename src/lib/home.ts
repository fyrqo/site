/**
 * The home page's words and lists: the route (src/routes/+page.tsx) is the markup. Every number comes from a
 * measurement (sizes, the scores CI asks of Lighthouse, the guide's benchmark), every host from src/lib/hosts.ts and every runtime from
 * src/lib/runtimes.ts, never typed here. scripts/home.test.ts compares the page with the released docs: a guide page
 * the page has no place for fails, and so does a card whose guide page has changed since the card was last read against
 * it (scripts/home-review.ts).
 */
import { binary, cpu, type IconData } from '@prismora/icons'
import { typescript } from '@prismora/icons/brands'
import type { Runtime } from 'fyrqo/config'
import type { FeatureArtKind } from '../components/FeatureArt.tsx'
import { kb } from '../components/SizeMeters.tsx'
import { lighthouse } from '../generated/lighthouse.ts'
import { sizes } from '../generated/sizes.ts'
import { speed } from '../generated/speed.ts'
import { BUN_VERSION } from '../generated/version.ts'
import { APP_PLATFORMS, BROWSERS, HOSTS, hostsFor, type Mark } from './hosts.ts'
import { ANY_NATIVE, ANY_RUNTIME, EXPERIMENTAL, RUNTIMES, type RuntimeInfo } from './runtimes.ts'
import { listOf } from './words.ts'

/** The command that starts an app, as the quick start gives it. */
export const CREATE_COMMAND = 'bun create fyrqo my-app'

/** Lighthouse's category ids (lighthouserc.json) as the report names them. */
export const CATEGORY: Record<string, string> = {
  performance: 'Performance',
  accessibility: 'Accessibility',
  'best-practices': 'Best practices',
  seo: 'SEO',
}
/** What CI asks of this page in every category: the lowest of them. */
export const LIGHTHOUSE_HOME = Math.min(...lighthouse.home.map((c) => c.min))
/** "98 in Performance and 100 in Accessibility, Best practices and SEO": the categories by their minimum. */
const rule = (scores: readonly { id: string; min: number }[]): string => {
  const byMin = new Map<number, string[]>()
  for (const c of scores) byMin.set(c.min, [...(byMin.get(c.min) ?? []), CATEGORY[c.id] ?? c.id])
  return [...byMin].map(([min, names]) => `${min} in ${listOf(names)}`).join(' and ')
}
/** What the rings show, and what CI asks of the docs beside them. */
export const LIGHTHOUSE_NOTE = `What CI asks of this page from Lighthouse (mobile), the best of ${lighthouse.runs} runs: a commit that scores lower fails. The docs need at least ${rule(lighthouse.others)}.`

/** "Windows, macOS, Linux, Android and iOS" and "Chrome and Firefox", for a sentence. */
const SYSTEMS = listOf(APP_PLATFORMS.map((p) => p.name))
const EXTENSION_BROWSERS = listOf(BROWSERS.map((b) => b.name))

/** The feature cards: each links to the docs page that tells the rest (`doc`, its id). */
export const FEATURES: { art: FeatureArtKind; doc: string; title: string; body: string }[] = [
  {
    art: 'zero',
    doc: 'rendering',
    title: '0 KB by default',
    body: 'Pages render to HTML on the server. A page without interactivity ships no JavaScript at all.',
  },
  {
    art: 'islands',
    doc: 'islands',
    title: 'Islands, inferred',
    body: 'Signals and handlers turn components into islands. Static children keep their original HTML when the island loads.',
  },
  {
    art: 'signals',
    doc: 'signals',
    title: 'Compiled signals',
    body: `TSX compiles to cloned templates with direct bindings. No virtual DOM, no re-renders, ${kb(sizes.runtime.kb)} of runtime.`,
  },
  {
    art: 'stores',
    doc: 'state-management',
    title: 'Global state, persisted',
    body: 'Stores shared by every island, saved to localStorage or IndexedDB, synced live across tabs.',
  },
  {
    art: 'navigation',
    doc: 'navigation',
    title: 'Navigation, your way',
    body: 'Keep full page loads, prerendered on hover, or turn on client navigation: islands and drafts stay, and a loading page shows only when the next page is slow.',
  },
  {
    art: 'errors',
    doc: 'error-handling',
    title: 'Errors, contained',
    body: '+error and +404 pages render inside your layouts with the right status. A crashing island keeps its HTML; the page keeps working.',
  },
  {
    art: 'forms',
    doc: 'data-loading',
    title: 'Forms that just work',
    body: 'Forms post to server actions, even before JavaScript loads. With client navigation they submit in the background, with a submitting state.',
  },
  {
    art: 'back',
    doc: 'navigation',
    title: 'A real back button',
    body: 'With client navigation every navigation is a history entry, and back closes open menus and dialogs first. With installTauri(), the Android back button does the same.',
  },
  {
    art: 'streaming',
    doc: 'streaming',
    title: 'Streaming, not waiting',
    body: 'The page is sent at once; slow data streams into place when it arrives. defer, <Await>, <Suspense>, async components and +loading.',
  },
  {
    art: 'rendering',
    doc: 'rendering',
    title: 'Every rendering mode',
    body: 'SSR, prerendered at build, regenerated in the background or on demand by path and tag (ISR), client-only or fully static. One export per page picks it.',
  },
  {
    art: 'middleware',
    doc: 'middleware',
    title: 'Middleware and HTTP done right',
    body: 'One handle() for every request, before and after hooks around routes and methods, and work that goes on after the response. Proper HEAD, and ETags with one plugin.',
  },
  {
    art: 'everywhere',
    doc: 'deployment',
    title: 'Runs everywhere',
    body: `Deploy to ${hostsFor('ts')}. Enable HTTP/3 on Bun or Rust, or switch traffic between two releases with the built-in blue-green TCP proxy.`,
  },
  {
    art: 'lighthouse',
    doc: 'head-seo',
    title: 'Lighthouse, gated in CI',
    body: `Send HTML first, inline small stylesheets and generate social images at build time. One line with the site’s address gives every page its canonical link and the build a sitemap. CI fails this page below ${rule(lighthouse.home)}.`,
  },
  {
    art: 'images',
    doc: 'images',
    title: 'Responsive images',
    body: '<Image> reserves space, builds responsive AVIF and WebP variants and prioritizes the first large image. Or use a CDN loader.',
  },
  {
    art: 'caching',
    doc: 'caching',
    title: 'Cached and compressed',
    body: 'Hashed assets are cached for good. HTML caching is one option, and one plugin adds Brotli and gzip on a server of your own.',
  },
  {
    art: 'budgets',
    doc: 'budgets',
    title: 'Budgets that fail CI',
    body: 'Limit compressed JavaScript and CSS by route. Set separate budgets for initial, deferred, interaction and dynamically imported scripts.',
  },
  {
    art: 'styling',
    doc: 'styling',
    title: 'Bring your own CSS',
    body: 'Split CSS by route or layout, inline small stylesheets and match local fallback font metrics. This site uses Prismora.',
  },
  {
    art: 'safe',
    doc: 'security',
    title: 'Safe by default',
    body: 'Escaped output, same-origin form actions and hidden error details. New apps start with the strict preset: a Content Security Policy that Fyrqo writes, Trusted Types and HSTS. fyrqo dev shows what it would refuse, before the build.',
  },
  {
    art: 'runtime',
    doc: 'runtimes',
    title: ANY_RUNTIME,
    body: `Write TypeScript, then build for a JavaScript host or compile pages, forms and endpoints to a native program. What can’t compile runs as JavaScript beside it. The same HTML byte for byte. ${EXPERIMENTAL}.`,
  },
  {
    art: 'api',
    doc: 'openapi',
    title: 'APIs with OpenAPI 3.2',
    body: 'Describe an endpoint once, with Fyrqo’s schemas or Zod, Valibot and ArkType. Get validation, versions, a reference page and a typed client, over HTTP, gRPC and Connect.',
  },
  {
    art: 'realtime',
    doc: 'realtime',
    title: 'Typed realtime',
    body: 'Use typed WebSocket and SSE channels with AsyncAPI. Enable native WebTransport and WebRTC on Rust or bring your own host.',
  },
  {
    art: 'i18n',
    doc: 'i18n',
    title: 'Translation without keys',
    body: 'Translate TSX, Markdown and URLs with gettext. Pages made from live data are translated while they are served, by a translation server of your own.',
  },
  {
    art: 'data',
    doc: 'storage',
    title: 'Storage built in',
    body: 'ctx.kv works at once, in memory. Turn on ctx.db and ctx.files with an option each: SQLite, a folder, or Cloudflare KV, D1 and R2, with the same code on every runtime.',
  },
  {
    art: 'apps',
    doc: 'apps',
    title: 'Desktop, mobile and PWA',
    body: `Ship to ${SYSTEMS} with Tauri 2 (the Rust runtime puts the backend inside the app, offline; on Android, sending data needs a channel), or as an installable PWA from two config options, icon and pwa.`,
  },
  {
    art: 'extension',
    doc: 'extension',
    title: 'Browser extensions',
    body: `Build an extension for ${EXTENSION_BROWSERS} from the pages, islands and stores of your app, with a background script and content scripts.`,
  },
  {
    art: 'services',
    doc: 'services',
    title: 'One project, several apps',
    body: 'Named services share code and defaults, each with its own routes, plugins and port, and call each other with types. Two static apps can share one address. Build one app in several forms: a site, a desktop app, an extension.',
  },
  {
    art: 'jobs',
    doc: 'jobs',
    title: 'Jobs and schedules',
    body: 'Background jobs with typed payloads, retries and dead letters, and cron schedules that run once across instances.',
  },
  {
    art: 'sessions',
    doc: 'sessions',
    title: 'Sessions and guards',
    body: 'Sessions in an encrypted cookie, guards that protect routes, rate limits, idempotency keys and audit events. Recipes for OpenID Connect, passkeys and SAML.',
  },
  {
    art: 'observe',
    doc: 'deployment',
    title: 'See what it does',
    body: 'Access logs, health checks, Prometheus metrics and OpenTelemetry traces with no SDK. A long calculation holds up no other route, and a full server answers 503 before it freezes.',
  },
  {
    art: 'testing',
    doc: 'testing',
    title: 'Tests without a server',
    body: 'fyrqo/test renders components, wakes islands, calls loaders and endpoints, runs jobs and opens the whole app in one process, under bun test.',
  },
]

/**
 * "Also in the box", under the cards: guide pages by id for what has no card. The names are the docs' own titles, so
 * nothing but the id is written here.
 */
export const ALSO: readonly string[] = [
  'routing',
  'components',
  'control-flow',
  'elements',
  'persistence',
  'loading-states',
  'server-and-browser-code',
  'plugins',
  'grpc',
  'api-mode',
  'existing-api',
  'accessibility',
  'containers',
  'blue-green',
  'air-gapped',
  'privacy',
  'ai',
  'vite',
]

/**
 * The guide pages the home page leaves out, by id, each with the reason: they describe no feature. Any other page
 * needs a card, a host, a runtime or a name in ALSO (scripts/home.test.ts).
 */
export const NO_FEATURE: Readonly<Record<string, string>> = {
  introduction: 'getting started: says what the home page says',
  'quick-start': 'getting started: the page’s buttons lead there',
  'project-structure': 'getting started: where the files of an app go',
  'from-react': 'getting started: a cheat sheet for newcomers',
  'rust-rules': 'reference: the rules of the Rust target, linked from its guide',
  cli: 'reference: the commands',
  config: 'reference: the options',
  api: 'reference: the exports',
  roadmap: 'project: what is planned',
  contributing: 'project: how to work on Fyrqo itself',
  brand: 'project: the logo, with a page of its own in the header',
  performance: 'measurements: a section of their own, under the runtimes',
  support: 'project: which versions get fixes',
  upgrading: 'project: how to move to a newer version',
}

/** The example code under "Write components. Get islands.", by snippet (content/snippets). */
export const TABS = [
  { id: 'page', label: 'Page' },
  { id: 'island', label: 'Island' },
  { id: 'store', label: 'Store' },
  { id: 'config', label: 'Deploy' },
]

/** A runtime as its card shows it: where it runs, and what to know before picking it. */
interface RuntimeCard extends RuntimeInfo {
  icon: IconData
  hosts: string
  note: string
}
const CARDS: Record<Runtime, RuntimeCard> = {
  ts: {
    ...RUNTIMES.ts,
    icon: typescript,
    hosts: `${hostsFor('ts')}.`,
    note: 'Use any npm package on the server.',
  },
  rust: {
    ...RUNTIMES.rust,
    icon: cpu,
    hosts: 'A native program with a Dockerfile, a Cloudflare Wasm worker, a Tauri app.',
    note: 'Call Rust crates from TypeScript with rust: imports. In the binary, a call to an npm package stays JavaScript, which Bun runs beside it.',
  },
  duoryn: {
    ...RUNTIMES.duoryn,
    icon: binary,
    // A non-breaking hyphen: a narrow card would end a line after "x86-".
    hosts: 'A native program on Linux with an x86\u201164 processor.',
    note: 'It answers pages, forms, endpoints and files itself, with hooks, sessions, rate limits, translations, logs and metrics. What can’t compile runs in Bun beside it. The build needs the Duoryn compiler.',
  },
}
/** The runtimes' cards, one for each value of `backend.runtime`. */
export const MATRIX: readonly RuntimeCard[] = Object.values(CARDS)

/** The strip under the hero: every host with what it brings the app to, then the runtimes no host is named after. */
export const RUNS_ON: readonly Mark[] = [
  ...HOSTS.flatMap((h) => [{ name: h.name, icon: h.icon }, ...(h.on ?? [])]),
  ...MATRIX.filter((r) => !HOSTS.some((h) => h.name === r.name)),
]

/** The runtimes of the benchmark, in the order of its first route: the fastest one first. */
export const SPEED_HOSTS = speed[0].hosts.map(({ name }) => name)

/** The benchmark's routes with their requests per second, in the order of SPEED_HOSTS (performance.md). */
export const SPEED = speed.map(({ route, hosts }) => {
  const most = Math.max(...hosts.map((h) => h.rps))
  return {
    route,
    hosts: SPEED_HOSTS.map((name) => {
      const rps = hosts.find((h) => h.name === name)?.rps ?? 0
      return { name, rps: rps.toLocaleString('en-US'), isMost: rps === most }
    }),
  }
})

/** The questions under the features, answered as the released docs answer them. */
export const FAQ = [
  {
    q: 'Is Fyrqo ready for production?',
    a: 'Fyrqo is pre-1.0. The core is tested end to end in real browsers and this site runs on it, but APIs can still change in minor versions, always with migration notes. Pin your version and read the changelog.',
  },
  {
    q: 'Do I need Bun?',
    a: `Bun ${BUN_VERSION} or newer runs the tooling (dev server and build). What you deploy runs on ${hostsFor('ts', 'Static')}, as plain files on a static host, or as a native server in ${ANY_NATIVE}. Code that such a server keeps as JavaScript runs in Bun beside it.`,
  },
  {
    q: `Do I have to write ${ANY_NATIVE}?`,
    a: 'No. You write TypeScript for every runtime. fyrqo dev runs it on Bun, or with --runtime duoryn or --runtime rust on the server that you deploy. Both builds compile your pages, loaders and endpoints to a native program and keep what can’t compile as JavaScript in Bun beside it. The build names each such place and why. A Rust server can also run inside a desktop or mobile app. Functions of your own in either language are optional, through rust: and duo: imports.',
  },
  {
    q: 'Can I use npm packages?',
    a: 'In islands and browser code, any package. On the server, with the TypeScript runtime, too. A Rust or Duoryn server keeps code that calls a package as JavaScript, in Bun beside it. That is not possible in a Tauri app, on Windows or in a Cloudflare worker built with Rust: there all server code has to compile, or you pair a package with a Rust crate per function.',
  },
  {
    q: 'Can Fyrqo serve only an API?',
    a: 'Yes. Set backend.routes.include to ["/api"] for a project with endpoints under /api. A build with no pages leaves out the page renderer and island scripts. Use services to give each named app its own routes, public files, plugins and CORS rules.',
  },
  {
    q: 'How do islands share state?',
    a: 'With stores. defineStore() gives every island on the page the same instance, one instance per request on the server, and optional persistence to localStorage or IndexedDB with cross-tab sync.',
  },
  {
    q: 'Can I use React components?',
    a: 'No. Fyrqo compiles TSX to its own tiny runtime, so React libraries won’t run. Use standard web components directly in TSX. The elements option loads registrations on pages that use them. This site uses Prismora.',
  },
  {
    q: 'Does it work without JavaScript?',
    a: 'Yes. Pages are complete HTML and forms post to server actions, so content and core flows work before (or without) any script.',
  },
  {
    q: 'Can I build mobile and desktop apps, or a browser extension?',
    a: `Yes. Tauri 2 packages desktop and mobile apps. The Rust runtime can run the backend offline inside the app; on Android, forms and calls that send data need a channel or a server of your own. The extension adapter makes an extension for ${EXTENSION_BROWSERS} from the pages and islands of the same app. For an installable web app with offline support, configure the icon and pwa options.`,
  },
]
