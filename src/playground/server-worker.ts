/**
 * The preview's server: the example's compiled server modules, run with Fyrqo's real request handler
 * (`createHandler` from the installed package) in a worker. The page hands it every request the preview makes (the
 * service worker passes them on): pages are rendered, loaders and actions run, endpoints answer, exactly as on a
 * server. It also serves the example's browser modules, compiled for the DOM, with their imports pointed at the
 * playground's runtime.
 */
import { PREFERENCES_COOKIE, PREFERENCES_MAX_AGE } from 'fyrqo-src/config/defaults.ts'
import {
  type AppOptions,
  createHandler,
  type Handler,
  renderToString,
} from 'fyrqo-src/server/index.ts'
import { CookieJar } from './cookies.ts'
import {
  APP_MODULES,
  CLIENT_ENTRIES,
  type CompiledModule,
  isMessage,
  isRecord,
  type LogLine,
  type Place,
  RUNTIME,
  SERVER_ENTRIES,
  type Specifier,
  toModules,
  toStrings,
  type WireRequest,
  type WireResponse,
} from './protocol.ts'
import { bridgeTag, prefixLinks, safeCut } from './rewrite.ts'
import {
  type BoundaryFile,
  isEndpointModule,
  isErrorModule,
  isHooks,
  isLayoutModule,
  isLoadingModule,
  isPageModule,
  scanRouteFiles,
} from './routes.ts'

/** The island loader, as `fyrqo build` builds it (scripts/build-playground.ts). */
declare const __PLAYGROUND_LOADER__: string

type Namespace = Record<string, unknown>

/** Files an import may name without its extension. */
const EXTENSIONS = ['', '.tsx', '.ts', '.jsx', '.js', '/index.tsx', '/index.ts', '/index.js']

/** `./x` from `src/routes/+page.tsx` → `src/routes/x`. */
export function joinPath(from: string, spec: string): string {
  const parts = from.split('/').slice(0, -1)
  for (const p of spec.split('/')) {
    if (p === '..') parts.pop()
    else if (p !== '.' && p !== '') parts.push(p)
  }
  return parts.join('/')
}

/** The example's file an import names, if it names one. */
export function resolveFile(
  from: string,
  spec: string,
  files: ReadonlySet<string>,
): string | undefined {
  const base = joinPath(from, spec)
  return EXTENSIONS.map((e) => base + e).find((f) => files.has(f))
}

/** Replaces each import specifier with what `to` maps it to. */
export function rewrite(code: string, imports: Specifier[], to: (spec: string) => string): string {
  let out = ''
  let at = 0
  for (const s of imports) {
    out += code.slice(at, s.start) + to(s.value)
    at = s.end
  }
  return out + code.slice(at)
}

/** The runtime module for a `fyrqo` specifier, on the server or in the browser. */
export function runtimeModule(spec: string, side: 'server' | 'client'): string | undefined {
  const entries = side === 'server' ? SERVER_ENTRIES : CLIENT_ENTRIES
  const name = Object.entries(entries).find(([, s]) => s === spec)?.[0]
  return name ? `${RUNTIME}/${side}/${name}.js` : undefined
}

class LoadError extends Error {
  constructor(
    message: string,
    readonly place?: Place,
  ) {
    super(message)
  }
}

const post = (message: unknown, transfer: Transferable[] = []) =>
  globalThis.postMessage(message, { transfer })

// ---- Logs of the example's server code go to the terminal ----
const urls = new Map<string, string>() // blob URL → file
/** The first place in a stack that is one of the example's files (the line is in its compiled server code). */
function placeOf(stack: string | undefined): Place | undefined {
  for (const m of (stack ?? '').matchAll(/(blob:[^\s)]+?):(\d+):(\d+)/g)) {
    const file = urls.get(m[1] ?? '')
    if (file) return { file, line: Number(m[2]), column: Number(m[3]), compiled: 'ssr' }
  }
  return undefined
}
function text(args: unknown[]): string {
  return args
    .map((a) => {
      if (a instanceof Error) return a.stack ?? a.message
      if (typeof a === 'string') return a
      try {
        return JSON.stringify(a)
      } catch {
        return String(a)
      }
    })
    .join(' ')
}
for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
  const original = console[level].bind(console)
  console[level] = (...args: unknown[]) => {
    original(...args)
    const error = args.find((a): a is Error => a instanceof Error)
    const place = placeOf(error?.stack)
    const line: LogLine = { source: 'server', level, text: text(args), ...(place ? { place } : {}) }
    post({ type: 'log', line })
  }
}

