/**
 * Build the playground under public/playground/. A different build gets its own entry directory.
 * Their imports have content hashes and stay cacheable in rt/.
 *
 * - `rt/<build>/compiler.js` runs the installed compiler on oxc-parser's WebAssembly in a worker.
 * - `rt/<build>/server/` contains the preview worker, request handler and SSR runtime.
 * - `rt/<build>/client/` contains the DOM runtime, router and console bridge.
 * - `rt/<build>/shared/` contains modules both sides can import.
 * - `rt/<build>/playground.js` loads the editor (CodeMirror 6) on /playground.
 * - `rt/<build>/host.js` runs in the preview's host frame, `host.html`.
 * - `sw.js` serves the preview at /playground/preview/.
 *
 * None of it is part of the site's own client build: the site's budget (fyrqo.config.ts) is unchanged, and this one
 * is checked here, PLAYGROUND_BUDGET_KB.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, join } from 'node:path'
import { brotliCompressSync } from 'node:zlib'
import type { BunPlugin } from 'bun'
import { RUNTIME, RUNTIME_ENTRIES, RUNTIME_ROOT } from '../src/playground/protocol.ts'

const root = join(import.meta.dir, '..')
const fyrqoSrc = join(root, 'node_modules/fyrqo/src')
const scratch = join(root, '.fyrqo/playground')
const staged = join(scratch, 'public')
const out = join(staged, 'playground')
const rt = join(staged, RUNTIME)

/**
 * What /playground loads at most (brotli KB, every script in rt/ and sw.js; the parser's WebAssembly is counted on
 * its own). The playground compiles and runs Fyrqo apps in the page: the page side with the editor (CodeMirror and
 * its TypeScript grammar), the compiler with the parser's glue, and the server and browser runtimes. It loads on
 * /playground alone; no other page's JavaScript grows. The build prints what it measured.
 *
 * Raised from 275 to 285 with the preview's isolation: its host page (2.2), Prismora's confirm dialog and toasts in
 * place of the browser's confirm and hand-made labels (6.5), and the session's cookie jar, link keeping and checks
 * of shared links (3.9). Measured: 268.6 before, 281.2 with them.
 *
 * Raised from 285 to 335 with Fyrqo 0.11.0, whose entries the playground bundles whole (an example may import any
 * export): the server runtime 37.0 → 73.1 (body codecs by Content-Type and Accept, sessions and the security
 * defaults, RFCs 0018 and 0031) and the browser entries 16.7 → 26.0 (the store's RFC 0016 features: 2.7 → 11.0).
 * The page side and the compiler are unchanged (227.9). Measured: 282.6 on 0.10.0, 328.0 on 0.11.0.
 *
 * Raised from 335 to 360 with Fyrqo 0.23.0: the runtimes 99.4 → 113.9 (the state of islands and lists, access rules,
 * schemas, cached pages and sessions) and the compiler 71.9 → 80.9 (it follows what a page's code changes across
 * files, so that a page's own file holds only its islands). Measured: 332.4 on 0.22.0, 356.2 on 0.23.0.
 *
 * Raised from 360 to 378 with Fyrqo 0.24.0: the runtimes 115.8 → 130.8 (sessions, channels, stores, the client router
 * and the generated client types, each for repairs) and the compiler 80.8 → 82.6 (plural forms, nesting that HTML
 * does not allow). Measured: 359.2 on 0.23.1, 376.1 on 0.24.0.
 *
 * Raised from 378 to 386 with Fyrqo 0.25.0: the server's part of the runtimes is 5.6 larger (RFC 0045: ending sessions
 * and connections, limits, `fetchPublic`), the compiler 0.2. Measured: 377.5 on 0.24.1, 383.3 on 0.25.0.
 *
 * Raised from 386 to 394 with Fyrqo 0.33.0: the server's part of the runtimes is 4.9 larger (a route's steps are worked
 * out once and an answer takes no turn that it does not need, which made the server up to twice as fast), the compiler
 * 0.5. Measured: 386.1 on 0.32.0, 391.5 on 0.33.0.
 *
 * Raised from 394 to 397 with Fyrqo 0.38.0: 391.5 had grown to 393.6 by 0.37.0, and the rounding of one more tenth met
 * the limit. No single part grew. Measured: 393.6 on 0.37.0, 394.0 on 0.38.0.
 */
export const PLAYGROUND_BUDGET_KB = 397
/**
 * oxc-parser's WebAssembly parser (brotli KB), fetched by the compiler worker.
 *
 * Raised from 420 to 432 with Fyrqo 0.31.0, whose parser is 0.164.0. Measured: 406.8 for 0.163.0, 428.8 for 0.164.0.
 * Raised to 437 with Fyrqo 0.36.0, whose parser is 0.165.1. Measured: 433.3.
 */
