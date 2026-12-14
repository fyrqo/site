/**
 * The playground's compiler: Fyrqo's own compiler (the published package's `src/compiler`), run in a worker on
 * oxc-parser's WebAssembly build. Each file of the example is compiled the two ways a build compiles it, for the
 * server (SSR, strings) and for the browser (DOM templates and bindings), then its types are stripped so the browser
 * can run it, and the imports of each output are listed for the runner to point at the right modules.
 */
import { CompileError, compile } from 'fyrqo-src/compiler/transform.ts'
import { parseSync } from 'oxc-parser'
import { stripTypes } from '../../scripts/strip-types.ts'
import {
  type CompiledModule,
  type CompileFailure,
  type CompileResponse,
  type Files,
  isMessage,
  type Specifier,
} from './protocol.ts'

/** Files the compiler turns into DOM or SSR code; the other scripts only lose their types. */
const COMPONENT = /\.[jt]sx$/
const SCRIPT = /\.[cm]?[jt]sx?$/

/** 1-based line and column of an offset. */
function lineColumn(source: string, offset: number): { line: number; column: number } {
  const before = source.slice(0, Math.max(0, offset))
  const lines = before.split('\n')
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 }
}

/** Where the parser found the first error of a file, if it did. */
function parseFailure(file: string, source: string): CompileFailure | undefined {
  const parsed = parseSync(file, source, { lang: file.endsWith('x') ? 'tsx' : 'ts' })
  const first = parsed.errors.find((e) => e.severity === 'Error')
  if (!first) return undefined
  const start = first.labels[0]?.start ?? 0
  return { message: first.message, place: { file, ...lineColumn(source, start) } }
}

/** The import and export-from specifiers of emitted JavaScript, and `import('…')` with a literal. */
export function importsOf(code: string): Specifier[] {
  const { module } = parseSync('out.js', code, { lang: 'js', sourceType: 'module' })
  const found: Specifier[] = []
  const add = (r: { value: string; start: number; end: number } | null | undefined) => {
    // The span includes the quotes.
    if (r) found.push({ value: r.value, start: r.start + 1, end: r.end - 1 })
  }
  for (const i of module.staticImports) add(i.moduleRequest)
  for (const e of module.staticExports) for (const entry of e.entries) add(entry.moduleRequest)
  for (const d of module.dynamicImports) {
    const text = code.slice(d.moduleRequest.start, d.moduleRequest.end)
    if (/^(['"]).*\1$/.test(text))
      found.push({
        value: text.slice(1, -1),
        start: d.moduleRequest.start + 1,
        end: d.moduleRequest.end - 1,
      })
  }
  // Two entries of one `export { a, b } from 'x'` name the same span.
  const seen = new Set<number>()
  return found
    .filter((s) => !seen.has(s.start) && seen.add(s.start))
    .sort((a, b) => a.start - b.start)
}

/** One file, both ways. */
function compileFile(file: string, source: string): CompiledModule {
  if (!COMPONENT.test(file)) {
    const js = /\.[cm]?js$/.test(file) ? source : stripTypes(source, 'module.ts')
    const imports = importsOf(js)
    return {
      ssr: js,
      dom: js,
      ssrImports: imports,
      domImports: imports,
      islands: [],
      rawSsr: source,
      rawDom: source,
    }
  }
  const ssr = compile(source, file, { mode: 'ssr', id: file })
  const dom = compile(source, file, { mode: 'dom', id: file })
  const ssrJs = stripTypes(ssr.code, 'module.ts')
  const domJs = stripTypes(dom.code, 'module.ts')
  return {
    ssr: ssrJs,
    dom: domJs,
    ssrImports: importsOf(ssrJs),
    domImports: importsOf(domJs),
    islands: dom.islands,
    rawSsr: ssr.code,
    rawDom: dom.code,
  }
}

/** Compiles every script of the example. A file that fails is reported and left out; the rest still compile. */
export function compileFiles(files: Files): Pick<CompileResponse, 'modules' | 'errors'> {
  const modules: Record<string, CompiledModule> = {}
  const errors: Record<string, CompileFailure> = {}
  for (const [file, source] of Object.entries(files)) {
    if (!SCRIPT.test(file) || file.endsWith('.d.ts')) continue
    try {
      modules[file] = compileFile(file, source)
    } catch (e) {
      const message = e instanceof Error ? e.message.replace(`${file}: `, '') : String(e)
      const place = parseFailure(file, source)?.place
      errors[file] = place
        ? { message, place }
        : { message: e instanceof CompileError ? message : `Could not compile: ${message}` }
    }
  }
  return { modules, errors }
}

// As a worker: one request at a time, answered by id.
// (Imported elsewhere, by a test, it only exports.)
if (typeof Reflect.get(globalThis, 'WorkerGlobalScope') === 'function') {
  globalThis.addEventListener('message', (event) => {
    const data: unknown = event instanceof MessageEvent ? event.data : undefined
    if (!isMessage(data) || data.type !== 'compile') return
    const id = typeof data.id === 'number' ? data.id : 0
    const files: Files = {}
    if (typeof data.files === 'object' && data.files !== null)
      for (const [k, v] of Object.entries(data.files)) if (typeof v === 'string') files[k] = v
    const t0 = performance.now()
    const result = compileFiles(files)
    const response: CompileResponse = {
      type: 'compiled',
      id,
      ...result,
      ms: performance.now() - t0,
    }
    globalThis.postMessage(response)
  })
  globalThis.postMessage({ type: 'ready' })
}
