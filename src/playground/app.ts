/**
 * The playground's page side, started by the Playground island on /playground. It owns the example's files; the
 * compiler worker turns them into modules, the server worker runs them with Fyrqo's request handler, and the
 * service worker (sw.ts) brings the preview frame's requests here, which hands each to the server worker with the
 * port to answer on. It also draws the editor, the file bar, the console, the compiled output and the islands.
 */

import type { PlaygroundExample } from '../../scripts/playground-examples.ts'
import { examples } from '../generated/playground.ts'
import { FYRQO_VERSION } from '../generated/version.ts'
import { createEditor, type Editor } from './editor.ts'
import { changedDot, createFileTree } from './file-tree.ts'
import { followRename, moved, removed, renamed, shown } from './files.ts'
import { createLayout, type Tab } from './layout.ts'
import {
  canWriteFolder,
  decodeShared,
  encodeShared,
  projectFiles,
  sizes,
  writeFolder,
  zip,
} from './project.ts'
import {
  type CompiledModule,
  type CompileFailure,
  type Files,
  isLogLine,
  isMessage,
  isPlace,
  isRecord,
  type LogLine,
  type Place,
  PREVIEW,
  pageCookie,
  RUNTIME,
  toFailures,
  toModules,
} from './protocol.ts'
import { createTerminal } from './terminal.ts'

/** How long the playground waits after a keystroke before it compiles again. */
const DEBOUNCE = 300

/** The output side's views. */
type View = 'preview' | 'compiled' | 'islands'
const isView = (v: unknown): v is View => v === 'preview' || v === 'compiled' || v === 'islands'

/** An element of the page by id, of the expected kind. */
function el<T extends Element>(root: ParentNode, id: string, kind: { new (): T; prototype: T }): T {
  const found = root.querySelector(`#${id}`)
  if (!(found instanceof kind)) throw new Error(`playground: #${id} is missing`)
  return found
}
const detailValue = (e: Event): string => {
  const d: unknown = e instanceof CustomEvent ? e.detail : undefined
  const v = typeof d === 'object' && d !== null ? Reflect.get(d, 'value') : undefined
  return typeof v === 'string' ? v : ''
}
const newId = () => Math.random().toString(36).slice(2, 10)

/** The running playground: what stops it, and whether the reader changed the example (leaving loses that). */
export interface Running {
  stop(): void
  dirty(): boolean
}

