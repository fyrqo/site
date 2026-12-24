/**
 * The preview, from the playground page's side: the frame that holds the host (host.ts) on the preview's origin, the
 * address bar above it, and the messages between them, checked by origin and source. The page sends what to run and
 * where to go; the host answers with logs, where the preview is, and what loaded.
 */
import { dataOf, listen } from './dom.ts'
import {
  type CompiledModule,
  type CompileFailure,
  type Fetched,
  type Files,
  HOST,
  isFromHost,
  type LogLine,
  PREVIEW,
  previewUrl,
  type ToHost,
  toMode,
} from './protocol.ts'

/** How long the host has to start; and, once the browser has loaded something into the frame, how long it has left. */
const START_TIMEOUT = 20_000
const LOADED_TIMEOUT = 3_000

/** The elements of the preview and its address bar. */
export interface PreviewElements {
  frame: HTMLIFrameElement
  address: HTMLFormElement
  url: HTMLInputElement
  routes: HTMLDataListElement
  reload: HTMLButtonElement
  open: HTMLAnchorElement
}

/** What the preview tells the page. */
export interface PreviewEvents {
  /** The host is ready to run an app. */
  ready(): void
  /** The preview could not start, and why. */
  failed(text: string): void
  log(line: LogLine): void
  /** A line of the preview's page; an uncaught one covers the preview. */
  browserLog(line: LogLine, uncaught: boolean): void
  /** An app loaded (its routes), or could not start. */
  loaded(routes: string[], error?: CompileFailure): void
  /** A page of the app is on screen. */
  shown(): void
}

export interface Preview {
  /** Runs these modules as the app, then shows the page at the current path. */
  load(modules: Record<string, CompiledModule>, files: Files): void
  navigate(path: string): void
  /**
   * Goes to `path` once the next app has loaded (its pages are not there yet); `blank` shows nothing until then (code
   * that is not running yet).
   */
  place(path: string, blank: boolean): void
  /** The app's path on screen. */
  readonly path: string
  /** Another example, or Reset: the app's cookies go. */
  reset(): void
  /** A request to the app (the terminal's `curl`). */
  request(path: string, method: 'GET' | 'HEAD'): Promise<Fetched>
  /** Where the preview opens in a tab of its own. */
  readonly href: string
  /** Whether the host is ready (a request before then has no one to answer it). */
  readonly ready: boolean
  /** Whether it runs on an origin of its own, away from the site's. */
  readonly apart: boolean
  destroy(): void
}

/** The session id the service worker routes this preview's requests by. */
const newSession = (): string => crypto.randomUUID()

/**
 * Starts the preview on `origin` (the site's own, or one apart: PLAYGROUND_PREVIEW_ORIGIN). On an origin apart the
 * frame is sandboxed too: it keeps its own origin (the service worker needs one), and nothing of the site's.
 */
