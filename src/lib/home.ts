/**
 * The home page's words and lists: the route (src/routes/+page.tsx) is the markup. Every number comes from a
 * measurement (sizes, Lighthouse's CI minimums) and every host from src/lib/hosts.ts, never typed here.
 */
import { cpu } from '@prismora/icons'
import { typescript } from '@prismora/icons/brands'
import type { FeatureArtKind } from '../components/FeatureArt.tsx'
import { kb } from '../components/SizeMeters.tsx'
import { lighthouse } from '../generated/lighthouse.ts'
import { sizes } from '../generated/sizes.ts'
import { APP_PLATFORMS, hostsFor, listOf } from './hosts.ts'

/** The command that starts an app, as the quick start gives it. */
export const CREATE_COMMAND = 'bun create fyrqo my-app'

/** Lighthouse's category ids (lighthouserc.json) as the report names them. */
export const CATEGORY: Record<string, string> = {
  performance: 'Performance',
  accessibility: 'Accessibility',
  'best-practices': 'Best practices',
  seo: 'SEO',
}
/** The lowest score CI accepts in any category. */
export const LIGHTHOUSE_MIN = Math.min(...lighthouse.categories.map((c) => c.min))
/** The pages CI runs Lighthouse on, as a sentence names them. */
export const LIGHTHOUSE_PAGES = listOf(
  lighthouse.pages.map((p) => (p === '/' ? 'the home page' : p)),
)
/** "98 in Performance and 100 in Accessibility, Best practices and SEO": the categories by their minimum. */
const LIGHTHOUSE_RULE = (() => {
  const byMin = new Map<number, string[]>()
  for (const c of lighthouse.categories)
    byMin.set(c.min, [...(byMin.get(c.min) ?? []), CATEGORY[c.id] ?? c.id])
  return [...byMin].map(([min, names]) => `${min} in ${listOf(names)}`).join(' and ')
})()

/** The feature cards: each links to the docs page that tells the rest. */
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
    body: 'Use a signal, a store or an event handler and the compiler makes that component an island. No directives to forget.',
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
    body: 'Prerendered page loads by default. Or turn on client navigation: no reloads, +loading skeletons and a navigation state for your own animations.',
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
    body: 'With client navigation every navigation is a history entry, and back closes open menus and dialogs first. In a Tauri app the Android back button does the same.',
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
    body: 'SSR, prerendered at build, regenerated in the background (ISR), client-only or fully static. One export per page picks it.',
  },
  {
    art: 'middleware',
    doc: 'middleware',
    title: 'Middleware and HTTP done right',
    body: 'One handle() in src/hooks.ts for auth, locals and headers. ETags and 304s, proper HEAD, and server code that never reaches the browser.',
  },
  {
    art: 'everywhere',
    doc: 'deployment',
    title: 'Runs everywhere',
    body: `One web-standard Request → Response handler. Adapters for ${hostsFor('ts')}.`,
  },
  {
    art: 'lighthouse',
    doc: 'head-seo',
    title: 'Lighthouse, gated in CI',
    body: `HTML first, tiny JS, small stylesheets inlined into the page and per-page head tags for SEO. CI fails this site below ${LIGHTHOUSE_RULE}.`,
  },
  {
    art: 'images',
    doc: 'images',
    title: 'Responsive images',
    body: '<Image> builds AVIF and WebP at several widths with srcset and sizes, keeps the space so nothing shifts, and fetches the LCP image first.',
  },
  {
    art: 'caching',
    doc: 'caching',
    title: 'Cached and compressed',
    body: 'Hashed assets are cached for good, HTML caching is one option, and the self-hosted adapters serve brotli and gzip.',
  },
  {
    art: 'budgets',
    doc: 'budgets',
    title: 'Budgets that fail CI',
    body: 'Every bundle has a brotli budget. Go over it and the build fails, so the numbers on this page stay true.',
  },
  {
    art: 'styling',
    doc: 'styling',
    title: 'Bring your own CSS',
    body: 'Write plain CSS; a small stylesheet is inlined into the page. Bring the design system you like: this site uses Prismora.',
  },
  {
    art: 'safe',
    doc: 'security',
    title: 'Safe by default',
    body: 'Escaped output, same-origin form actions, security headers, hidden error details in production and per-request state on the server.',
  },
  {
    art: 'runtime',
    doc: 'runtimes',
    title: 'TypeScript or native Rust',
    body: 'Write TypeScript, then build for a JS host or compile the same server code to a Rust binary or Wasm worker. No JS engine inside, the same HTML byte for byte.',
  },
  {
    art: 'api',
    doc: 'openapi',
    title: 'APIs with OpenAPI 3.2',
    body: 'Describe an endpoint once with s.* schemas: validated input, RFC 9457 errors, an OpenAPI document, a reference page and a typed client. Or run API-only.',
  },
  {
    art: 'realtime',
    doc: 'realtime',
    title: 'Typed realtime',
    body: 'Channels with typed events, RPC, rooms and presence over WebSocket or SSE, plus WebRTC signalling. One contract for the server and the browser.',
  },
  {
    art: 'i18n',
    doc: 'i18n',
    title: 'Translation without keys',
    body: 'Write plain text in TSX. The build extracts it into gettext catalogs and compiles the lookups, routed by path prefix, domain, query or cookie, on both runtimes.',
  },
  {
    art: 'data',
    doc: 'storage',
    title: 'Storage built in',
    body: 'ctx.kv, ctx.db and ctx.files in every loader and endpoint: an in-memory store by default, SQLite, Cloudflare KV, D1 and R2 with one option. The same code on both runtimes.',
  },
  {
    art: 'apps',
    doc: 'apps',
    title: 'Desktop, mobile and PWA',
    body: `Ship to ${listOf(APP_PLATFORMS)} with Tauri 2 (with the Rust runtime, the whole backend runs offline inside the app), or as an installable PWA from two config options, icon and pwa.`,
  },
]

