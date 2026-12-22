/**
 * The preview's host: /playground/host (the file host.html), framed by the playground page, on the preview's origin. That origin is
 * the site's own unless the site sets one apart (PLAYGROUND_PREVIEW_ORIGIN in src/lib/site.ts), and then the example's
 * code, the reader's or a shared link's, runs with none of the site's cookies, storage or pages within reach.
 *
 * It runs the example's server worker, registers the service worker that serves /playground/preview/<session>/,
 * answers that worker's requests with the server worker, and shows the app in a frame of its own. The playground
 * page talks to it by postMessage only, checked by origin both ways.
 */
import { SITE } from '../lib/site.ts'
import { isCookie } from './cookies.ts'
import {
  APP_MODULES,
  appPath,
  cookieChannel,
  type FromHost,
  isFromPreview,
  isHostPath,
  isLogLine,
  isMessage,
  isPlace,
  isRecord,
  isToHost,
  type LogLine,
  loopback,
  type Mode,
  type Place,
  PREVIEW,
  previewUrl,
  RUNTIME,
  SESSION_ID,
  toMode,
  type WireRequest,
} from './protocol.ts'

/** How much of a body the terminal's `curl` prints. */
const CURL_LIMIT = 4000
/** How long the service worker has to start before the preview says it could not. */
const SW_TIMEOUT = 10_000

/**
 * Whether `origin` may drive this host: its own origin, the site's, or (both on this machine) any local one, so a
 * second local origin can stand in for the preview's in development and tests. Never one a link names: a page
 * elsewhere that frames this host can neither send it code nor hear from it.
 */
export function allowedParent(origin: string, own: string, site: string): boolean {
  let u: URL
  try {
    u = new URL(origin)
  } catch {
    return false
  }
  if (u.origin !== origin) return false
  if (origin === own || origin === new URL(site).origin) return true
  return loopback(u.hostname) && loopback(new URL(own).hostname)
}

