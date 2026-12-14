/**
 * The messages the playground's page, its compiler worker, its server worker and its service worker send each
 * other. Everything the preview runs is compiled and served inside the reader's browser; nothing reaches a server.
 */

/** An example's files: path from the app root (`src/routes/+page.tsx`) → source. */
export type Files = Record<string, string>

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
  /** The compiler's own output (types kept), for the Compiled tab. */
  rawSsr: string
  rawDom: string
}

export interface CompileFailure {
  message: string
  place?: Place
}

export interface CompileRequest {
  type: 'compile'
  id: number
  files: Files
}

export interface CompileResponse {
  type: 'compiled'
  id: number
  modules: Record<string, CompiledModule>
  errors: Record<string, CompileFailure>
  ms: number
}

/** Compiler worker → page once its WebAssembly parser is ready (or could not start). */
export interface CompilerReady {
  type: 'ready'
  error?: string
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

/** Server worker: load (or reload) the app from compiled modules. */
export interface LoadApp {
  type: 'load'
  id: number
  modules: Record<string, CompiledModule>
  /** Island module id → URL of its browser module. */
  islands: Record<string, string>
  /** The example's stylesheets (file → text): the ones its modules import are the page's CSS. */
  styles: Record<string, string>
  /** The preview's prefix (`/playground/preview/<session>`) and the site's origin. */
  base: string
  origin: string
}

export interface AppLoaded {
  type: 'loaded'
  id: number
  error?: { message: string; place?: Place }
  /** URL patterns of the pages, for the preview's address bar. */
  routes: string[]
}

/** The preview's address prefix: `/playground/preview/<session>`, which the service worker serves. */
export const PREVIEW = '/playground/preview'
/** Where the playground's prebuilt workers and runtimes are served (scripts/build-playground.ts). */
export const RUNTIME = '/playground/rt'
/** Browser modules of the example, under the preview's prefix. */
export const APP_MODULES = '/_app/'

/** Narrows a message to an object with a string `type`. */
export const isMessage = (v: unknown): v is { type: string } & Record<string, unknown> =>
  typeof v === 'object' && v !== null && typeof Reflect.get(v, 'type') === 'string'

/** The `fyrqo` entries an example's server code may import (and the SSR runtime the compiler emits): file → specifier. */
export const SERVER_ENTRIES: Record<string, string> = {
  fyrqo: 'fyrqo',
  'fyrqo-server': 'fyrqo/server',
  'fyrqo-store': 'fyrqo/store',
  'fyrqo-openapi': 'fyrqo/openapi',
  'fyrqo-navigation': 'fyrqo/navigation',
  'fyrqo-fmt': 'fyrqo/fmt',
  'fyrqo-config': 'fyrqo/config',
  'ssr-runtime': '@fyrqo/server/runtime',
}
/** The same for islands (and the DOM runtime the compiler emits). */
export const CLIENT_ENTRIES: Record<string, string> = {
  fyrqo: 'fyrqo',
  'fyrqo-store': 'fyrqo/store',
  'fyrqo-navigation': 'fyrqo/navigation',
  'fyrqo-fmt': 'fyrqo/fmt',
  dom: '@fyrqo/dom',
}

// ---- Narrowing what crosses a worker boundary (structured clones arrive as `unknown`) ----

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null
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
      rawSsr: typeof m.rawSsr === 'string' ? m.rawSsr : '',
      rawDom: typeof m.rawDom === 'string' ? m.rawDom : '',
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

/**
 * A Set-Cookie of the app as the page can set it: script cannot set HttpOnly cookies, nor ones for another domain, so
 * those attributes go (the preview's pages could read such a cookie, which a real server's would not let them).
 */
export function pageCookie(setCookie: string): string {
  return setCookie
    .split(';')
    .filter((part) => !/^\s*(httponly|domain)\b/i.test(part))
    .join(';')
}