// ---- The app ----
interface BrowserFiles {
  build: string
  modules: Record<string, CompiledModule>
  files: Set<string>
  base: string
  /** The stylesheets the modules import, in one: the page's CSS, as a build bundles it. */
  css: string
  /** The `+loading` pages as HTML, for the client router (as `fyrqo build` prerenders them). */
  loading: string
}
interface Loaded {
  handler: Handler
  browser: BrowserFiles
}
let app: Loaded | undefined
// The outgoing frame can still be fetching its islands while the next app loads.
// Keep one set of browser files, without retaining a second request handler.
let previous: BrowserFiles | undefined

function asset(base: string, build: string, file: string) {
  return `${base}${APP_MODULES}${file}?build=${build}`
}

/** Imports every module through blob URLs, dependencies first, imports pointed at blobs and the runtime. */
async function importAll(
  modules: Record<string, CompiledModule>,
  origin: string,
): Promise<Map<string, Namespace>> {
  for (const url of urls.keys()) URL.revokeObjectURL(url)
  urls.clear()
  const files = new Set(Object.keys(modules))
  const blobs = new Map<string, string>()
  const visiting = new Set<string>()
  const blobOf = (file: string): string => {
    const done = blobs.get(file)
    if (done) return done
    if (visiting.has(file))
      throw new LoadError(`${file} imports itself through a cycle, which the playground can't load`)
    visiting.add(file)
    const m = modules[file]
    if (!m) throw new LoadError(`No module ${file}`)
    const code = rewrite(m.ssr, m.ssrImports, (spec) => {
      if (spec.startsWith('.')) {
        const target = resolveFile(file, spec, files)
        if (target) return blobOf(target)
        if (spec.endsWith('.css')) return 'data:text/javascript,'
        throw new LoadError(`${file}: no file for '${spec}'`, { file, line: 1, column: 1 })
      }
      const rt = runtimeModule(spec, 'server')
      if (rt) return origin + rt
      throw new LoadError(
        `${file}: '${spec}' is not available in the playground (only fyrqo's own modules and the example's files are)`,
        { file, line: 1, column: 1 },
      )
    })
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
    urls.set(url, file)
    blobs.set(file, url)
    visiting.delete(file)
    return url
  }
  const loaded = new Map<string, Namespace>()
  for (const file of files) {
    if (file.endsWith('.css')) continue
    const url = blobOf(file)
    try {
      const ns: unknown = await import(url)
      if (typeof ns === 'object' && ns !== null) loaded.set(file, { ...ns })
    } catch (e) {
      const place = placeOf(e instanceof Error ? e.stack : undefined)
      throw new LoadError(`${file}: ${e instanceof Error ? e.message : String(e)}`, place)
    }
  }
  return loaded
}

/** `navigation` of `fyrqo.config.ts`, read by running it (`defineConfig` returns what it is given). */
function navigationOf(ns: Namespace | undefined): NonNullable<AppOptions['navigation']> {
  const config: unknown = ns?.default
  const n: unknown = isRecord(config) ? config.navigation : undefined
  if (n === 'client' || n === 'document') return n
  if (!isRecord(n) || n.mode !== 'client') return 'document'
  const prefetch =
    n.prefetch === 'hover' || n.prefetch === 'viewport' || n.prefetch === 'none'
      ? n.prefetch
      : undefined
  return {
    mode: 'client',
    ...(prefetch ? { prefetch } : {}),
    ...(typeof n.viewTransition === 'boolean' ? { viewTransition: n.viewTransition } : {}),
    ...(typeof n.showAfter === 'number' ? { showAfter: n.showAfter } : {}),
    ...(typeof n.prefetchTtl === 'number' ? { prefetchTtl: n.prefetchTtl } : {}),
  }
}

/** The stylesheets the modules import (`import '../app.css'`), in the order they are first imported. */
function importedCss(
  modules: Record<string, CompiledModule>,
  styles: Record<string, string>,
): string {
  const sheets = new Set(Object.keys(styles))
  const used: string[] = []
  for (const [file, m] of Object.entries(modules))
    for (const s of m.ssrImports) {
      const target = s.value.startsWith('.') ? resolveFile(file, s.value, sheets) : undefined
      if (target && !used.includes(target)) used.push(target)
    }
  return used.map((f) => styles[f] ?? '').join('\n')
}