export function createPreview(el: PreviewElements, origin: string, on: PreviewEvents): Preview {
  const stop = new AbortController()
  const session = newSession()
  const base = `${PREVIEW}/${session}`
  const apart = origin !== location.origin
  let path = '/'
  // Placed by the playground (a rename, another example) and not yet sent there: the page still in the frame may report
  // where it is a moment later, which must not take the preview back to a page that is gone.
  let placed = false
  let ready = false
  let started = false
  let loadId = 0
  let fetchId = 0
  let pendingLoad: ToHost | undefined
  const fetches = new Map<number, (r: Fetched) => void>()

  // Only once the frame has said hello: until then it holds another page, and Firefox and Safari log an error for each
  // message that page may not have.
  const send = (message: ToHost) => {
    if (started) el.frame.contentWindow?.postMessage(message, origin)
  }
  const site = document.documentElement
  const mode = () => toMode(site.dataset.mode)
  const modes = new MutationObserver(() => send({ type: 'mode', mode: mode() }))
  modes.observe(site, { attributes: true, attributeFilter: ['data-mode'] })
  // An address this browser or network blocks loads an error page, or nothing: neither says anything to this page.
  const silent = () => {
    if (!started && !stop.signal.aborted)
      on.failed(`${new URL(origin).host} did not answer: this browser or network may block it.`)
  }
  let waiting = setTimeout(silent, START_TIMEOUT)
  listen(stop.signal, el.frame, 'load', () => {
    clearTimeout(waiting)
    waiting = setTimeout(silent, LOADED_TIMEOUT)
  })
  if (apart)
    el.frame.setAttribute(
      'sandbox',
      'allow-scripts allow-forms allow-same-origin allow-popups allow-modals allow-downloads',
    )
  el.frame.src = `${origin}${HOST}?${new URLSearchParams({ session, parent: location.origin, mode: mode() })}`

  listen(stop.signal, window, 'message', (e) => {
    if (!(e instanceof MessageEvent) || e.origin !== origin || e.source !== el.frame.contentWindow)
      return
    const d = dataOf(e)
    if (!isFromHost(d)) return
    switch (d.type) {
      case 'started':
        started = true
        // The address has the mode of the moment it was written.
        send({ type: 'mode', mode: mode() })
        break
      case 'ready':
        ready = true
        on.ready()
        if (pendingLoad) send(pendingLoad)
        pendingLoad = undefined
        break
      case 'failed':
        on.failed(d.text)
        break
      case 'log':
        on.log(d.line)
        break
      case 'browser-log':
        on.browserLog(d.line, d.uncaught)
        break
      case 'loaded':
        if (d.id !== loadId) return
        el.routes.replaceChildren(
          ...d.routes.map((r) => Object.assign(document.createElement('option'), { value: r })),
        )
        on.loaded(d.routes, d.error)
        placed = false
        if (!d.error) send({ type: 'navigate', path })
        break
      case 'location':
        if (placed) break
        show(d.path)
        on.shown()
        break
      case 'fetched':
        fetches.get(d.id)?.(d.response)
        fetches.delete(d.id)
        break
    }
  })

  function show(next: string) {
    const url = previewUrl(origin, base, next)
    path = url.pathname.slice(base.length) + url.search + url.hash
    if (document.activeElement !== el.url) el.url.value = path
    // A tab of its own is not in the site's frame, and the browser keeps the worker that serves the preview to that
    // frame: on an origin apart the tab would find no page.
    el.open.href = url.href
    el.open.hidden = apart
  }
  function navigate(to: string) {
    const next = to.startsWith('/') ? to : `/${to}`
    placed = false
    show(next)
    send({ type: 'navigate', path })
  }
  // Enter in the field submits; a pick from the list fills it, and Enter goes.
  listen(stop.signal, el.address, 'submit', (e) => {
    e.preventDefault()
    navigate(el.url.value.trim() || '/')
  })
  listen(stop.signal, el.reload, 'click', () => navigate(path))

  return {
    load(modules, files) {
      loadId++
      const styles: Record<string, string> = {}
      for (const [file, text] of Object.entries(files))
        if (file.endsWith('.css')) styles[file] = text
      const message: ToHost = { type: 'load', id: loadId, modules, styles }
      if (ready) send(message)
      else pendingLoad = message
    },
    navigate,
    place(next, blank) {
      placed = true
      show(next.startsWith('/') ? next : `/${next}`)
      if (blank) send({ type: 'blank' })
    },
    get path() {
      return path
    },
    reset() {
      send({ type: 'reset' })
    },
    request(to, method) {
      const id = ++fetchId
      const answer = new Promise<Fetched>((resolve) => fetches.set(id, resolve))
      send({ type: 'fetch', id, path: to, method })
      return answer
    },
    get href() {
      return previewUrl(origin, base, path).href
    },
    get ready() {
      return ready
    },
    apart,
    destroy() {
      stop.abort()
      clearTimeout(waiting)
      modes.disconnect()
      el.frame.removeAttribute('src')
      el.frame.removeAttribute('sandbox')
    },
  }
}
