/**
 * The showcase's catalogue: every feature of the framework, grouped by what a developer is trying to do.
 *
 * Each entry says what it shows and where its code comes from; nothing here is a claim about a release. Whether the
 * feature is in the released docs (or only in the next release), the code shown and the server's answers are all
 * worked out at build time by `scripts/build-content.ts` (into `src/generated/showcase.ts`): from the docs synced
 * from the core repo, the demo app in `content/showcase-app` (built and asked real requests), and the site's own
 * island and store files that run on the page.
 */

/** Where a feature's code comes from. */
export type CodeSource =
  /** A file of the demo app the build runs (`content/showcase-app/<path>`). */
  | { app: string }
  /** A file of this site that runs on the page (`src/...`): the live demo's own source. */
  | { site: string }
  /** The first code block of the feature's docs page, under its `anchor` when it has one. */
  | { doc: true }

export interface Feature {
  id: string
  group: GroupId
  title: string
  /** One line: what it does for you. */
  claim: string
  /** Its docs page (the file name in the core repo's `docs/guide`). */
  doc: string
  /** A heading on that page (its id): the feature is released when the latest docs have it. */
  anchor?: string
  /** Words the latest docs page must contain for the feature to count as released. */
  mention?: string
  /** A live demo on the page (an island). */
  demo?: DemoId
  /** Server answers recorded at build time (ids of `RECORDINGS` in scripts/showcase.ts). */
  recordings?: string[]
  code?: CodeSource
}

export type DemoId = 'signals' | 'cart' | 'todos' | 'resource' | 'navigation' | 'sizes'

export type GroupId = 'pages' | 'state' | 'data' | 'server' | 'fast' | 'ship'

export const GROUPS: { id: GroupId; title: string; lead: string }[] = [
  {
    id: 'pages',
    title: 'Build pages',
    lead: 'Routes from folders, components that render to HTML, and JavaScript only where something moves.',
  },
  {
    id: 'state',
    title: 'Keep state',
    lead: 'Signals for a component, stores for the app, saved and synced without a library.',
  },
  {
    id: 'data',
    title: 'Load and send data',
    lead: 'Loaders, forms, typed endpoints and streams, answered by the same handler on every runtime.',
  },
  {
    id: 'server',
    title: 'Run the server',
    lead: 'One function around every request, safe headers by default, and caching that is part of the response.',
  },
  {
    id: 'fast',
    title: 'Make it fast',
    lead: 'Pages that update in place and a size budget the build enforces.',
  },
  {
    id: 'ship',
    title: 'Ship it',
    lead: 'One build for any host, a Rust server that answers the same, and apps for desktop and phone.',
  },
]

export const FEATURES: Feature[] = [
  // Build pages
  {
    id: 'routing',
    group: 'pages',
    title: 'File routes',
    claim:
      'A folder is a URL: [slug] is a parameter, a loader feeds the page, the head comes from its data.',
    doc: 'routing',
    recordings: ['page'],
    code: { app: 'src/routes/posts/[slug]/+page.tsx' },
  },
  {
    id: 'components',
    group: 'pages',
    title: 'Components & JSX',
    claim:
      'Plain functions that return TSX, compiled to DOM templates for the browser and to strings for the server.',
    doc: 'components',
    code: { doc: true },
  },
  {
    id: 'signals',
    group: 'pages',
    title: 'Signals & control flow',
    claim:
      'signal, computed, <For> and <Show> compile to direct DOM updates: type to filter the list.',
    doc: 'signals',
    demo: 'signals',
    code: { site: 'src/components/islands/Signals.tsx' },
  },
  {
    id: 'islands',
    group: 'pages',
    title: 'Islands',
    claim:
      'The compiler finds what is interactive; only that ships JavaScript, loaded when needed, with early clicks replayed.',
    doc: 'islands',
    code: { doc: true },
  },
  {
    id: 'head',
    group: 'pages',
    title: 'Head & SEO',
    claim: 'Title, description, social cards and canonical links from a page export or its data.',
    doc: 'head-seo',
    code: { doc: true },
  },
  {
    id: 'i18n',
    group: 'pages',
    title: 'Translation',
    claim:
      'Translate plain TSX with no keys: text is extracted into catalogs, routed by prefix, domain, query or cookie.',
    doc: 'i18n',
    code: { doc: true },
  },
  {
    id: 'images',
    group: 'pages',
    title: 'Images',
    claim:
      'AVIF and WebP at several widths, srcset and sizes, no layout shift, fetch priority for the LCP image.',
    doc: 'images',
    code: { doc: true },
  },
  {
    id: 'styling',
    group: 'pages',
    title: 'Styling',
    claim: 'Plain CSS, inlined when small, with any design system: this site uses Prismora.',
    doc: 'styling',
    code: { doc: true },
  },
  // Keep state
  {
    id: 'stores',
    group: 'state',
    title: 'Global stores',
    claim:
      'defineStore with storage: "indexeddb": reload and it is still there, add in one tab and the other updates. The cart in the bar above is another island on the same store.',
    doc: 'state-management',
    demo: 'cart',
    code: { site: 'src/stores/cart.ts' },
  },
  {
    id: 'persistence',
    group: 'state',
    title: 'Persistence & URL state',
    claim: 'Saved to localStorage, with the filter in the URL: try it, then copy the address.',
    doc: 'persistence',
    demo: 'todos',
    code: { site: 'src/stores/todos.ts' },
  },
  {
    id: 'resource',
    group: 'state',
    title: 'Async data',
    claim: 'resource() with a session cache: revisit and it renders at once, then revalidates.',
    doc: 'persistence',
    anchor: 'async-data-resource',
    demo: 'resource',
    code: { site: 'src/components/islands/Resource.tsx' },
  },
  // Load and send data
  {
    id: 'actions',
    group: 'data',
    title: 'Forms & actions',
    claim:
      'A form posts to its page; the action answers with the page and its errors, or a 303 redirect.',
    doc: 'data-loading',
    recordings: ['action'],
    code: { app: 'src/routes/subscribe/+page.tsx' },
  },
  {
    id: 'endpoints',
    group: 'data',
    title: 'Typed endpoints & OpenAPI',
    claim:
      'route() validates params against a schema, answers problems as RFC 9457 JSON and writes the OpenAPI document.',
    doc: 'openapi',
    recordings: ['api', 'openapi'],
    code: { app: 'src/routes/api/notes/[id]/+server.ts' },
  },
  {
    id: 'streaming',
    group: 'data',
    title: 'Streaming & Suspense',
    claim: 'The page is sent at once; a deferred value streams into its place when it is ready.',
    doc: 'streaming',
    recordings: ['stream'],
    code: { app: 'src/routes/stream/+page.tsx' },
  },
  {
    id: 'errors',
    group: 'data',
    title: 'Error pages',
    claim: 'notFound() in a loader renders the nearest +error page with the right status.',
    doc: 'error-handling',
    recordings: ['not-found'],
    code: { app: 'src/routes/+error.tsx' },
  },
  {
    id: 'storage',
    group: 'data',
    title: 'Storage',
    claim:
      'ctx.kv and ctx.db behind one interface: memory in development, your driver in production.',
    doc: 'storage',
    recordings: ['kv'],
    code: { app: 'src/routes/api/views/+server.ts' },
  },
  {
    id: 'loading',
    group: 'data',
    title: 'Loading states',
    claim:
      'A +loading.tsx skeleton while the next page loads, and the navigation state to style with CSS.',
    doc: 'loading-states',
    code: { doc: true },
  },
  {
    id: 'realtime',
    group: 'data',
    title: 'Realtime',
    claim:
      'Typed channels with events, RPC, rooms and presence over WebSocket or SSE, the same on both runtimes.',
    doc: 'realtime',
    code: { doc: true },
  },
  {
    id: 'sessions',
    group: 'data',
    title: 'Cookies & sessions',
    claim:
      'Cookies with secure defaults, sessions in an encrypted cookie, guards, rate limits and idempotency keys.',
    doc: 'sessions',
    code: { doc: true },
  },
  // Run the server
  {
    id: 'middleware',
    group: 'server',
    title: 'Middleware',
    claim: 'One handle function in src/hooks.ts runs around every page, endpoint and form post.',
    doc: 'middleware',
    recordings: ['middleware'],
    code: { app: 'src/hooks.ts' },
  },
  {
    id: 'hooks',
    group: 'server',
    title: 'Before and after hooks',
    claim: 'Work before routing and after the response is sent, in TS and in the Rust build.',
    doc: 'middleware',
    anchor: 'before-and-after-hooks',
    code: { doc: true },
  },
  {
    id: 'security',
    group: 'server',
    title: 'Security headers',
    claim:
      'A CSP with hashes of the inline scripts, frame and sniffing protection: one line of config.',
    doc: 'security',
    recordings: ['security'],
    code: { app: 'fyrqo.config.ts' },
  },
  {
    id: 'etag',
    group: 'server',
    title: 'ETag & 304',
    claim: 'Every page gets a weak ETag; a revalidation that finds nothing new is an empty 304.',
    doc: 'caching',
    anchor: 'etag-and-304',
    recordings: ['etag'],
    code: { doc: true },
  },
  {
    id: 'rendering',
    group: 'server',
    title: 'Rendering modes',
    claim:
      'SSR, streaming, prerender, incremental regeneration, client-only pages and static sites, mixed per page.',
    doc: 'rendering',
    code: { doc: true },
  },
  {
    id: 'render-options',
    group: 'server',
    title: 'Render options',
    claim:
      'prerender, revalidate and cache on a page or an endpoint: cached copies refreshed in the background.',
    doc: 'rendering',
    anchor: 'cached-and-refreshed-revalidate',
    code: { doc: true },
  },
  {
    id: 'route-lists',
    group: 'server',
    title: 'Route lists',
    claim:
      'backend.routes include and exclude decide which routes a build serves; fyrqo routes lists them.',
    doc: 'api-mode',
    mention: 'backend.routes',
    code: { doc: true },
  },
  {
    id: 'observability',
    group: 'server',
    title: 'Server-Timing & observability',
    claim:
      'Each phase of a request in a Server-Timing header, slow requests logged, the route on metrics and spans.',
    doc: 'deployment',
    anchor: 'server-timing-and-slow-requests',
    code: { doc: true },
  },
  {
    id: 'https',
    group: 'server',
    title: 'HTTPS, HTTP/2 & HTTP/3',
    claim: 'The built server speaks TLS and HTTP/2; the Rust server adds HTTP/3 over QUIC.',
    doc: 'deployment',
    anchor: 'https-http2-and-http3',
    code: { doc: true },
  },
  // Make it fast
  {
    id: 'navigation',
    group: 'fast',
    title: 'Client navigation',
    claim:
      'Links update the page in place and touch only what changed; try the slow network, then go back.',
    doc: 'navigation',
    anchor: 'client-mode',
    demo: 'navigation',
    code: { doc: true },
  },
  {
    id: 'budgets',
    group: 'fast',
    title: 'Size budgets',
    claim: 'The build measures every chunk and fails when one grows past its budget.',
    doc: 'budgets',
    demo: 'sizes',
    code: { doc: true },
  },
  {
    id: 'caching',
    group: 'fast',
    title: 'Caching & compression',
    claim:
      'Hashed assets cached for a year, HTML revalidated, brotli and gzip on self-hosted servers.',
    doc: 'caching',
    code: { doc: true },
  },
  // Ship it
  {
    id: 'deployment',
    group: 'ship',
    title: 'Any host',
    claim:
      'Adapters for Bun, Node, Deno, static hosts, Cloudflare, Vercel, Netlify and AWS Lambda.',
    doc: 'deployment',
    code: { doc: true },
  },
  {
    id: 'rust',
    group: 'ship',
    title: 'Rust server',
    claim: 'Server code compiled to native Rust that answers with the same HTML, byte for byte.',
    doc: 'rust-backend',
    code: { doc: true },
  },
  {
    id: 'cloudflare',
    group: 'ship',
    title: 'Cloudflare',
    claim:
      'Workers from your own wrangler config, typed bindings, queues, crons, Durable Objects and R2.',
    doc: 'cloudflare',
    code: { doc: true },
  },
  {
    id: 'apps',
    group: 'ship',
    title: 'Desktop & mobile apps',
    claim:
      'Windows, macOS, Linux, Android and iOS with Tauri 2, the whole backend running offline inside the app.',
    doc: 'apps',
    code: { doc: true },
  },
  {
    id: 'pwa',
    group: 'ship',
    title: 'PWA & icons',
    claim:
      'Every app icon from one image and an installable app that opens offline, from two options.',
    doc: 'pwa',
    code: { doc: true },
  },
  {
    id: 'cli',
    group: 'ship',
    title: 'CLI',
    claim: 'fyrqo dev, build and preview, and create-fyrqo to start a new app.',
    doc: 'cli',
    code: { doc: true },
  },
  {
    id: 'testing',
    group: 'ship',
    title: 'Testing',
    claim:
      'Test components, islands, stores, loaders, actions and the whole app with fyrqo/test and bun test.',
    doc: 'testing',
    code: { doc: true },
  },
]