async function load(
  modules: Record<string, CompiledModule>,
  build: string,
  styles: Record<string, string>,
  base: string,
  origin: string,
): Promise<{ app: Loaded; routes: string[] }> {
  const css = importedCss(modules, styles)
  // A reload: only what this version of the example declares with `preference()` (as `fyrqo build` reads them).
  const registry = new Map<string, unknown>()
  Reflect.set(globalThis, Symbol.for('fyrqo.preferences'), registry)
  const ns = await importAll(modules, origin)
  /** A route module, checked to be what its file name says it is. */
  const as = <T>(file: string, is: (v: unknown) => v is T, what: string): T => {
    const m = ns.get(file)
    if (is(m)) return m
    throw new LoadError(`${file} is not ${what}`, { file, line: 1, column: 1 })
  }
  const page = (f: string) =>
    as(f, isPageModule, 'a page: it needs a component as its default export')
  const layout = (f: string) =>
    as(f, isLayoutModule, 'a layout: it needs a component as its default export')
  const errorPage = (f: string) =>
    as(f, isErrorModule, 'an error page: it needs a component as its default export')
  const boundary = (b: BoundaryFile) => ({
    page: errorPage(b.file),
    layouts: b.layouts.map(layout),
  })
  const scan = scanRouteFiles([...ns.keys()])
  const routes = scan.routes.map((r) => ({
    id: r.id,
    pattern: r.pattern,
    ...(r.page ? { page: page(r.page) } : {}),
    ...(r.endpoint
      ? { endpoint: as(r.endpoint, isEndpointModule, 'an endpoint: it needs a GET, POST… export') }
      : {}),
    layouts: r.layouts.map(layout),
    ...(r.loading ? { loading: as(r.loading, isLoadingModule, 'a loading page') } : {}),
    ...(r.error ? { error: boundary(r.error) } : {}),
    ...(r.notFound ? { notFound: boundary(r.notFound) } : {}),
  }))
  const fallbacks = scan.fallbacks.map((f) => ({
    pattern: f.pattern,
    ...(f.error ? { error: boundary(f.error) } : {}),
    ...(f.notFound ? { notFound: boundary(f.notFound) } : {}),
  }))
  const navigation = navigationOf(ns.get('fyrqo.config.ts'))
  const client = navigation !== 'document'
  // `+loading` pages, rendered once: the client router shows them while the next page loads. The router matches the
  // address, which has the preview's prefix.
  const loading = client
    ? JSON.stringify(
        scan.loading.map((l) => ({
          pattern: base + l.pattern,
          html: renderToString(() => as(l.file, isLoadingModule, 'a loading page').default(), {
            resolveIsland: () => undefined,
            islands: [],
            dev: false,
          }),
        })),
      )
    : '[]'
  const declared = [...registry.values()].filter(isPreference)
  const hooksFile = ['src/hooks.ts', 'src/hooks.js'].find((f) => ns.has(f))
  const hooks = hooksFile
    ? as(hooksFile, isHooks, 'middleware: `handle` must be a function')
    : undefined
  const options: AppOptions = {
    navigation,
    // The preview shows what a dev server shows: error details, no caching surprises.
    dev: true,
    // Every page is rendered on request here, so the head script prerendered pages get is not needed.
    ...(declared.length
      ? {
          preferences: {
            cookie: PREFERENCES_COOKIE,
            maxAge: PREFERENCES_MAX_AGE,
            declared,
            script: '',
          },
        }
      : {}),
  }
  const islands: Record<string, string> = {}
  for (const [file, module] of Object.entries(modules)) {
    if (module.islands.length) islands[file] = asset(base, build, file)
  }
  const handler = createHandler({
    routes,
    fallbacks,
    manifest: {
      islands,
      loader: __PLAYGROUND_LOADER__,
      ...(css ? { css: { href: asset(base, build, 'app.css') } } : {}),
      ...(client ? { router: `${RUNTIME}/client/router.js`, build } : {}),
      ...(loading !== '[]' ? { loading: asset(base, build, 'loading.json') } : {}),
    },
    options,
    ...(hooks ? { hooks } : {}),
  })
  return {
    app: {
      handler,
      browser: { build, modules, files: new Set(Object.keys(modules)), base, css, loading },
    },
    routes: scan.routes.map((r) => r.pattern),
  }
}

// ---- Requests ----

/** A streamed HTML body, its links prefixed (a tag split across chunks is kept for the next one). */
function prefixStream(
  body: ReadableStream<Uint8Array>,
  base: string,
  tag: string,
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  let carry = ''
  let bridged = false
  /** The console bridge first thing in `<head>`, so it sees every log and error of the page. */
  const bridge = (html: string): string => {
    if (bridged) return html
    const at = /<head(?=[\s>])[^>]*>/i.exec(html)
    if (!at) return html
    bridged = true
    const end = at.index + at[0].length
    return `${html.slice(0, end)}${tag}${html.slice(end)}`
  }
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        const text = carry + decoder.decode(chunk, { stream: true })
        const cut = safeCut(text)
        carry = text.slice(cut)
        controller.enqueue(encoder.encode(bridge(prefixLinks(text.slice(0, cut), base))))
      },
      flush(controller) {
        controller.enqueue(encoder.encode(bridge(prefixLinks(carry + decoder.decode(), base))))
      },
    }),
  )
}