function start() {
  const params = new URLSearchParams(location.search)
  const session = params.get('session') ?? ''
  const parentOrigin = params.get('parent') ?? ''
  if (
    !SESSION_ID.test(session) ||
    parent === window ||
    !allowedParent(parentOrigin, location.origin, SITE)
  )
    return
  const base = `${PREVIEW}/${session}`
  const found = document.getElementById('app')
  if (!(found instanceof HTMLIFrameElement)) return
  const frame = found
  const tell = (message: FromHost) => parent.postMessage(message, parentOrigin)
  const fail = (text: string) => tell({ type: 'failed', text })
  tell({ type: 'started' })

  // The site's colour mode, which the reader may have set apart from the system's. The app's pages read it here
  // (console-bridge.ts): not every browser passes a frame's `color-scheme` on to the page in it.
  const follow = (mode: Mode) => {
    document.documentElement.dataset.mode = mode
    document.documentElement.style.colorScheme = mode || 'light dark'
  }
  follow(toMode(params.get('mode')))

  // ---- The example's server ----
  const server = new Worker(`${RUNTIME}/server/server-worker.js`, {
    type: 'module',
    name: 'fyrqo-server',
  })
  const cookies = new BroadcastChannel(cookieChannel(session))
  let serverReady = false
  let swReady = false
  const ready = () => {
    if (serverReady && swReady) tell({ type: 'ready' })
  }
  server.addEventListener('message', (e) => {
    const d: unknown = e.data
    if (!isMessage(d)) return
    if (d.type === 'ready') {
      serverReady = true
      ready()
    } else if (d.type === 'log' && isLogLine(d.line)) tell({ type: 'log', line: d.line })
    else if (d.type === 'cookies' && Array.isArray(d.cookies))
      cookies.postMessage({ type: 'jar', cookies: d.cookies.filter(isCookie) })
    else if (
      d.type === 'loaded' &&
      typeof d.id === 'number' &&
      Array.isArray(d.routes) &&
      d.routes.every((r) => typeof r === 'string')
    ) {
      const error =
        isRecord(d.error) && typeof d.error.message === 'string'
          ? {
              message: d.error.message,
              ...(isPlace(d.error.place) ? { place: d.error.place } : {}),
            }
          : undefined
      tell({ type: 'loaded', id: d.id, routes: d.routes, ...(error ? { error } : {}) })
    }
  })
  server.addEventListener('error', (e) =>
    fail(`The preview's server could not start: ${e.message}`),
  )
  // A preview page's `document.cookie = …` (the page keeps a copy of the jar; the jar is the server's).
  cookies.addEventListener('message', (e) => {
    const d: unknown = e.data
    if (
      isMessage(d) &&
      d.type === 'set' &&
      typeof d.text === 'string' &&
      typeof d.path === 'string'
    )
      server.postMessage({ type: 'cookie', text: d.text, path: d.path })
  })

  // ---- The service worker: it brings the preview's requests here, with a port to answer on ----
  const sw = navigator.serviceWorker
  if (!sw) fail('This browser has no service workers, which the preview needs.')
  else {
    sw.addEventListener('message', (e) => {
      const d: unknown = e.data
      const port = e.ports[0]
      if (!isMessage(d) || d.type !== 'preview-request' || d.session !== session || !port) return
      server.postMessage({ type: 'request', request: d.request }, [port])
    })
    sw.startMessages()
    void activated(sw).then(
      () => {
        swReady = true
        ready()
      },
      (e: unknown) => fail(`The preview's service worker could not start: ${String(e)}`),
    )
  }

  // ---- The playground page: what to load and show ----
  addEventListener('message', (e) => {
    if (e.origin === location.origin && e.source === frame.contentWindow) {
      fromPreview(e.data)
      return
    }
    if (e.origin !== parentOrigin || e.source !== parent) return
    const d: unknown = e.data
    if (!isToHost(d)) return
    if (d.type === 'load') server.postMessage({ ...d, base, origin: location.origin })
    else if (d.type === 'navigate') show(d.path)
    else if (d.type === 'reset') server.postMessage({ type: 'reset' })
    else if (d.type === 'blank') go('about:blank')
    else if (d.type === 'mode') follow(d.mode)
    else if (d.type === 'fetch') void fetchFor(d.id, d.path, d.method)
  })

  /** Shows a page of the app. */
  function show(path: string) {
    go(previewUrl(location.origin, base, path).href)
  }
  /**
   * A new navigation of the frame, which cancels one under way. Setting `src` to the URL it already has may not: a
   * page asked for while the previous app answered would then stay on screen after the new app loaded.
   */
  function go(url: string) {
    const win = frame.contentWindow
    if (win) win.location.replace(url)
    else frame.src = url
  }

  /** A preview page's console line, uncaught error or new address, on to the playground page. */
  function fromPreview(data: unknown) {
    if (!isFromPreview(data)) return
    if (data.type === 'preview-location') {
      const path = appPath(new URL(data.href), base)
      if (path) tell({ type: 'location', path })
      return
    }
    const place = placeOf(data.url, data.line, data.column)
    const line: LogLine = {
      source: 'browser',
      level: data.level,
      text: data.text,
      ...(place ? { place } : {}),
    }
    tell({ type: 'browser-log', line, uncaught: data.uncaught })
  }

  /** The place of an error in a module the preview loaded from `/_app/<file>` (the page checks the file is one). */
  function placeOf(url?: string, line?: number, column?: number): Place | undefined {
    if (!url || line === undefined) return undefined
    let pathname: string
    try {
      pathname = new URL(url).pathname
    } catch {
      return undefined
    }
    const at = pathname.indexOf(APP_MODULES)
    if (at < 0) return undefined
    try {
      const file = decodeURIComponent(pathname.slice(at + APP_MODULES.length))
      return { file, line, column: column ?? 1, compiled: 'dom' }
    } catch {
      return undefined
    }
  }

  // A page outside the app (a link the preview could not keep in, or a typed address) goes back into it.
  frame.addEventListener('load', () => {
    let here: URL
    try {
      here = new URL(frame.contentWindow?.location.href ?? '')
    } catch {
      return // Another origin: the reader followed a link out of the app.
    }
    if (here.href === 'about:blank') return
    const path = appPath(here, base)
    if (path !== undefined) tell({ type: 'location', path })
    else if (here.origin === location.origin && !here.pathname.startsWith(`${PREVIEW}/`))
      show(here.pathname + here.search + here.hash)
  })

  /** The terminal's `curl`: a request straight to the app, its answer as text. */
  async function fetchFor(id: number, path: string, method: 'GET' | 'HEAD') {
    const request: WireRequest = {
      url: new URL(path.startsWith('/') ? path : `/${path}`, location.origin).href,
      method,
      headers: [['accept', 'application/json, text/html;q=0.9, */*;q=0.8']],
      body: null,
    }
    const channel = new MessageChannel()
    const answer = new Promise<unknown>((resolve) => {
      channel.port1.onmessage = (m) => resolve(m.data)
    })
    server.postMessage({ type: 'request', request, raw: true }, [channel.port2])
    const r = await answer
    channel.port1.close()
    if (!isMessage(r) || typeof r.status !== 'number') return
    const headers = Array.isArray(r.headers)
      ? r.headers.filter(
          (h): h is [string, string] =>
            Array.isArray(h) && typeof h[0] === 'string' && typeof h[1] === 'string',
        )
      : []
    const body =
      r.body instanceof ReadableStream || r.body instanceof ArrayBuffer
        ? await new Response(r.body).text()
        : ''
    tell({
      type: 'fetched',
      id,
      response: {
        status: r.status,
        statusText: typeof r.statusText === 'string' ? r.statusText : '',
        headers,
        body: body.slice(0, CURL_LIMIT),
        length: body.length,
      },
    })
  }
}

/** The service worker, registered and active; it fails when it stops being installable, or takes too long. */
async function activated(sw: ServiceWorkerContainer): Promise<void> {
  const r = await sw.register('/playground/sw.js', { scope: `${PREVIEW}/` })
  const worker = r.installing ?? r.waiting ?? r.active
  if (!worker || worker.state === 'activated') return
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      worker.removeEventListener('statechange', change)
      reject(new Error('it did not start in time'))
    }, SW_TIMEOUT)
    function change() {
      if (worker?.state !== 'activated' && worker?.state !== 'redundant') return
      clearTimeout(timer)
      worker.removeEventListener('statechange', change)
      // Redundant: a newer one took its place, which is active or about to be.
      if (worker.state === 'activated' || r.active) resolve()
      else reject(new Error('it failed to install'))
    }
    worker.addEventListener('statechange', change)
  })
}

if (typeof location !== 'undefined' && isHostPath(location.pathname)) start()