/** Starts the playground in `root` (#pg). */
export function start(root: HTMLElement): Running {
  const page = root.ownerDocument
  const $ = <T extends Element>(id: string, kind: { new (): T; prototype: T }) => el(page, id, kind)
  const out = $('pg-out', HTMLElement)
  const frame = $('pg-frame', HTMLIFrameElement)
  const urlInput = $('pg-url', HTMLInputElement)
  const routesList = $('pg-routes', HTMLDataListElement)
  const openLink = $('pg-open', HTMLAnchorElement)
  const crumbs = $('pg-crumbs', HTMLOListElement)
  const copyPath = $('pg-copy-path', HTMLElement)
  const overlay = $('pg-overlay', HTMLElement)
  const views = $('pg-views', HTMLElement)
  const statusText = $('pg-status-text', HTMLElement)
  const editorHost = $('pg-editor', HTMLElement)
  const compiledHost = $('pg-compiled', HTMLElement)
  const compiledNote = $('pg-compiled-note', HTMLElement)
  const modeBar = $('pg-mode', HTMLElement)
  const islandsBody = $('pg-islands', HTMLTableSectionElement)
  const buttons = {
    share: $('pg-share', HTMLButtonElement),
    reset: $('pg-reset', HTMLButtonElement),
    zip: $('pg-zip', HTMLButtonElement),
    folder: $('pg-folder', HTMLButtonElement),
    reload: $('pg-reload', HTMLButtonElement),
    place: $('pg-overlay-place', HTMLButtonElement),
  }

  const session = newId()
  const base = `${PREVIEW}/${session}`
  const off: (() => void)[] = []
  const on = (target: EventTarget, type: string, fn: (e: Event) => void) => {
    target.addEventListener(type, fn)
    off.push(() => target.removeEventListener(type, fn))
  }

  // ---- State ----
  let example: PlaygroundExample = examples[0] ?? fail('no examples')
  let files: Files = {}
  /** Folders made in the tree that hold no file yet: shared, zipped and saved like the files. */
  let folders: string[] = []
  let open = ''
  let path = '/'
  let modules: Record<string, CompiledModule> = {}
  let errors: Record<string, CompileFailure> = {}
  let view: View = 'preview'
  let mode: 'dom' | 'ssr' = 'dom'
  let compileId = 0
  let loadId = 0
  /** The routes of the running app, for the terminal's `routes`. */
  let routes: string[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let compiledView: Editor | undefined

  // ---- Terminal ----
  const termToggle = $('pg-term-toggle', HTMLButtonElement)
  const errorBadge = $('pg-term-errors', HTMLElement)
  const warningBadge = $('pg-term-warnings', HTMLElement)
  const tabs = $('pg-tabs', HTMLElement)
  const terminal = createTerminal(
    page,
    {
      list: $('pg-term', HTMLOListElement),
      scroll: $('pg-term-scroll', HTMLElement),
      source: $('pg-term-source', HTMLSelectElement),
      filter: $('pg-term-filter', HTMLInputElement),
      clear: $('pg-term-clear', HTMLButtonElement),
      follow: $('pg-term-follow', HTMLButtonElement),
      prompt: $('pg-term-prompt', HTMLFormElement),
      input: $('pg-term-input', HTMLInputElement),
    },
    {
      goTo: (place) => goTo(place),
      command,
      counted(errors, warnings) {
        errorBadge.hidden = errors === 0
        errorBadge.textContent = String(errors)
        errorBadge.setAttribute('aria-label', `${errors} error${errors === 1 ? '' : 's'}`)
        warningBadge.hidden = warnings === 0
        warningBadge.textContent = String(warnings)
        warningBadge.setAttribute('aria-label', `${warnings} warning${warnings === 1 ? '' : 's'}`)
        tabs
          .querySelector('pm-segment[value="terminal"]')
          ?.replaceChildren(errors ? `Terminal (${errors})` : 'Terminal')
      },
    },
  )
  off.push(() => terminal.destroy())
  function log(line: LogLine) {
    terminal.log(line)
  }
  /** The status line under the regions: what the compiler and the server last did. */
  const status = (text: string) => {
    statusText.textContent = text
  }
  /** The terminal's commands that need the playground: routes, curl, open. */
  async function command(name: string, arg: string): Promise<boolean> {
    if (name === 'routes') {
      terminal.say(routes.length ? routes.join('\n') : 'No pages: the app did not start.')
      return true
    }
    if (name === 'open') {
      navigate(arg || '/')
      if (layout.narrow) layout.show('preview')
      return true
    }
    if (name !== 'curl') return false
    const headOnly = /(^|\s)-I(\s|$)/.test(arg)
    const target = arg.replace(/(^|\s)-I(\s|$)/, ' ').trim() || '/'
    const fetcher = frame.contentWindow?.fetch
    if (!fetcher) {
      terminal.say('The preview is not running.', 'warn')
      return true
    }
    // From the preview's page, so the request goes through its service worker to the app, as the page's own would.
    try {
      const res = await fetcher(base + (target.startsWith('/') ? target : `/${target}`), {
        redirect: 'manual',
        headers: { accept: 'application/json, text/html;q=0.9, */*;q=0.8' },
      })
      if (res.type === 'opaqueredirect') {
        terminal.say(
          'A redirect (the browser does not show where to from here: open the path to follow it).',
        )
        return true
      }
      const head = [`HTTP ${res.status} ${res.statusText}`]
      for (const [k, v] of res.headers) head.push(`${k}: ${v}`)
      terminal.say(head.join('\n'), res.status >= 400 ? 'warn' : 'log')
      if (!headOnly) {
        const text = await res.text()
        terminal.say(
          text.length > 4000 ? `${text.slice(0, 4000)}\n… (${text.length} characters)` : text,
        )
      }
    } catch (e) {
      terminal.say(`curl: ${String(e)}`, 'error')
    }
    return true
  }

  // ---- Workers ----
  const compiler = new Worker(`${RUNTIME}/compiler.js`, { type: 'module', name: 'fyrqo-compiler' })
  const server = new Worker(`${RUNTIME}/server/server-worker.js`, {
    type: 'module',
    name: 'fyrqo-server',
  })
  off.push(
    () => compiler.terminate(),
    () => server.terminate(),
  )

  let compilerReady = false
  let serverReady = false
  on(compiler, 'message', (e) => {
    const d: unknown = e instanceof MessageEvent ? e.data : undefined
    if (!isMessage(d)) return
    if (d.type === 'ready') {
      compilerReady = true
      if (typeof d.error === 'string')
        log({
          source: 'compiler',
          level: 'error',
          text: `The compiler could not start: ${d.error}`,
        })
      run()
    } else if (d.type === 'compiled' && d.id === compileId) compiled(d)
  })
  on(compiler, 'error', (e) =>
    log({
      source: 'compiler',
      level: 'error',
      text: `The compiler failed: ${e instanceof ErrorEvent ? e.message : 'unknown error'}`,
    }),
  )
  on(server, 'message', (e) => {
    const d: unknown = e instanceof MessageEvent ? e.data : undefined
    if (!isMessage(d)) return
    if (d.type === 'ready') {
      serverReady = true
      run()
    } else if (d.type === 'log' && isLogLine(d.line)) log(d.line)
    else if (d.type === 'cookies' && Array.isArray(d.cookies)) {
      for (const c of d.cookies) {
        if (typeof c === 'string') page.cookie = pageCookie(c)
      }
    } else if (d.type === 'loaded' && d.id === loadId) loaded(d)
  })
  on(server, 'error', (e) =>
    log({
      source: 'server',
      level: 'error',
      text: `The server failed: ${e instanceof ErrorEvent ? e.message : 'unknown error'}`,
    }),
  )

  // ---- The service worker: requests of the preview come here, and go on to the server worker with their port ----
  const sw = navigator.serviceWorker
  let swReady: Promise<unknown> = Promise.resolve()
  if (sw) {
    swReady = sw
      .register('/playground/sw.js', { scope: `${PREVIEW}/` })
      .then(async (r) => {
        const worker = r.installing ?? r.waiting ?? r.active
        if (worker && worker.state !== 'activated')
          await new Promise<void>((resolve) =>
            worker.addEventListener('statechange', () => worker.state === 'activated' && resolve()),
          )
      })
      .catch((e: unknown) =>
        log({
          source: 'browser',
          level: 'error',
          text: `The preview's service worker could not start: ${String(e)}`,
        }),
      )
    on(sw, 'message', (e) => {
      const d: unknown = e instanceof MessageEvent ? e.data : undefined
      if (!isMessage(d) || d.type !== 'preview-request' || d.session !== session) return
      const port = e instanceof MessageEvent ? e.ports[0] : undefined
      if (!port || !isRecord(d.request) || !Array.isArray(d.request.headers)) return
      // A service worker never sees cookies; the page does (the example's own, set with path=/ by its scripts).
      if (page.cookie) d.request.headers.push(['cookie', page.cookie])
      server.postMessage({ type: 'request', request: d.request }, [port])
    })
    sw.startMessages()
  } else
    log({
      source: 'browser',
      level: 'error',
      text: 'This browser has no service workers, which the preview needs.',
    })

  // ---- Logs of the preview page ----
  on(window, 'message', (e) => {
    if (
      !(e instanceof MessageEvent) ||
      e.origin !== location.origin ||
      e.source !== frame.contentWindow
    )
      return
    const d: unknown = e.data
    if (!isMessage(d)) return
    if (d.type === 'preview-location' && typeof d.href === 'string') {
      const u = new URL(d.href)
      if (u.pathname.startsWith(base)) showPath(u.pathname.slice(base.length) + u.search || '/')
    } else if (d.type === 'preview-log') {
      const level =
        d.level === 'warn' || d.level === 'error' || d.level === 'info' || d.level === 'debug'
          ? d.level
          : 'log'
      const place = browserPlace(d.url, d.line, d.column)
      log({ source: 'browser', level, text: String(d.text ?? ''), ...(place ? { place } : {}) })
      if (level === 'error' && /Uncaught|Unhandled|Error/.test(String(d.text)))
        showOverlay('Error in the browser', String(d.text ?? ''), place)
    }
  })
  /** An error's place in a module the preview loaded from /_app/<file>. */
  function browserPlace(url: unknown, line: unknown, column: unknown): Place | undefined {
    if (typeof url !== 'string' || typeof line !== 'number') return undefined
    const { pathname } = new URL(url)
    const at = pathname.indexOf('/_app/')
    if (at < 0) return undefined
    const file = decodeURIComponent(pathname.slice(at + '/_app/'.length))
    return file in files
      ? { file, line, column: typeof column === 'number' ? column : 1, compiled: 'dom' }
      : undefined
  }

  // ---- Editor ----
  const editor = createEditor(editorHost, {
    label: 'Code',
    onChange(file, doc) {
      if (file !== open) return
      files[file] = doc
      markChanged()
      schedule()
    },
  })
  off.push(() => editor.destroy())
  editorHost.dataset.state = 'ready'

  // ---- Running ----
  function schedule() {
    clearTimeout(timer)
    timer = setTimeout(run, DEBOUNCE)
  }
  function run() {
    if (!compilerReady || !serverReady) return
    compileId++
    compiler.postMessage({ type: 'compile', id: compileId, files })
  }
  function compiled(d: Record<string, unknown>) {
    const next = isRecord(d.modules) ? toModules(d.modules) : {}
    errors = isRecord(d.errors) ? toFailures(d.errors) : {}
    const failed = Object.entries(errors)
    const ms = typeof d.ms === 'number' ? Math.round(d.ms) : 0
    if (failed.length) {
      // The preview keeps its last good page: the app is not reloaded until the files compile again.
      for (const [file, f] of failed)
        log({
          source: 'compiler',
          level: 'error',
          text: `${file}: ${f.message}`,
          ...(f.place ? { place: f.place } : {}),
        })
      const [file, f] = failed[0] ?? ['', { message: '' }]
      showOverlay(`Could not compile ${file}`, f.message, f.place)
      status(`${failed.length} file${failed.length > 1 ? 's' : ''} failed to compile`)
      return
    }
    modules = next
    renderCompiled()
    void renderIslands()
    const count = Object.keys(modules).length
    log({
      source: 'compiler',
      level: 'info',
      text: `Compiled ${count} file${count === 1 ? '' : 's'} in ${ms} ms`,
    })
    status(`Compiled ${count} file${count === 1 ? '' : 's'} in ${ms} ms`)
    loadId++
    const islands: Record<string, string> = {}
    for (const [file, m] of Object.entries(modules))
      if (m.islands.length) islands[file] = `${base}/_app/${file}`
    const styles: Record<string, string> = {}
    for (const [file, text] of Object.entries(files)) if (file.endsWith('.css')) styles[file] = text
    server.postMessage({
      type: 'load',
      id: loadId,
      modules,
      islands,
      styles,
      base,
      origin: location.origin,
    })
  }
  function loaded(d: Record<string, unknown>) {
    routes = Array.isArray(d.routes)
      ? d.routes.filter((r): r is string => typeof r === 'string')
      : []
    routesList.replaceChildren(
      ...routes.map((r) => Object.assign(page.createElement('option'), { value: r })),
    )
    const error: unknown = d.error
    if (isRecord(error) && typeof error.message === 'string') {
      const place = isPlace(error.place) ? error.place : undefined
      log({ source: 'server', level: 'error', text: error.message, ...(place ? { place } : {}) })
      showOverlay('The app could not start', error.message, place)
      status('The app could not start')
      return
    }
    hideOverlay()
    void swReady.then(() => navigate(path))
  }

  // ---- Preview ----
  function navigate(to: string) {
    path = to.startsWith('/') ? to : `/${to}`
    showPath(path)
    frame.src = base + path
  }
  function showPath(p: string) {
    path = p
    if (page.activeElement !== urlInput) urlInput.value = p
    openLink.href = base + p
  }
  on($('pg-address', HTMLFormElement), 'submit', (e) => {
    e.preventDefault()
    navigate(urlInput.value.trim() || '/')
  })
  on(urlInput, 'change', () => navigate(urlInput.value.trim() || '/'))
  on(buttons.reload, 'click', () => navigate(path))
  // A frame that loads a page outside the preview (an address typed without the app, a link out) is not followed.
  on(frame, 'load', () => {
    try {
      const href = frame.contentWindow?.location.href
      if (href) {
        const u = new URL(href)
        if (u.pathname.startsWith(base)) showPath(u.pathname.slice(base.length) + u.search || '/')
      }
    } catch {
      // Another origin: the reader followed a link out of the app.
    }
  })

  // ---- Overlay: a compile or runtime error, over the preview, pointing at the file and line ----
  let overlayPlace: Place | undefined
  function showOverlay(title: string, text: string, place?: Place) {
    overlayPlace = place
    $('pg-overlay-title', HTMLElement).textContent = title
    $('pg-overlay-text', HTMLElement).textContent = text.split('\n').slice(0, 8).join('\n')
    buttons.place.hidden = !place
    buttons.place.textContent = place
      ? `${place.file}:${place.line}:${place.column}${place.compiled ? ` (compiled, ${place.compiled.toUpperCase()})` : ''}`
      : ''
    overlay.hidden = false
  }
  function hideOverlay() {
    overlay.hidden = true
  }
  on(buttons.place, 'click', () => overlayPlace && goTo(overlayPlace))
  /** Opens a place: a source line in the editor, a compiled one in the Compiled view. */
  function goTo(place: Place) {
    if (!(place.file in files)) return
    openFile(place.file)
    if (place.compiled) {
      mode = place.compiled
      modeBar.setAttribute('value', mode)
      showView('compiled')
      if (layout.narrow) layout.show('preview')
      renderCompiled()
      compiledView?.reveal(place.line, place.column)
    } else {
      if (layout.narrow) layout.show('code')
      editor.reveal(place.line, place.column)
    }
  }

  // ---- Compiled and islands ----
  function renderCompiled() {
    if (view !== 'compiled') return
    const m = modules[open]
    const text = !m
      ? errors[open]
        ? `// ${errors[open]?.message ?? ''}`
        : `// ${open} is not a script: nothing to compile.`
      : mode === 'dom'
        ? m.dom
        : m.ssr
    compiledNote.textContent = !m
      ? ''
      : m.islands.length
        ? `Islands here: ${m.islands.join(', ')}`
        : mode === 'dom'
          ? 'No island in this file: the browser never loads it.'
          : ''
    compiledView ??= createEditor(compiledHost, {
      label: 'Compiled code',
      readOnly: true,
      onChange() {},
    })
    compiledView.open(`${open}.${mode}.js`, text)
  }
  async function renderIslands() {
    const rows: HTMLTableRowElement[] = []
    for (const [file, m] of Object.entries(modules)) {
      if (!m.islands.length) continue
      const size = await sizes(m.dom)
      for (const name of m.islands) {
        const row = page.createElement('tr')
        const cells = [
          name,
          file,
          `${(size.raw / 1024).toFixed(2)} KB`,
          `${(size.gzip / 1024).toFixed(2)} KB`,
        ]
        for (const [i, c] of cells.entries()) {
          const cell = page.createElement(i === 0 ? 'th' : 'td')
          if (i === 0) cell.scope = 'row'
          cell.textContent = c
          if (i === 1) cell.className = 'pm-font-mono'
          row.append(cell)
        }
        rows.push(row)
      }
    }
    if (!rows.length) {
      const row = page.createElement('tr')
      const cell = page.createElement('td')
      cell.colSpan = 4
      cell.className = 'pm-muted'
      cell.textContent = 'No islands: every page of this example is HTML only, with no JavaScript.'
      row.append(cell)
      rows.push(row)
    }
    islandsBody.replaceChildren(...rows)
  }

  // ---- Files: the tree in the side navigation, and the open file's path above the editor ----
  const modified = (file: string) => example.files[file] !== files[file]
  const tree = createFileTree(
    $('pg-tree-region', HTMLElement),
    $('pg-file-menu', HTMLElement),
    $('pg-confirm', HTMLDialogElement),
    {
      files: () => files,
      folders: () => folders,
      open: () => open,
      modified,
      openFile(file) {
        openFile(file)
        if (layout.narrow) layout.show('code')
      },
      create(file, folder, text) {
        if (folder) folders = [...folders, file]
        else {
          files[file] = text ?? ''
          folders = folders.filter((d) => !file.startsWith(`${d}/`))
          openFile(file)
          schedule()
        }
      },
      rename(from, to) {
        const next = renamed(files, folders, from, to)
        files = next.files
        folders = next.folders
        const followed = followRename(path, from, to)
        if (followed) path = followed
        openFile(moved(open, from, to) ?? open)
        schedule()
      },
      remove(target) {
        const next = removed(files, folders, target)
        files = next.files
        folders = next.folders
        if (!(open in files)) openFile(Object.keys(files).sort(fileOrder)[0] ?? '')
        schedule()
      },
    },
  )
  off.push(() => tree.destroy())
  let openChanged = false
  /** The open file's path, its parts as a breadcrumb, with a dot when it differs from the example's. */
  function showCrumbs() {
    const parts = shown(open).split('/')
    crumbs.replaceChildren(
      ...parts.map((part, i) => {
        const li = page.createElement('li')
        const span = page.createElement('span')
        span.className = 'pm-breadcrumb-link'
        span.textContent = part
        if (i === parts.length - 1) span.setAttribute('aria-current', 'page')
        li.append(span)
        return li
      }),
    )
    copyPath.setAttribute('value', open)
    openChanged = modified(open)
    crumbs.parentElement?.querySelector('[data-changed]')?.remove()
    if (openChanged) crumbs.after(changedDot(page))
  }
  /** An edit: the dots follow when the open file starts or stops differing from the example's. */
  function markChanged() {
    if (modified(open) === openChanged) return
    showCrumbs()
    tree.render()
  }
  function openFile(file: string) {
    if (!(file in files)) return
    open = file
    editor.open(file, files[file] ?? '')
    showCrumbs()
    tree.render()
    renderCompiled()
  }

  // ---- Examples ----
  function load(
    next: PlaygroundExample,
    from?: { files: Files; folders?: string[]; open: string },
  ) {
    example = next
    files = { ...(from?.files ?? next.files) }
    folders = [...(from?.folders ?? [])]
    path = next.path
    $('pg-title', HTMLElement).textContent = next.title
    const description = $('pg-description', HTMLElement)
    const doc = $('pg-doc', HTMLAnchorElement)
    doc.href = next.doc
    description.replaceChildren(`${next.description} `, doc)
    for (const a of root.querySelectorAll<HTMLAnchorElement>('a[data-example]'))
      if (a.dataset.example === next.id) {
        a.setAttribute('aria-current', 'page')
        // The example's files open under it in the list; the one before folds away.
        tree.placeUnder(a.parentElement ?? a)
      } else a.removeAttribute('aria-current')
    terminal.clear()
    hideOverlay()
    openFile(
      from && from.open in files
        ? from.open
        : next.open in files
          ? next.open
          : (Object.keys(files)[0] ?? ''),
    )
    showPath(path)
    run()
  }
  const byId = (id: string | null) => examples.find((e) => e.id === id)
  on(root, 'click', (e) => {
    const a = e.target instanceof Element ? e.target.closest('a[data-example]') : null
    if (
      !(a instanceof HTMLAnchorElement) ||
      !(e instanceof MouseEvent) ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey
    )
      return
    const next = byId(a.dataset.example ?? null)
    if (!next) return
    e.preventDefault()
    if (dirty() && !confirm('Leave your changes to this example?')) return
    history.pushState(null, '', `/playground?example=${next.id}`)
    address = location.search + location.hash
    load(next)
    if (layout.narrow) layout.show('preview')
  })
  // Back and forward between examples. A popstate that keeps the address (the router's history entry for an open
  // menu or dialog, which Back closes) is not one: the example stays as it is.
  let address = ''
  on(window, 'popstate', () => {
    if (location.search + location.hash !== address) void fromAddress()
  })
  const dirty = () =>
    folders.length > 0 ||
    Object.keys(files).length !== Object.keys(example.files).length ||
    Object.entries(files).some(([f, t]) => example.files[f] !== t)

  /** The example the address names: a shared one in the hash, or ?example=. */
  async function fromAddress() {
    address = location.search + location.hash
    const shared = await decodeShared(location.hash)
    if (shared) {
      load(byId(shared.example) ?? example, shared)
      return
    }
    const id = new URLSearchParams(location.search).get('example')
    load(byId(id) ?? example)
  }

  // ---- Toolbar ----
  on(buttons.share, 'click', async () => {
    const hash = await encodeShared({ example: example.id, files, folders, open })
    const url = `${location.origin}/playground?example=${example.id}#${hash}`
    history.replaceState(history.state, '', url)
    address = location.search + location.hash
    try {
      await navigator.clipboard.writeText(url)
      flash(buttons.share, 'Link copied')
    } catch {
      flash(buttons.share, 'Link in the address bar')
    }
  })
  on(buttons.reset, 'click', () => {
    if (dirty() && !confirm(`Put ${example.title} back as it was? Your changes are lost.`)) return
    history.replaceState(history.state, '', `/playground?example=${example.id}`)
    address = location.search + location.hash
    load(example)
  })
  on(buttons.zip, 'click', () => {
    const a = page.createElement('a')
    a.href = URL.createObjectURL(
      zip(
        `fyrqo-${example.id}`,
        projectFiles(`fyrqo-${example.id}`, files, FYRQO_VERSION),
        folders,
      ),
    )
    a.download = `fyrqo-${example.id}.zip`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  })
  buttons.folder.hidden = !canWriteFolder()
  on(buttons.folder, 'click', async () => {
    if (
      await writeFolder(
        `fyrqo-${example.id}`,
        projectFiles(`fyrqo-${example.id}`, files, FYRQO_VERSION),
        folders,
      )
    )
      flash(buttons.folder, 'Saved')
  })
  /** A button's label for a moment, then its own again. */
  function flash(button: HTMLButtonElement, text: string) {
    const label = [...button.childNodes].find(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
    )
    if (!label) return
    const own = label.textContent
    label.textContent = ` ${text}`
    setTimeout(() => {
      label.textContent = own
    }, 1600)
  }

  // ---- Regions: split views on a wide screen, tabs of one column on a phone ----
  const layout = createLayout(
    {
      side: $('pg-side-split', HTMLElement),
      term: $('pg-term-split', HTMLElement),
      split: $('pg-split', HTMLElement),
      tabs,
      status: $('pg-status', HTMLElement),
      toggle: termToggle,
      close: $('pg-term-close', HTMLButtonElement),
    },
    (tab: Tab) => {
      if (tab === 'preview' && view === 'compiled') renderCompiled()
    },
  )
  off.push(() => layout.destroy())
  /** Shows one of the output side's views. */
  function showView(next: View) {
    view = next
    for (const panel of out.querySelectorAll<HTMLElement>('[data-view]'))
      panel.hidden = panel.dataset.view !== next
    views.setAttribute('value', next)
    if (next === 'compiled') renderCompiled()
  }
  on(views, 'pm-change', (e) => {
    const v = detailValue(e)
    if (isView(v)) showView(v)
  })
  on(modeBar, 'pm-change', (e) => {
    const v = detailValue(e)
    if (v === 'dom' || v === 'ssr') {
      mode = v
      renderCompiled()
    }
  })

  // ---- The way back: to the page the reader came from on this site, else home ----
  backTo($('pg-exit', HTMLAnchorElement))
  const unload = (e: Event) => {
    if (dirty()) e.preventDefault()
  }
  on(window, 'beforeunload', unload)

  // ---- Go ----
  showView(view)
  for (const b of Object.values(buttons))
    if (b instanceof HTMLButtonElement && b !== buttons.folder) b.disabled = false
  void fromAddress()
  return {
    stop() {
      clearTimeout(timer)
      for (const f of off.splice(0)) f()
      compiledView?.destroy()
    },
    dirty,
  }
}

/**
 * Points the back link at the page the reader came from: the latest entry of this tab's history on this site that is
 * not the playground (the Navigation API knows them, client navigations included), else the referrer when it is this
 * site, else home.
 */
function backTo(link: HTMLAnchorElement) {
  const here = (u: URL) => u.origin === location.origin && !u.pathname.startsWith('/playground')
  const nav: unknown = Reflect.get(window, 'navigation')
  const entries: unknown = isRecord(nav) && typeof nav.entries === 'function' ? nav.entries() : []
  const current: unknown = isRecord(nav) ? nav.currentEntry : undefined
  const at = isRecord(current) && typeof current.index === 'number' ? current.index : -1
  if (Array.isArray(entries))
    for (let i = Math.min(at, entries.length) - 1; i >= 0; i--) {
      const entry: unknown = entries[i]
      const url = isRecord(entry) && typeof entry.url === 'string' ? new URL(entry.url) : undefined
      if (url && here(url)) {
        link.href = url.pathname + url.search + url.hash
        return
      }
    }
  const from = referrerPath()
  if (from) link.href = from
}
/** The referrer's path, when it is a page of this site other than the playground. */
function referrerPath(): string {
  try {
    const u = new URL(document.referrer)
    return u.origin === location.origin && !u.pathname.startsWith('/playground')
      ? u.pathname + u.search + u.hash
      : ''
  } catch {
    return ''
  }
}

/** Routes first, then the rest, each by path: the order a reader looks for them in. */
function fileOrder(a: string, b: string): number {
  const rank = (f: string) => (f.startsWith('src/routes/') ? 0 : f.startsWith('src/') ? 1 : 2)
  return rank(a) - rank(b) || a.localeCompare(b)
}

function fail(message: string): never {
  throw new Error(`playground: ${message}`)
}