/** The browser module of one of the example's files. */
function browserModule(path: string, loaded: BrowserFiles): Response {
  if (path === `${APP_MODULES}app.css`)
    return new Response(loaded.css, { headers: { 'content-type': 'text/css' } })
  if (path === `${APP_MODULES}loading.json`)
    return new Response(loaded.loading, { headers: { 'content-type': 'application/json' } })
  let file = ''
  try {
    file = decodeURIComponent(path.slice(APP_MODULES.length))
  } catch {
    // A malformed escape names no module.
  }
  const m = loaded.modules[file]
  if (!m)
    return new Response(`// no module ${file}`, {
      status: 404,
      headers: { 'content-type': 'text/javascript' },
    })
  const code = rewrite(m.dom, m.domImports, (spec) => {
    if (spec.startsWith('.')) {
      const target = resolveFile(file, spec, loaded.files)
      if (target) return asset(loaded.base, loaded.build, target)
      return throwing(`${file}: no file for '${spec}'`)
    }
    return (
      runtimeModule(spec, 'client') ??
      throwing(`${file}: '${spec}' is not available in the playground`)
    )
  })
  return new Response(code, {
    headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' },
  })
}

/** A module that throws `message` when imported: an import the browser can't resolve says why, as the server does. */
const throwing = (message: string): string =>
  `data:text/javascript,${encodeURIComponent(`throw new Error(${JSON.stringify(message)})`)}`

/**
 * A request whose headers keep `Cookie`. A browser's `Request` drops it (a forbidden header name), so the example's
 * server code would never see the cookies the page passes on (preferences, sessions); a plain `Headers` keeps it.
 */
class PreviewRequest extends Request {
  readonly #headers: Headers
  constructor(url: URL, init: RequestInit & { headers: [string, string][] }) {
    super(url, init)
    this.#headers = new Headers(init.headers)
  }
  override get headers(): Headers {
    return this.#headers
  }
}

/** The app's cookies, kept here per session (cookies.ts): never the site's, never in the browser's jar. */
const jar = new CookieJar()
/** Tells the preview's pages what their `document.cookie` reads now. */
const shareCookies = () => post({ type: 'cookies', cookies: jar.forScript() })

/** Why the app is not running: its last load failed (shown instead of a page), or it has not loaded yet. */
let failure: string | undefined

async function respond(req: WireRequest, raw: boolean): Promise<WireResponse> {
  const loaded = app
  const url = new URL(req.url)
  if (url.pathname.startsWith(APP_MODULES)) {
    const id = url.searchParams.get('build')
    const files = previous?.build === id ? previous : loaded?.browser
    if (!files || files.build !== id) return plain(404, 'Not Found', 'Unknown preview build')
    return toWire(browserModule(url.pathname, files), files, url, raw)
  }
  if (!loaded)
    return failure
      ? plain(500, 'The app could not start', failure)
      : plain(503, 'Loading', 'The app is starting.')
  const headers = req.headers.filter(([k]) => k.toLowerCase() !== 'cookie')
  const cookie = jar.header(url.pathname)
  if (cookie) headers.push(['cookie', cookie])
  const request = new PreviewRequest(url, {
    method: req.method,
    headers,
    ...(req.body && req.method !== 'GET' && req.method !== 'HEAD' ? { body: req.body } : {}),
  })
  const started = performance.now()
  let res: WireResponse
  try {
    res = toWire(await loaded.handler(request), loaded.browser, url, raw)
  } catch (e) {
    console.error(e)
    res = plain(500, 'Internal Server Error', e instanceof Error ? e.message : String(e))
  }
  // The request log a dev server prints: what was asked, the status, and how long until the response started (a
  // streamed page goes on after that).
  const line: LogLine = {
    source: 'request',
    level: res.status >= 500 ? 'error' : res.status >= 400 ? 'warn' : 'info',
    text: `${req.method} ${url.pathname}${url.search}`,
    status: res.status,
    ms: Math.round(performance.now() - started),
  }
  post({ type: 'log', line })
  return res
}

/** A plain-text response of the preview itself. */
const plain = (status: number, statusText: string, body: string): WireResponse => ({
  status,
  statusText,
  headers: [['content-type', 'text/plain; charset=utf-8']],
  body: new TextEncoder().encode(body).buffer,
})

