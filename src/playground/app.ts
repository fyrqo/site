/**
 * The playground's page side, started by the Playground island on /playground. It owns the example's files and puts
 * the parts together: the compiler worker turns the files into modules, the preview (preview.ts, with its host on
 * the preview's origin) runs them, the editor, the file tree, the terminal and the output views show them.
 *
 * Code from a shared link is shown, not run: the reader runs it with a button, told where it runs. It never runs on
 * the site's own origin when the preview has one apart, also when this browser or network blocks that one.
 */
import { confirm } from '@prismora/elements/confirm'
import { toast } from '@prismora/elements/toast'
import { examples } from '../generated/playground.ts'
import { FYRQO_VERSION } from '../generated/version.ts'
import { SITE } from '../lib/site.ts'
import { dataOf, detailValue, el, fail, listen } from './dom.ts'
import { createEditor } from './editor.ts'
import { changedDot, createFileTree } from './file-tree.ts'
import { followRename, moved, removed, renamed, shown } from './files.ts'
import { createLayout, type Tab } from './layout.ts'
import { createOutput } from './output.ts'
import { createPreview, type Preview } from './preview.ts'
import {
  canWriteFolder,
  decodeShared,
  encodeShared,
  projectFiles,
  SHARED_MAX_BYTES,
  type SharedRefusal,
  writeFolder,
  zip,
} from './project.ts'
import {
  type CompiledModule,
  type CompileFailure,
  type Files,
  isMessage,
  isRecord,
  type LogLine,
  type Place,
  type PlaygroundExample,
  previewOrigin,
  RUNTIME,
  toFailures,
  toModules,
} from './protocol.ts'
import { createTerminal } from './terminal.ts'

/** How long the playground waits after a keystroke before it compiles again. */
const DEBOUNCE = 300
/** A share link longer than this may be cut by chat and mail apps: the reader is told to download a zip instead. */
const LONG_LINK = 8000
/** How long a download's object URL is kept for the browser to start it. */
const DOWNLOAD_URL_MS = 1000

/** The output side's views. */
type View = 'preview' | 'compiled' | 'islands'
const isView = (v: unknown): v is View => v === 'preview' || v === 'compiled' || v === 'islands'

/** The running playground: what stops it, whether the reader changed the example, and asking before leaving. */
export interface Running {
  stop(): void
  dirty(): boolean
  /** Asks whether to leave with changes (Prismora's dialog); true when there are none. */
  leave(): Promise<boolean>
}