/** The example code under "Write components. Get islands.", by snippet (content/snippets). */
export const TABS = [
  { id: 'page', label: 'Page' },
  { id: 'island', label: 'Island' },
  { id: 'store', label: 'Store' },
  { id: 'config', label: 'Deploy' },
]

/** The two runtimes: what builds each and where it runs. */
export const MATRIX = [
  {
    icon: typescript,
    name: 'TypeScript runtime',
    cmd: 'fyrqo build',
    hosts: `${hostsFor('ts')}.`,
    note: 'Use any npm package on the server.',
  },
  {
    icon: cpu,
    name: 'Rust runtime',
    cmd: 'fyrqo build --runtime rust',
    hosts: 'A native binary with a Dockerfile, a Cloudflare Wasm worker, a Tauri app.',
    note: 'No JS engine on the server. Call Rust crates from TS with rust: imports.',
  },
]

/** The questions under the features, answered as the released docs answer them. */
export const FAQ = [
  {
    q: 'Is Fyrqo ready for production?',
    a: 'Fyrqo is pre-1.0. The core is tested end to end in real browsers and this site runs on it, but APIs can still change in minor versions, always with migration notes. Pin your version and read the changelog.',
  },
  {
    q: 'Do I need Bun?',
    a: `Bun 1.4 or newer runs the tooling (dev server and build) because it is fast. What you deploy is a web-standard handler that runs on ${hostsFor('ts')}, or as a native Rust binary.`,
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
    // As 0.10.0 has it. The next release replaces mode with route lists (backend.routes: { include: ['/api'] }, or
    // --include /api at deploy time): rewrite this answer when the site moves to it.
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
    a: 'Client navigation already behaves like a native app: a real back button and overlays that close on back. Desktop and mobile apps ship with Tauri 2, with the whole backend running offline inside the app on the Rust runtime, and an installable PWA that opens offline takes two config options. Browser extensions are on the roadmap.',
  },
]