function toWire(res: Response, loaded: BrowserFiles, url: URL, raw: boolean): WireResponse {
  // The app's cookies go in the session's jar; the browser never sees them (it drops Set-Cookie from a response a
  // service worker made anyway), and the app's next requests carry them, as a server's would.
  const cookies = res.headers.getSetCookie()
  for (const c of cookies) jar.set(c, url.pathname)
  if (cookies.length) shareCookies()
  const headers: [string, string][] = []
  for (const [k, v] of res.headers) {
    if (k === 'set-cookie') continue
    if (!raw && k === 'location' && v.startsWith('/') && !v.startsWith('//'))
      headers.push([k, loaded.base + v])
    else headers.push([k, v])
  }
  if (raw) return { status: res.status, statusText: res.statusText, headers, body: res.body }
  const html = (res.headers.get('content-type') ?? '').includes('text/html')
  const tag = bridgeTag(loaded.base, JSON.stringify(jar.forScript()))
  const body = res.body ? (html ? prefixStream(res.body, loaded.base, tag) : res.body) : null
  return { status: res.status, statusText: res.statusText, headers, body }
}

/** Answers a request on its port, whatever happens: a failure is a 500 with its message, never silence. */
async function answer(port: MessagePort, req: unknown, raw: boolean) {
  let res: WireResponse
  try {
    res = isWireRequest(req)
      ? await respond(req, raw)
      : plain(400, 'Bad Request', 'The preview got a request it could not read.')
  } catch (e) {
    res = plain(500, 'Internal Server Error', e instanceof Error ? e.message : String(e))
  }
  try {
    port.postMessage(
      { type: 'response', ...res },
      res.body instanceof ReadableStream ? [res.body] : [],
    )
  } catch {
    // A browser that cannot transfer streams gets the body whole.
    if (!streamWarned) {
      streamWarned = true
      post({
        type: 'log',
        line: {
          source: 'server',
          level: 'info',
          text: 'This browser cannot stream into the preview: each page shows once it is complete.',
        },
      })
    }
    const body =
      res.body instanceof ReadableStream ? await new Response(res.body).arrayBuffer() : res.body
    port.postMessage({ type: 'response', ...res, body }, body ? [body] : [])
  }
  port.close()
}
let streamWarned = false

// Loads run one at a time, and only the latest is kept: one still importing when the next arrives is dropped, so
// two never share the module URLs or the preferences registry, and a late failure never stops a newer app.
let latest = 0
let loading: Promise<void> = Promise.resolve()

globalThis.addEventListener('message', (event) => {
  const data: unknown = event instanceof MessageEvent ? event.data : undefined
  if (!isMessage(data)) return
  if (data.type === 'load') {
    const id = Number(data.id)
    latest = id
    loading = loading.then(() => (id === latest ? loadNow(id, data) : undefined))
  } else if (data.type === 'request' && event instanceof MessageEvent) {
    const port = event.ports[0]
    if (port) void answer(port, data.request, data.raw === true)
  } else if (
    data.type === 'cookie' &&
    typeof data.text === 'string' &&
    typeof data.path === 'string'
  ) {
    jar.setFromScript(data.text, data.path)
    shareCookies()
  } else if (data.type === 'reset') {
    jar.clear()
    shareCookies()
  }
})

async function loadNow(id: number, data: Record<string, unknown>) {
  try {
    const modules = isRecord(data.modules) ? toModules(data.modules) : {}
    const next = await load(
      modules,
      String(id),
      toStrings(data.styles),
      String(data.base),
      String(data.origin),
    )
    if (id !== latest) return
    if (app) previous = app.browser
    app = next.app
    failure = undefined
    post({ type: 'loaded', id, routes: next.routes })
  } catch (e) {
    if (id !== latest) return
    if (app) previous = app.browser
    app = undefined
    const place =
      e instanceof LoadError ? e.place : placeOf(e instanceof Error ? e.stack : undefined)
    const message = e instanceof Error ? e.message : String(e)
    failure = message
    post({ type: 'loaded', id, routes: [], error: { message, ...(place ? { place } : {}) } })
  }
}

const isPreference = (
  v: unknown,
): v is { name: string; values: string[]; default: string; attribute: string } =>
  isRecord(v) &&
  typeof v.name === 'string' &&
  typeof v.default === 'string' &&
  typeof v.attribute === 'string' &&
  Array.isArray(v.values) &&
  v.values.every((x) => typeof x === 'string')
const isWireRequest = (v: unknown): v is WireRequest =>
  isRecord(v) &&
  typeof v.url === 'string' &&
  typeof v.method === 'string' &&
  Array.isArray(v.headers)

post({ type: 'ready' })