export const PARSER_WASM_BUDGET_KB = 437

/** `fyrqo-src/<path>`: the installed package's sources, which the site imports for what has no public entry. */
const fyrqoSource: BunPlugin = {
  name: 'fyrqo-src',
  setup(build) {
    build.onResolve({ filter: /^fyrqo-src\// }, (args) => ({
      path: join(fyrqoSrc, args.path.slice('fyrqo-src/'.length)),
    }))
  },
}

/** `fyrqo/config` in an example's config: `defineConfig` returns what it is given (the rest needs files). */
const configShim: BunPlugin = {
  name: 'fyrqo-config-shim',
  setup(build) {
    build.onResolve({ filter: /^fyrqo\/config$/ }, () => ({ path: 'config', namespace: 'pg' }))
    build.onLoad({ filter: /^config$/, namespace: 'pg' }, () => ({
      contents: 'export const defineConfig = (config) => config\n',
      loader: 'js',
    }))
  },
}

const define = async (): Promise<Record<string, string>> => {
  const { builtInEnv } = await import(join(fyrqoSrc, 'compiler/env.ts'))
  const d = await import(join(fyrqoSrc, 'config/defaults.ts'))
  return {
    ...builtInEnv(false),
    __FYRQO_PREFERENCES__: JSON.stringify([
      d.PREFERENCES_COOKIE,
      d.PREFERENCES_MAX_AGE,
      d.PREFERENCES_STORAGE_KEY,
    ]),
    // What a build gives `<Image>` with no `images` config: the widths and densities of the defaults, no loader.
    __FYRQO_IMAGES__: JSON.stringify({
      widths: d.IMAGE_WIDTHS,
      densities: d.IMAGE_DENSITIES,
      sizes: d.IMAGE_DEFAULT_SIZES,
      sizesAuto: d.IMAGE_SIZES_AUTO,
      autoPriority: d.IMAGE_AUTO_PRIORITY === 'first',
      priorityMinWidth: d.IMAGE_PRIORITY_MIN_WIDTH,
      loader: d.IMAGE_LOADER,
      quality: d.IMAGE_QUALITY_LOADER,
      public: {},
    }),
  }
}

/** One Bun build, failing loudly. */
async function bundle(options: Parameters<typeof Bun.build>[0]): Promise<void> {
  const result = await Bun.build({ ...options, throw: false })
  if (!result.success) throw new Error(result.logs.map(String).join('\n'))
}

/** Entry files that re-export each specifier, written to a scratch directory. */
function entryFiles(dir: string, entries: Record<string, string>): string[] {
  mkdirSync(dir, { recursive: true })
  return Object.entries(entries).map(([name, spec]) => {
    const file = join(dir, `${name}.ts`)
    writeFileSync(file, `export * from ${JSON.stringify(spec)}\n`)
    return file
  })
}

/** The island loader every page with islands inlines, built as `fyrqo build` builds it. */
async function islandLoader(router: boolean, lifecycle: boolean): Promise<string> {
  const result = await Bun.build({
    entrypoints: [join(fyrqoSrc, router ? 'dom/loader-router.ts' : 'dom/loader.ts')],
    target: 'browser',
    format: 'esm',
    minify: true,
    define: { __FYRQO_ISLAND_LIFECYCLE__: String(lifecycle) },
    throw: false,
  })
  if (!result.success) throw new Error(result.logs.map(String).join('\n'))
  return (await result.outputs[0]?.text())?.trim() ?? ''
}

