import { PLAYGROUND_ID } from '../generated/version.ts'
import { isRecord } from '../lib/record.ts'

/**
 * The messages the playground's page, its compiler worker, its server worker and its service worker send each
 * other. Everything the preview runs is compiled and served inside the reader's browser; nothing reaches a server.
 */

/** An example's files: path from the app root (`src/routes/+page.tsx`) → source. */
export type Files = Record<string, string>

/** One of the playground's examples (content/playground, packed by scripts/playground-examples.ts). */
export interface PlaygroundExample {
  id: string
  group: string
  title: string
  description: string
  /** Its docs page (and heading), `/docs/<page>[#<heading>]`. */
  doc: string
  /** The file the editor opens first. */
  open: string
  /** The address the preview opens first. */
  path: string
  files: Files
}

/** Where a problem is: a file, and a 1-based line and column in it. */
export interface Place {
  file: string
  line: number
  column: number
  /** The line is in the file's compiled code (a runtime error), not in its source. */
  compiled?: 'ssr' | 'dom'
}

/** An import in emitted code: the specifier's span (quotes excluded) and what it says. */
export interface Specifier {
  start: number
  end: number
  value: string
}

/** One source file, compiled for the server (`ssr`) and the browser (`dom`), as plain JavaScript. */
export interface CompiledModule {
  ssr: string
  dom: string
  /** The imports of each output, so the runner can point them at the right modules. */
  ssrImports: Specifier[]
  domImports: Specifier[]
  /** Components of this module that became islands. */
  islands: string[]
}

export interface CompileFailure {
  message: string
  place?: Place
}

export interface CompileResponse {
  type: 'compiled'
  id: number
  modules: Record<string, CompiledModule>
  errors: Record<string, CompileFailure>
  ms: number
}

/** A request the preview made, as the server worker gets it. */
export interface WireRequest {
  url: string
  method: string
  headers: [string, string][]
  body: ArrayBuffer | null
}

/** A response, with its body as a stream (transferred) or as bytes. */
export interface WireResponse {
  status: number
  statusText: string
  headers: [string, string][]
  body: ReadableStream<Uint8Array> | ArrayBuffer | null
}

/** Who said a line of the terminal: the compiler, the preview's server (a request it answered, or its console), or
 * the preview's pages (their console). */
export const LOG_SOURCES = ['compiler', 'request', 'server', 'browser'] as const
export const LOG_LEVELS = ['log', 'info', 'warn', 'error', 'debug'] as const
/** A line for the terminal. */
export interface LogLine {
  source: (typeof LOG_SOURCES)[number]
  level: (typeof LOG_LEVELS)[number]
  text: string
  /** For an error: where in the example's files it happened, when the stack names one. */
  place?: Place
  /** For a request the server answered: its status, and how long until the response started, in ms. */
  status?: number
  ms?: number
}

/** The preview's address prefix: `/playground/preview/<session>`, which the service worker serves. */
export const PREVIEW = '/playground/preview'
/** Where the playground's prebuilt workers and runtimes are served (scripts/build-playground.ts). */
export const RUNTIME_ROOT = '/playground/rt'
/** Keep each worker and its imports on one build, even behind a cache with a minimum TTL. */
export const RUNTIME = `${RUNTIME_ROOT}/${PLAYGROUND_ID}`
/** Browser modules of the example, under the preview's prefix. */
export const APP_MODULES = '/_app/'
/**
 * The page that holds the preview, on the preview's origin (the file `host.html`, served at this address): it runs the example's server worker, answers the
 * service worker's requests with it, and shows the app in a frame of its own. `?session=<id>&parent=<origin>`.
 */
export const HOST = '/playground/host'
/**
 * Whether a path is the host page's: its address, or its file's name (`host.html`), which a server without clean
 * URLs serves it at. Cloudflare Pages redirects the file's name to the address, so a check on the file's name alone
 * never matched there and the preview never started.
 */
export const isHostPath = (pathname: string): boolean =>
  pathname === HOST || pathname === `${HOST}.html`
/** This machine: `localhost` and every name under it (RFC 6761; browsers resolve them to it), or a loopback address. */
export const loopback = (host: string): boolean =>
  host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '[::1]'
/**
 * The origin a playground page at `own` runs its preview on: `apart` for the site itself, whose build is there too,
 * and between two addresses of this machine. Every other address (a preview deployment, `apart` itself) runs it on
 * its own: the host on `apart` would refuse it.
 */
export function previewOrigin(apart: string, own: string, site: string): string {
  if (!apart) return own
  if (own === new URL(site).origin) return apart
  return loopback(new URL(own).hostname) && loopback(new URL(apart).hostname) ? apart : own
}