/** Starts the playground in `root` (#pg), its preview on `data-preview-origin` where the page may use it. */
export function start(root: HTMLElement): Running {
  const page = root.ownerDocument
  const $ = <T extends Element>(id: string, kind: { new (): T; prototype: T }) => el(page, id, kind)
  const stop = new AbortController()
  const on = (target: EventTarget, type: string, fn: (e: Event) => void) =>
    listen(stop.signal, target, type, fn)
  const cleanup: (() => void)[] = []
  const apart = previewOrigin(root.dataset.previewOrigin ?? '', location.origin, SITE)

  // ---- State ----
  let example: PlaygroundExample = examples[0] ?? fail('no examples')
  let files: Files = {}
  /** Folders made in the tree that hold no file yet: shared, zipped and saved like the files. */
  let folders: string[] = []
  let open = ''
  let modules: Record<string, CompiledModule> = {}
  let errors: Record<string, CompileFailure> = {}
  let view: View = 'preview'
  let mode: 'dom' | 'ssr' = 'dom'
  let compileId = 0
  /** The routes of the running app, for the terminal's `routes`. */
  let routes: string[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Code from a shared link the reader has not chosen to run: shown, read-only, never compiled. */
  let held = false
  /** The code on screen came in a shared link, run or not. */
  let foreign = false
  /** This browser or network blocks the preview's own origin. */
  let blocked = false

  // ---- Terminal and status ----
  const errorBadge = $('pg-term-errors', HTMLElement)
  const warningBadge = $('pg-term-warnings', HTMLElement)
  const tabs = $('pg-tabs', HTMLElement)
  const statusText = $('pg-status-text', HTMLElement)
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
        const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
        errorBadge.hidden = errors === 0
        errorBadge.textContent = String(errors)
        errorBadge.setAttribute('aria-label', plural(errors, 'error'))
        warningBadge.hidden = warnings === 0
        warningBadge.textContent = String(warnings)
        warningBadge.setAttribute('aria-label', plural(warnings, 'warning'))
        const problems = [
          errors && plural(errors, 'error'),
          warnings && plural(warnings, 'warning'),
        ]
          .filter(Boolean)
          .join(', ')
        tabs
          .querySelector('pm-segment[value="terminal"]')
          ?.replaceChildren(problems ? `Terminal (${problems})` : 'Terminal')
      },
    },
  )
  cleanup.push(() => terminal.destroy())
  const log = (line: LogLine) => terminal.log(line)
  /** The status line under the regions: what the compiler and the server last did, said only when it changes. */
  const status = (text: string) => {
    if (statusText.textContent !== text) statusText.textContent = text
  }

  /** The terminal's commands that need the playground: routes, curl, open. */
  async function command(name: string, arg: string): Promise<boolean> {
    if (name === 'routes') {
      terminal.say(routes.length ? routes.join('\n') : 'No routes: the app did not start.')
      return true
    }
    if (name === 'open') {
      preview.navigate(arg || '/')
      if (layout.narrow) layout.show('preview')
      return true
    }
    if (name !== 'curl') return false
    const words = arg.split(/\s+/).filter(Boolean)
    const flags = words.filter((w) => w.startsWith('-'))
    const unknown = flags.filter((f) => f !== '-I')
    if (unknown.length) {
      terminal.say(`curl: only -I is supported here, not ${unknown.join(' ')}`, 'warn')
      return true
    }
    if (!preview.ready) {
      terminal.say('The preview is not running.', 'warn')
      return true
    }
    const head = flags.includes('-I')
    const target = words.find((w) => !w.startsWith('-')) ?? '/'
    const res = await preview.request(target, head ? 'HEAD' : 'GET')
    const lines = [`HTTP ${res.status} ${res.statusText}`]
    for (const [k, v] of res.headers) lines.push(`${k}: ${v}`)
    terminal.say(lines.join('\n'), res.status >= 400 ? 'warn' : 'log')
    if (!head && res.body)
      terminal.block(
        res.length > res.body.length ? `${res.body}\n… (${res.length} characters)` : res.body,
      )
    return true
  }

  // ---- Compiler ----
  const compiler = new Worker(`${RUNTIME}/compiler.js`, { type: 'module', name: 'fyrqo-compiler' })
  cleanup.push(() => compiler.terminate())
  let compilerReady = false
  let previewReady = false
  on(compiler, 'message', (e) => {
    const d = dataOf(e)
    if (!isMessage(d)) return
    if (d.type === 'ready') {
      compilerReady = true
      run()
    } else if (d.type === 'compiled' && d.id === compileId) compiled(d)
  })
  on(compiler, 'error', (e) => {
    const text = `The compiler could not start: ${e instanceof ErrorEvent ? e.message : 'unknown error'}`
    log({ source: 'compiler', level: 'error', text })
    status(text)
    problem('The compiler could not start', text)
  })

  // ---- Preview ----
  const frame = $('pg-frame', HTMLIFrameElement)
  const waiting = $('pg-wait', HTMLElement)
  const full = $('pg-full', HTMLButtonElement)
  full.hidden = !page.fullscreenEnabled
  on(full, 'click', () => void frame.requestFullscreen())
  /** What fills the preview: the app, a stand-in until its first page is there, or nothing (what is above says why). */
  function fill(what: 'app' | 'wait' | 'nothing') {
    waiting.hidden = what !== 'wait'
    frame.hidden = what !== 'app'
    full.disabled = what !== 'app'
  }
  /** An error over the preview, which keeps the app's last good page. */
  function problem(title: string, text: string, at?: Place) {
    output.showError(title, text, at)
    if (frame.hidden) fill('nothing')
  }
  function startPreview(origin: string): Preview {
    return createPreview(
      {
        frame,
        address: $('pg-address', HTMLFormElement),
        url: $('pg-url', HTMLInputElement),
        routes: $('pg-routes', HTMLDataListElement),
        reload: $('pg-reload', HTMLButtonElement),
        open: $('pg-open', HTMLAnchorElement),
      },
      origin,
      {
        ready() {
          previewReady = true
          run()
        },
        failed(text) {
          blocked = preview.apart
          log({ source: 'browser', level: 'error', text })
          if (blocked && !foreign) {
            runHere()
            return
          }
          status('The preview could not start')
          problem('The preview could not start', blocked ? `${text} ${onlyApart}` : text)
        },
        log,
        browserLog(line, uncaught) {
          // A place in a file of the example (the host can't tell which files there are).
          const place = line.place && line.place.file in files ? line.place : undefined
          log({
            source: line.source,
            level: line.level,
            text: line.text,
            ...(place ? { place } : {}),
          })
          if (uncaught) output.showError('Error in the browser', line.text, place)
        },
        loaded(list, error) {
          routes = list
          if (error) {
            log({
              source: 'server',
              level: 'error',
              text: error.message,
              ...(error.place ? { place: error.place } : {}),
            })
            problem('The app could not start', error.message, error.place)
            status('The app could not start')
            return
          }
          output.hideError()
        },
        shown: () => fill('app'),
      },
    )
  }
  const onlyApart = `Code from a shared link runs only on ${new URL(apart).host}, away from this site.`
  let preview = startPreview(apart)
  /** The examples and the reader's own code run on the site's origin when the preview's own is blocked. */
  function runHere() {
    const path = preview.path
    preview.destroy()
    previewReady = false
    preview = startPreview(location.origin)
    preview.place(path, false)
    terminal.say(`The preview runs on ${location.host} instead.`)
  }
  cleanup.push(() => preview.destroy())

  // ---- Editor ----
  const editorHost = $('pg-editor', HTMLElement)
  const editor = createEditor(editorHost, {
    label: 'Code',
    hint: 'pg-editor-hint',
    onChange(file, doc) {
      if (file !== open || held) return
      files[file] = doc
      markChanged()
      schedule()
    },
  })
  cleanup.push(() => editor.destroy())
  editorHost.dataset.state = 'ready'

  // ---- Running ----
  function schedule() {
    clearTimeout(timer)
    timer = setTimeout(run, DEBOUNCE)
  }
  function run() {
    if (!compilerReady || !previewReady || held) return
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
      problem(`Could not compile ${file}`, f.message, f.place)
      status(`${failed.length} file${failed.length > 1 ? 's' : ''} failed to compile`)
      renderCompiled()
      return
    }
    modules = next
    renderCompiled()
    void output.showIslands(modules)
    const count = Object.keys(modules).length
    const done = `Compiled ${count} file${count === 1 ? '' : 's'} in ${ms} ms`
    log({ source: 'compiler', level: 'info', text: done })
    // The status line is a live region: it says what changed, not each compile's time.
    status(`Compiled ${count} file${count === 1 ? '' : 's'}`)
    if (frame.hidden) fill('wait')
    preview.load(modules, files)
  }

  // ---- Output: the overlay, the Compiled view and the Islands table ----
  const out = $('pg-out', HTMLElement)
  const views = $('pg-views', HTMLElement)
  const modeBar = $('pg-mode', HTMLElement)
  const output = createOutput(
    {
      overlay: $('pg-overlay', HTMLElement),
      overlayTitle: $('pg-overlay-title', HTMLElement),
      overlayText: $('pg-overlay-text', HTMLElement),
      place: $('pg-overlay-place', HTMLButtonElement),
      compiled: $('pg-compiled', HTMLElement),
      compiledNote: $('pg-compiled-note', HTMLElement),
      islands: $('pg-islands', HTMLTableSectionElement),
    },
    (place) => goTo(place),
  )
  cleanup.push(() => output.destroy())
  function renderCompiled() {
    if (view === 'compiled') output.showCompiled(open, mode, modules[open], errors[open])
  }
  /** Opens a place: a source line in the editor, a compiled one in the Compiled view. */
  function goTo(place: Place) {
    if (!(place.file in files)) return
    openFile(place.file)
    if (place.compiled) {
      mode = place.compiled
      modeBar.setAttribute('value', mode)
      showView('compiled')
      if (layout.narrow) layout.show('preview')
      output.revealCompiled(place.line, place.column)
    } else {
      if (layout.narrow) layout.show('code')
      editor.reveal(place.line, place.column)
    }
  }
  /** Shows one of the output side's views. */
  function showView(next: View) {
    view = next
    for (const panel of out.querySelectorAll<HTMLElement>('[data-view]'))
      panel.hidden = panel.dataset.view !== next
    views.setAttribute('value', next)
    renderCompiled()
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

  // ---- Files: the tree in the side navigation, and the open file's path above the editor ----
  const crumbs = $('pg-crumbs', HTMLElement)
  const copyPath = $('pg-copy-path', HTMLElement)
  const modified = (file: string) => example.files[file] !== files[file]
  const tree = createFileTree($('pg-tree-region', HTMLElement), $('pg-file-menu', HTMLElement), {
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
      // The files' undo histories move with them.
      for (const f of Object.keys(files)) {
        const now = moved(f, from, to)
        if (now) editor.rename(f, now)
      }
      const next = renamed(files, folders, from, to)
      files = next.files
      folders = next.folders
      const followed = followRename(preview.path, from, to)
      if (followed) preview.place(followed, false)
      openFile(moved(open, from, to) ?? open)
      schedule()
    },
    remove(target) {
      const next = removed(files, folders, target)
      files = next.files
      folders = next.folders
      editor.forget(target)
      if (!(open in files)) openFile(Object.keys(files).sort(fileOrder)[0] ?? '')
      schedule()
    },
  })
  cleanup.push(() => tree.destroy())
  let openChanged = false
  /** The open file's path, as text, with a dot when it differs from the example's. */
  function showPathOfFile() {
    crumbs.textContent = shown(open).split('/').join(' › ')
    copyPath.setAttribute('value', open)
    openChanged = modified(open)
    crumbs.parentElement?.querySelector('[data-changed]')?.remove()
    if (openChanged) crumbs.after(changedDot(page))
  }
  /** An edit: the dots follow when the open file starts or stops differing from the example's. */
  function markChanged() {
    if (modified(open) === openChanged) return
    showPathOfFile()
    tree.render()
  }
  function openFile(file: string) {
    if (!(file in files)) return
    open = file
    editor.open(file, files[file] ?? '')
    showPathOfFile()
    tree.render()
    renderCompiled()
  }

  // ---- Examples, and the address that names one ----
  const title = $('pg-title', HTMLElement)
  const description = $('pg-description', HTMLElement)
  const docLink = $('pg-doc', HTMLAnchorElement)
  const sharedNotice = $('pg-shared', HTMLElement)
  function load(
    next: PlaygroundExample,
    from?: { files: Files; folders?: string[]; open: string },
    hold = false,
  ) {
    example = next
    files = { ...(from?.files ?? next.files) }
    folders = [...(from?.folders ?? [])]
    modules = {}
    errors = {}
    routes = []
    held = hold
    foreign = hold
    if (blocked && !hold && preview.apart) runHere()
    if (hold) fill('nothing')
    else if (frame.hidden) fill('wait')
    sharedNotice.hidden = !hold
    editor.lock(hold)
    editor.forget()
    title.textContent = next.title
    docLink.href = next.doc
    description.replaceChildren(`${next.description} `, docLink)
    for (const a of root.querySelectorAll<HTMLAnchorElement>('a[data-example]'))
      if (a.dataset.example === next.id) {
        a.setAttribute('aria-current', 'page')
        // The example's files open under it in the list; the one before folds away.
        tree.placeUnder(a.parentElement ?? a)
      } else a.removeAttribute('aria-current')
    terminal.clear()
    output.hideError()
    void output.showIslands(modules)
    preview.reset()
    openFile(
      from && from.open in files
        ? from.open
        : next.open in files
          ? next.open
          : (Object.keys(files)[0] ?? ''),
    )
    preview.place(next.path, hold)
    if (hold) status('Shared code, not run yet')
    run()
  }
  const byId = (id: string | null) => examples.find((e) => e.id === id)
  /** The address of an example: its id in the hash, which the site's router leaves to the page (no reload). */
  const addressOf = (id: string, extra = '') =>
    `${location.pathname}${location.search}#example=${id}${extra ? `&${extra}` : ''}`
  /** Where the address was last set by the playground: a popstate elsewhere is the reader's Back or Forward. */
  let address = ''
  const remember = () => {
    address = location.search + location.hash
  }
  /** Goes to an address the playground made, keeping the site router's state of the entry. */
  const go = (url: string, replace = false) => {
    if (replace) history.replaceState(history.state, '', url)
    else history.pushState({ ...history.state }, '', url)
    remember()
  }

  on(root, 'click', async (e) => {
    const a = e.target instanceof Element ? e.target.closest('a[data-example]') : null
    if (!(a instanceof HTMLAnchorElement) || !(e instanceof MouseEvent)) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    const next = byId(a.dataset.example ?? null)
    if (!next) return
    e.preventDefault()
    if (next.id === example.id && !held) return
    if (!(await keepOrLeave())) return
    go(addressOf(next.id))
    load(next)
    if (layout.narrow) layout.show('preview')
  })
  // Back and Forward between examples. A popstate that keeps the address (the router's entry for an open menu or
  // dialog, which Back closes) is not one: the example stays as it is.
  on(window, 'popstate', async () => {
    if (location.search + location.hash === address) return
    const was = address
    if (!(await keepOrLeave())) {
      // Stay: the address goes back to the example on screen.
      history.pushState({ ...history.state }, '', location.pathname + was)
      remember()
      return
    }
    void fromAddress()
  })
  const dirty = () =>
    !held &&
    (folders.length > 0 ||
      Object.keys(files).length !== Object.keys(example.files).length ||
      Object.entries(files).some(([f, t]) => example.files[f] !== t))
  /** True when there is nothing to lose, or the reader chose to lose it. */
  const keepOrLeave = async () =>
    !dirty() ||
    (await confirm({
      title: 'Leave your changes?',
      description: `Your changes to ${example.title} are lost.`,
      confirmLabel: 'Leave them',
      tone: 'danger',
    }))

  /** The example the address names: a shared one in the hash (held until the reader runs it), or by id. */
  async function fromAddress() {
    remember()
    const asked = address
    const hash = new URLSearchParams(location.hash.slice(1))
    const shared = await decodeShared(location.hash)
    if (asked !== address) return // The reader chose another example while the link unpacked.
    if (typeof shared === 'object') {
      load(byId(shared.example) ?? example, shared, true)
      return
    }
    if (shared) refused(shared)
    const id = hash.get('example') ?? new URLSearchParams(location.search).get('example')
    load(byId(id) ?? examples[0] ?? example)
  }
  function refused(why: SharedRefusal) {
    const text =
      why === 'too large'
        ? `The shared link holds more than ${SHARED_MAX_BYTES / 1024 / 1024} MB of code or too many files: it was not opened.`
        : why === 'bad paths'
          ? 'The shared link names files outside the project: it was not opened.'
          : 'The shared link is damaged (cut short by the app it came through?): it was not opened.'
    // After the example's own load, which clears the terminal.
    queueMicrotask(() => terminal.say(text, 'warn'))
  }
  const sharedText = $('pg-shared-text', HTMLElement)
  sharedText.textContent =
    apart === location.origin
      ? `Someone shared this code. Read it before you run it: it runs as a part of ${location.host}. It can change this page, read and change what the site keeps in your browser, and use the network.`
      : `Someone shared this code. Read it before you run it: it runs in your browser on ${new URL(apart).host}, away from this site, and can use the network and open windows like any web page.`
  on($('pg-shared-run', HTMLButtonElement), 'click', () => {
    if (blocked) {
      problem(
        'This code can’t run here',
        `This browser or network blocks the preview. ${onlyApart}`,
      )
      return
    }
    held = false
    sharedNotice.hidden = true
    editor.lock(false)
    status('Running the shared code')
    run()
  })

  // ---- Toolbar ----
  const buttons = {
    share: $('pg-share', HTMLButtonElement),
    reset: $('pg-reset', HTMLButtonElement),
    zip: $('pg-zip', HTMLButtonElement),
    folder: $('pg-folder', HTMLButtonElement),
  }
  on(buttons.share, 'click', async () => {
    const code = await encodeShared({ example: example.id, files, folders, open })
    const url = `${location.origin}${location.pathname}#example=${example.id}&${code}`
    go(addressOf(example.id, code), true)
    if (url.length > LONG_LINK)
      toast({
        title: `This link is ${Math.round(url.length / 1000)} KB long`,
        description: 'Some apps cut links that long. A zip keeps every file.',
        tone: 'warning',
      })
    try {
      await navigator.clipboard.writeText(url)
      toast('Link copied')
    } catch {
      toast('The link is in the address bar')
    }
  })
  on(buttons.reset, 'click', async () => {
    if (
      dirty() &&
      !(await confirm({
        title: `Put ${example.title} back as it was?`,
        description: 'Your changes are lost, and the app’s cookies go with them.',
        confirmLabel: 'Reset',
        tone: 'danger',
      }))
    )
      return
    go(addressOf(example.id), true)
    load(example)
  })
  const project = () => projectFiles(`fyrqo-${example.id}`, files, FYRQO_VERSION)
  on(buttons.zip, 'click', () => {
    const a = page.createElement('a')
    a.href = URL.createObjectURL(zip(`fyrqo-${example.id}`, project(), folders))
    a.download = `fyrqo-${example.id}.zip`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), DOWNLOAD_URL_MS)
  })
  buttons.folder.hidden = !canWriteFolder()
  on(buttons.folder, 'click', async () => {
    try {
      if (await writeFolder(`fyrqo-${example.id}`, project(), folders)) toast('Saved to the folder')
    } catch (e) {
      toast({ title: 'Could not save to the folder', tone: 'danger' })
      terminal.say(`Saving to the folder failed: ${String(e)}`, 'error')
    }
  })

  // ---- Regions: split views on a wide screen, tabs of one column on a phone ----
  const layout = createLayout(
    {
      side: $('pg-side-split', HTMLElement),
      term: $('pg-term-split', HTMLElement),
      split: $('pg-split', HTMLElement),
      tabs,
      status: $('pg-status', HTMLElement),
      toggle: $('pg-term-toggle', HTMLButtonElement),
      close: $('pg-term-close', HTMLButtonElement),
    },
    (tab: Tab) => {
      if (tab === 'preview') renderCompiled()
    },
  )
  cleanup.push(() => layout.destroy())

  // ---- The way back: to the page the reader came from on this site, else home ----
  backTo($('pg-exit', HTMLAnchorElement))
  on(window, 'beforeunload', (e) => {
    if (dirty()) e.preventDefault()
  })

  // ---- Go ----
  showView(view)
  for (const b of [buttons.share, buttons.reset, buttons.zip, $('pg-reload', HTMLButtonElement)])
    b.disabled = false
  void fromAddress()
  return {
    stop() {
      clearTimeout(timer)
      stop.abort()
      for (const f of cleanup.splice(0)) f()
    },
    dirty,
    leave: keepOrLeave,
  }
}

/** A page of this site other than the playground. */
const here = (u: URL) => u.origin === location.origin && !u.pathname.startsWith('/playground')

/**
 * Points the back link at the page the reader came from: the latest entry of this tab's history on this site that is
 * not the playground (the Navigation API knows them, client navigations included), else the referrer when it is this
 * site, else home.
 */
function backTo(link: HTMLAnchorElement) {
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
  try {
    const from = new URL(document.referrer)
    if (here(from)) link.href = from.pathname + from.search + from.hash
  } catch {
    // No referrer, or not a URL: home it is.
  }
}

/** Routes first, then the rest, each by path: the order a reader looks for them in. */
function fileOrder(a: string, b: string): number {
  const rank = (f: string) => (f.startsWith('src/routes/') ? 0 : f.startsWith('src/') ? 1 : 2)
  return rank(a) - rank(b) || a.localeCompare(b)
}