/** The host's page: only the app's frame, filling it. Not a page of the site: no index, no preview image. */
const HOST_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<title>Preview</title>
<link rel="stylesheet" href="${RUNTIME}/host.css">
<script type="module" src="${RUNTIME}/host.js"></script>
</head>
<body><iframe id="app" title="Preview of the example"></iframe></body>
</html>
`

const brotliKb = (file: string): number => brotliCompressSync(readFileSync(file)).byteLength / 1024

export async function buildPlayground(): Promise<{ kb: number; wasmKb: number }> {
  const { frameworkResolver } = await import(join(fyrqoSrc, 'cli/build.ts'))
  const resolver: BunPlugin = frameworkResolver(root)
  const defines = await define()
  rmSync(scratch, { recursive: true, force: true })
  mkdirSync(rt, { recursive: true })
  const common = {
    target: 'browser' as const,
    format: 'esm' as const,
    minify: true,
    define: defines,
  }

  // Shared modules have one URL. The worker and the preview still run in separate realms.
  await bundle({
    ...common,
    root: scratch,
    entrypoints: [
      ...entryFiles(join(scratch, 'shared'), RUNTIME_ENTRIES.shared),
      ...entryFiles(join(scratch, 'server'), {
        ...RUNTIME_ENTRIES.server,
        'server-worker': join(root, 'src/playground/server-worker.ts'),
      }),
      ...entryFiles(join(scratch, 'client'), {
        ...RUNTIME_ENTRIES.client,
        router: '@fyrqo/dom/router',
      }),
    ],
    outdir: join(staged, RUNTIME_ROOT),
    splitting: true,
    naming: { entry: `${basename(rt)}/[dir]/[name].js`, chunk: 'c-[hash].js' },
    define: {
      ...defines,
      __PLAYGROUND_LOADERS__: JSON.stringify({
        document: [await islandLoader(false, false), await islandLoader(false, true)],
        client: [await islandLoader(true, false), await islandLoader(true, true)],
      }),
    },
    plugins: [configShim, fyrqoSource, resolver],
  })
  // The bridge reads document.currentScript before any app module runs. Keep it self-contained.
  await bundle({
    ...common,
    entrypoints: [join(root, 'src/playground/console-bridge.ts')],
    outdir: join(rt, 'client'),
    format: 'iife',
    naming: { entry: '[name].js' },
  })
  // The compiler, its parser's WebAssembly beside it.
  await bundle({
    ...common,
    entrypoints: [join(root, 'src/playground/compiler-worker.ts')],
    outdir: rt,
    naming: { entry: 'compiler.js', asset: '[name].[ext]' },
    plugins: [fyrqoSource],
  })
  // The parser's WebAssembly, which its loader fetches from beside the module (`new URL(…, import.meta.url)`).
  const parser = 'parser.wasm32-wasip1.wasm'
  copyFileSync(
    join(root, 'node_modules/@oxc-parser/binding-wasm32-wasip1', parser),
    join(rt, parser),
  )
  // The page side with the editor, and the service worker.
  await bundle({
    ...common,
    entrypoints: [join(root, 'src/playground/app.ts')],
    outdir: rt,
    naming: { entry: 'playground.js' },
  })
  // The preview's host: a page of its own (on the preview's origin when the site sets one), with the app's frame.
  await bundle({
    ...common,
    entrypoints: [join(root, 'src/playground/host.ts')],
    outdir: rt,
    naming: { entry: 'host.js' },
  })
  writeFileSync(join(out, 'host.html'), HOST_HTML)
  writeFileSync(
    join(rt, 'host.css'),
    'html,body,iframe{display:block;margin:0;border:0;inline-size:100%;block-size:100%;background:Canvas}',
  )
  await bundle({
    ...common,
    entrypoints: [join(root, 'src/playground/sw.ts')],
    outdir: out,
    naming: { entry: 'sw.js' },
  })

  // Budgets: the scripts, and the parser on its own.
  const files = [...new Bun.Glob('**/*.js').scanSync({ cwd: out })].map((f) => join(out, f))
  const kb = files.reduce((sum, f) => sum + brotliKb(f), 0)
  const wasm = [...new Bun.Glob('**/*.wasm').scanSync({ cwd: out })].map((f) => join(out, f))
  const wasmKb = wasm.reduce((sum, f) => sum + brotliKb(f), 0)
  if (kb > PLAYGROUND_BUDGET_KB)
    throw new Error(
      `playground: ${kb.toFixed(1)} KB of scripts > budget ${PLAYGROUND_BUDGET_KB} KB`,
    )
  if (wasmKb > PARSER_WASM_BUDGET_KB)
    throw new Error(
      `playground: parser ${wasmKb.toFixed(1)} KB > budget ${PARSER_WASM_BUDGET_KB} KB`,
    )
  publishPlayground(root, scratch, RUNTIME)
  rmSync(scratch, { recursive: true, force: true })
  return { kb, wasmKb }
}

/** The page may import the editor as soon as its entry changes. Keep serving the last working build until then. */
export function publishPlayground(site: string, work: string, runtime: string): void {
  const current = join(site, 'public/playground')
  const previous = join(work, 'previous')
  const next = join(work, 'public/playground')
  const entry = 'playground-entry.ts'
  writeFileSync(
    join(work, entry),
    `export const PLAYGROUND_ENTRY = ${JSON.stringify(`${runtime}/playground.js`)}\n`,
  )
  if (existsSync(current)) renameSync(current, previous)
  try {
    renameSync(next, current)
    renameSync(join(work, entry), join(site, 'src/generated', entry))
  } catch (error) {
    if (existsSync(current)) renameSync(current, next)
    if (existsSync(previous)) renameSync(previous, current)
    throw error
  }
}

if (import.meta.main) {
  const { kb, wasmKb } = await buildPlayground()
  console.log(`playground: ${kb.toFixed(1)} KB of scripts, parser ${wasmKb.toFixed(1)} KB (brotli)`)
}