/** The colour mode the site is in: the reader's choice, or empty for the system's. */
export type Mode = 'light' | 'dark' | ''
export const toMode = (v: unknown): Mode => (v === 'light' || v === 'dark' ? v : '')

/** Where the preview's pages write cookies and hear of the jar's changes: one channel per session. */
export const cookieChannel = (session: string): string => `fyrqo-preview-cookies:${session}`
/** A session id: what the service worker routes a preview's requests by. */
export const SESSION_ID = /^[\w-]{16,64}$/

/** A request the playground page asks the preview for (the terminal's `curl`), answered with its text. */
export interface Fetched {
  status: number
  statusText: string
  headers: [string, string][]
  /** The body as text, cut at `limit` characters; `length` is the whole body's. */
  body: string
  length: number
}

/** Playground page → host. */
export type ToHost =
  | {
      type: 'load'
      id: number
      modules: Record<string, CompiledModule>
      /** The example's stylesheets (file → text): the ones its modules import are the page's CSS. */
      styles: Record<string, string>
    }
  | { type: 'navigate'; path: string }
  /** Nothing on screen: code that is not running yet. */
  | { type: 'blank' }
  /** The site's colour mode changed. */
  | { type: 'mode'; mode: Mode }
  /** Another example, or Reset: the app's cookies go. */
  | { type: 'reset' }
  | { type: 'fetch'; id: number; path: string; method: 'GET' | 'HEAD' }

/** Host → playground page. */
export type FromHost =
  /** The host's script runs (a blocked address never says so). */
  | { type: 'started' }
  | { type: 'ready' }
  /** The preview could not start (no service workers, a failed worker): why. */
  | { type: 'failed'; text: string }
  | { type: 'log'; line: LogLine }
  /** A line of the preview's page; an uncaught one covers the preview. */
  | { type: 'browser-log'; line: LogLine; uncaught: boolean }
  | { type: 'loaded'; id: number; routes: string[]; error?: CompileFailure }
  /** Where the preview's page is, as the app's path (`/posts/1?x#y`). */
  | { type: 'location'; path: string }
  | { type: 'fetched'; id: number; response: Fetched }

/** Narrows a message to an object with a string `type`. */
export const isMessage = (v: unknown): v is { type: string } & Record<string, unknown> =>
  typeof v === 'object' && v !== null && typeof Reflect.get(v, 'type') === 'string'

/** Only the shared entry points are available in both the worker and a browser island. */
export const RUNTIME_ENTRIES = {
  shared: {
    fyrqo: 'fyrqo',
    'fyrqo-store': 'fyrqo/store',
    'fyrqo-navigation': 'fyrqo/navigation',
    'fyrqo-fmt': 'fyrqo/fmt',
  },
  server: {
    'fyrqo-server': 'fyrqo/server',
    'fyrqo-openapi': 'fyrqo/openapi',
    'fyrqo-config': 'fyrqo/config',
    'ssr-runtime': '@fyrqo/server/runtime',
  },
  client: { dom: '@fyrqo/dom' },
}

/** Resolve a specifier only within the preview runtime that can use it. */
export function runtimeModule(spec: string, side: 'server' | 'client'): string | undefined {
  const groups: (keyof typeof RUNTIME_ENTRIES)[] = ['shared', side]
  for (const group of groups) {
    const entry = Object.entries(RUNTIME_ENTRIES[group]).find(([, value]) => value === spec)
    if (entry) return `${RUNTIME}/${group}/${entry[0]}.js`
  }
  return undefined
}

// ---- Narrowing what crosses a worker boundary (structured clones arrive as `unknown`) ----

export { isRecord }
export const isPlace = (v: unknown): v is Place =>
  isRecord(v) &&
  typeof v.file === 'string' &&
  typeof v.line === 'number' &&
  typeof v.column === 'number'
const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  list.some((x) => x === v)
export const isLogLine = (v: unknown): v is LogLine =>
  isRecord(v) &&
  typeof v.text === 'string' &&
  isOneOf(LOG_LEVELS, v.level) &&
  isOneOf(LOG_SOURCES, v.source) &&
  (v.place === undefined || isPlace(v.place)) &&
  (v.status === undefined || typeof v.status === 'number') &&
  (v.ms === undefined || typeof v.ms === 'number')
const isSpecifier = (s: unknown): s is Specifier =>
  isRecord(s) &&
  typeof s.start === 'number' &&
  typeof s.end === 'number' &&
  typeof s.value === 'string'
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((i): i is string => typeof i === 'string') : []

/** Compiled modules, as the compiler worker sent them. */
export function toModules(v: Record<string, unknown>): Record<string, CompiledModule> {
  const out: Record<string, CompiledModule> = {}
  for (const [file, m] of Object.entries(v)) {
    if (!isRecord(m) || typeof m.ssr !== 'string' || typeof m.dom !== 'string') continue
    if (!Array.isArray(m.ssrImports) || !Array.isArray(m.domImports)) continue
    out[file] = {
      ssr: m.ssr,
      dom: m.dom,
      ssrImports: m.ssrImports.filter(isSpecifier),
      domImports: m.domImports.filter(isSpecifier),
      islands: strings(m.islands),
    }
  }
  return out
}

/** Compile failures, as the compiler worker sent them. */
export function toFailures(v: Record<string, unknown>): Record<string, CompileFailure> {
  const out: Record<string, CompileFailure> = {}
  for (const [file, f] of Object.entries(v))
    if (isRecord(f) && typeof f.message === 'string')
      out[file] = isPlace(f.place) ? { message: f.message, place: f.place } : { message: f.message }
  return out
}

/** A record of strings (file → text, id → URL). */
export const toStrings = (v: unknown): Record<string, string> =>
  isRecord(v)
    ? Object.fromEntries(
        Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string'),
      )
    : {}

const isFetched = (v: unknown): v is Fetched =>
  isRecord(v) &&
  typeof v.status === 'number' &&
  typeof v.statusText === 'string' &&
  typeof v.body === 'string' &&
  typeof v.length === 'number' &&
  Array.isArray(v.headers)

/** Narrows what the host posts to the playground page. */
export function isFromHost(v: unknown): v is FromHost {
  if (!isMessage(v)) return false
  switch (v.type) {
    case 'started':
    case 'ready':
      return true
    case 'failed':
      return typeof v.text === 'string'
    case 'log':
      return isLogLine(v.line)
    case 'browser-log':
      return isLogLine(v.line) && typeof v.uncaught === 'boolean'
    case 'loaded':
      return (
        typeof v.id === 'number' &&
        Array.isArray(v.routes) &&
        v.routes.every((r) => typeof r === 'string') &&
        (v.error === undefined ||
          (isRecord(v.error) &&
            typeof v.error.message === 'string' &&
            (v.error.place === undefined || isPlace(v.error.place))))
      )
    case 'location':
      return typeof v.path === 'string'
    case 'fetched':
      return typeof v.id === 'number' && isFetched(v.response)
    default:
      return false
  }
}

/** Narrows what the playground page posts to the host. */
export function isToHost(v: unknown): v is ToHost {
  if (!isMessage(v)) return false
  switch (v.type) {
    case 'load':
      return (
        typeof v.id === 'number' &&
        Number.isSafeInteger(v.id) &&
        isRecord(v.modules) &&
        isRecord(v.styles)
      )
    case 'navigate':
      return typeof v.path === 'string'
    case 'reset':
    case 'blank':
      return true
    case 'mode':
      return v.mode === toMode(v.mode)
    case 'fetch':
      return (
        typeof v.id === 'number' &&
        typeof v.path === 'string' &&
        (v.method === 'GET' || v.method === 'HEAD')
      )
    default:
      return false
  }
}

/** Resolve the address in the current preview session, including after URL path normalization. */
export function previewUrl(origin: string, base: string, path: string): URL {
  const root = new URL(`${base}/`, origin)
  if (root.protocol !== 'https:' && root.protocol !== 'http:')
    throw new Error('Invalid preview origin')
  const url = new URL(base + (path.startsWith('/') ? path : `/${path}`), root)
  return url.origin === root.origin && url.pathname.startsWith(root.pathname) ? url : root
}

/** The app's path of a preview address (`/playground/preview/<session>/x?y#z` → `/x?y#z`), or undefined outside it. */
export function appPath(url: URL, base: string): string | undefined {
  if (url.pathname !== base && !url.pathname.startsWith(`${base}/`)) return undefined
  return (url.pathname.slice(base.length) || '/') + url.search + url.hash
}

/** A preview page's message to its host: a console line or an uncaught error, or where it is now. */
export type FromPreview =
  | {
      type: 'preview-log'
      level: (typeof LOG_LEVELS)[number]
      text: string
      /** An uncaught error or rejection, not a `console.error` (only those cover the preview). */
      uncaught: boolean
      url?: string
      line?: number
      column?: number
    }
  | { type: 'preview-location'; href: string }

/** Narrows what a preview page posts. */
export function isFromPreview(v: unknown): v is FromPreview {
  if (!isMessage(v)) return false
  if (v.type === 'preview-location') return typeof v.href === 'string'
  return (
    v.type === 'preview-log' &&
    isOneOf(LOG_LEVELS, v.level) &&
    typeof v.text === 'string' &&
    typeof v.uncaught === 'boolean'
  )
}
