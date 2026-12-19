/**
 * The playground's service worker, scoped to /playground/preview/ on the preview's origin. The preview's every
 * request (its pages, forms, fetches and modules) comes here, and is handed to the host page of its session
 * (host.ts), whose server worker answers it with the example's app. Nothing leaves the browser, and no other window
 * sees the request. The site's own pages are not in its scope.
 */
import { isHostPath, isMessage, PREVIEW, RUNTIME_ROOT, type WireRequest } from './protocol.ts'

// The service worker's own API, typed here: the site's TypeScript program is a page's (DOM), not a worker's.
interface FetchEventLike extends Event {
  request: Request
  clientId: string
  respondWith(response: Promise<Response>): void
}
interface WindowClientLike {
  id: string
  url: string
  postMessage(message: unknown, transfer: Transferable[]): void
}
interface ClientsLike {
  get(id: string): Promise<WindowClientLike | undefined>
  matchAll(options: { type: 'window'; includeUncontrolled: boolean }): Promise<WindowClientLike[]>
  claim(): Promise<void>
}
interface ExtendableEventLike extends Event {
  waitUntil(p: Promise<unknown>): void
}

const isFetchEvent = (e: Event): e is FetchEventLike => 'request' in e && 'respondWith' in e
const isExtendable = (e: Event): e is ExtendableEventLike => 'waitUntil' in e
const isClients = (v: unknown): v is ClientsLike =>
  typeof v === 'object' && v !== null && 'matchAll' in v && 'get' in v && 'claim' in v
const clients: unknown = Reflect.get(globalThis, 'clients')

/** `/playground/preview/<session>/rest` → the session and the app's path. */
const SESSION = new RegExp(`^${PREVIEW}/([\\w-]+)(/.*)?$`)
const NULL_BODY = new Set([204, 205, 304])
/** How long a page has to answer before the preview shows that nothing did. */
const TIMEOUT = 15_000

globalThis.addEventListener('install', () => {
  const skip: unknown = Reflect.get(globalThis, 'skipWaiting')
  if (typeof skip === 'function') void skip.call(globalThis)
})
globalThis.addEventListener('activate', (e) => {
  if (isExtendable(e) && isClients(clients)) e.waitUntil(clients.claim())
})

globalThis.addEventListener('fetch', (e) => {
  if (!isFetchEvent(e) || !isClients(clients)) return
  const url = new URL(e.request.url)
  // The playground's own runtime, and other origins, come from the network.
  if (url.origin !== location.origin || url.pathname.startsWith(`${RUNTIME_ROOT}/`)) return
  e.respondWith(answer(e, url, clients))
})

async function answer(e: FetchEventLike, url: URL, all: ClientsLike): Promise<Response> {
  let match = SESSION.exec(url.pathname)
  let path = match?.[2] ?? '/'
  if (!match) {
    // A request the preview's page made to a path of its app (`fetch('/api/x')`, a module): the page says which.
    const from = await all.get(e.clientId)
    match = from ? SESSION.exec(new URL(from.url).pathname) : null
    path = url.pathname
    if (!match) return fetch(e.request)
  }
  const session = match[1] ?? ''
  const request: WireRequest = {
    url: new URL(path + url.search, location.origin).href,
    method: e.request.method,
    headers: [...e.request.headers],
    body:
      e.request.method === 'GET' || e.request.method === 'HEAD'
        ? null
        : await e.request.arrayBuffer(),
  }
  // The host of this session answers: one window, found by its address (a host is never navigated).
  const hosts = (await all.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => {
    const u = new URL(c.url)
    return isHostPath(u.pathname) && u.searchParams.get('session') === session
  })
  const host = hosts[0]
  if (!host)
    return plain(504, 'The playground that opened this preview is gone. Open the playground again.')
  return new Promise<Response>((resolve) => {
    const channel = new MessageChannel()
    const done = (response: Response) => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(response)
    }
    const timer = setTimeout(
      () => done(plain(504, 'The preview did not answer in time. Reload it.')),
      TIMEOUT,
    )
    channel.port1.onmessage = (m) => {
      const r: unknown = m.data
      if (!isMessage(r) || r.type !== 'response') return
      const status = typeof r.status === 'number' ? r.status : 500
      const body = r.body instanceof ReadableStream || r.body instanceof ArrayBuffer ? r.body : null
      const headers = Array.isArray(r.headers)
        ? r.headers.filter((h): h is [string, string] => Array.isArray(h) && h.length === 2)
        : []
      // A status or header a Response can't take (an app's 101, a header with a newline) is the app's error, said
      // as one: the request never hangs.
      try {
        done(
          new Response(NULL_BODY.has(status) ? null : body, {
            status,
            statusText: typeof r.statusText === 'string' ? r.statusText : '',
            headers,
          }),
        )
      } catch (e) {
        done(plain(500, `The app's response could not be sent: ${String(e)}`))
      }
    }
    host.postMessage({ type: 'preview-request', session, request }, [channel.port2])
  })
}

/** A plain-text answer of the preview itself. */
const plain = (status: number, text: string) =>
  new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } })
