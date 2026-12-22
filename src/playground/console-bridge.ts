/**
 * Runs first in every page of the preview (the server worker puts it at the top of `<head>`, with the session's base
 * and the cookies the page can read):
 * - the page's console and its uncaught errors go to the playground's terminal, through the host that frames it;
 * - `document.cookie` reads and writes the session's jar (cookies.ts), never the browser's jar for the origin;
 * - an app made for light and dark (`color-scheme: light dark`) shows the mode the site is in;
 * - links, forms and navigations to the app's root-relative paths stay in the preview's prefix.
 */
import { CookieJar, isCookie } from './cookies.ts'
import {
  appPath,
  cookieChannel,
  type FromPreview,
  LOG_LEVELS,
  RUNTIME_ROOT,
  toMode,
} from './protocol.ts'

type Level = (typeof LOG_LEVELS)[number]
/** Where in a module an error happened: its URL, line and column. */
type At = { url: string; line: number; column: number }

const script = document.currentScript
const base = script instanceof HTMLScriptElement ? (script.dataset.base ?? '') : ''
const session = base.slice(base.lastIndexOf('/') + 1)
const framed = parent !== window

const post = (message: FromPreview) => {
  if (!framed) return
  try {
    parent.postMessage(message, location.origin)
  } catch {
    // The page is not in the playground's frame.
  }
}
const send = (level: Level, text: string, uncaught: boolean, at?: At) =>
  post({ type: 'preview-log', level, text, uncaught, ...at })

/** A console argument as the terminal shows it, cut at a length the terminal can hold. */
const MAX_TEXT = 2000
const show = (v: unknown): string => {
  let text: string
  if (v instanceof Error) text = v.stack ?? `${v.name}: ${v.message}`
  else if (typeof v === 'string') text = v
  else
    try {
      text = JSON.stringify(v) ?? String(v)
    } catch {
      text = String(v)
    }
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text
}
/** The first frame of a stack that is one of the example's modules. */
const frameOf = (stack: string | undefined): At | undefined => {
  const m = /(https?:\/\/[^\s)]+\/_app\/[^\s)]+?):(\d+):(\d+)/.exec(stack ?? '')
  return m ? { url: m[1] ?? '', line: Number(m[2]), column: Number(m[3]) } : undefined
}

if (framed) {
  for (const level of LOG_LEVELS) {
    const original = console[level].bind(console)
    console[level] = (...args: unknown[]) => {
      original(...args)
      const error = args.find((a): a is Error => a instanceof Error)
      send(level, args.map(show).join(' '), false, frameOf(error?.stack))
    }
  }
  addEventListener('error', (e) => {
    if (!(e instanceof ErrorEvent)) return
    const error: unknown = e.error
    const at = frameOf(error instanceof Error ? error.stack : undefined)
    send(
      'error',
      error instanceof Error ? show(error) : e.message,
      true,
      at ?? { url: e.filename, line: e.lineno, column: e.colno },
    )
  })
  addEventListener('unhandledrejection', (e) => {
    if (!(e instanceof PromiseRejectionEvent)) return
    const reason: unknown = e.reason
    // The browser skips a page's view transition when its viewport changes size mid-way, as the preview's does when
    // the playground shows another pane, and rejects the transition's promise. The page is fine: a warning, not an error.
    if (
      reason instanceof DOMException &&
      reason.name === 'InvalidStateError' &&
      /transition/i.test(reason.message)
    ) {
      send('warn', `A view transition was skipped: ${reason.message}`, false)
      return
    }
    send(
      'error',
      `Unhandled rejection: ${show(reason)}`,
      true,
      frameOf(reason instanceof Error ? reason.stack : undefined),
    )
  })
  // Where the preview is: the playground shows the page from here on, while it still streams in, and keeps the address
  // bar (client navigation changes it without loading a page).
  const tell = () => post({ type: 'preview-location', href: location.href })
  tell()
  addEventListener('popstate', tell)
  addEventListener('hashchange', tell)
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = history[method].bind(history)
    history[method] = (data: unknown, unused: string, url?: string | URL | null) => {
      original(data, unused, url === undefined || url === null ? url : inside(url))
      tell()
    }
  }
}

// ---- The colour mode: the site's, for an app that has both ----
const site = framed && siteRoot()
if (site) {
  const sheet = new CSSStyleSheet()
  document.adoptedStyleSheets.push(sheet)
  const follow = () => {
    sheet.replaceSync('')
    const own = getComputedStyle(document.documentElement).colorScheme
    const mode = toMode(site.dataset.mode)
    if (mode && /\blight\b/.test(own) && /\bdark\b/.test(own))
      sheet.replaceSync(`:root { color-scheme: ${mode} !important }`)
  }
  // The first frame comes once the page's stylesheets are in, before anything is painted.
  requestAnimationFrame(follow)
  addEventListener('DOMContentLoaded', follow)
  new MutationObserver(follow).observe(site, { attributes: true, attributeFilter: ['data-mode'] })
}
/** The host's root element, which carries the site's mode. */
function siteRoot(): HTMLElement | undefined {
  try {
    return parent.document.documentElement
  } catch {
    return undefined // Framed by a page of another origin, not the playground's host.
  }
}

// ---- Cookies: the session's jar, not the browser's ----
if (base) {
  let jar = CookieJar.of(
    readCookies(script instanceof HTMLScriptElement ? script.dataset.cookies : ''),
  )
  const channel = new BroadcastChannel(cookieChannel(session))
  channel.addEventListener('message', (e) => {
    const d: unknown = e.data
    if (typeof d === 'object' && d !== null && Reflect.get(d, 'type') === 'jar') {
      const list: unknown = Reflect.get(d, 'cookies')
      if (Array.isArray(list)) jar = CookieJar.of(list.filter(isCookie))
    }
  })
  const here = () => (appPath(new URL(location.href), base) ?? '/').replace(/[?#].*$/, '')
  Object.defineProperty(Document.prototype, 'cookie', {
    configurable: true,
    get: () => jar.visible(here()),
    set: (text: unknown) => {
      const value = String(text)
      jar.setFromScript(value, here())
      channel.postMessage({ type: 'set', text: value, path: here() })
    },
  })
}

function readCookies(json: string | undefined): ReturnType<CookieJar['forScript']> {
  try {
    const list: unknown = JSON.parse(json || '[]')
    return Array.isArray(list) ? list.filter(isCookie) : []
  } catch {
    return []
  }
}

// ---- Links: the app's paths stay in the preview ----
/** A same-origin address outside the preview, as the address inside it; anything else as it is. */
function inside(url: string | URL): string | URL {
  if (!base) return url
  let u: URL
  try {
    u = new URL(url, location.href)
  } catch {
    return url
  }
  if (u.origin !== location.origin) return url
  if (appPath(u, base) !== undefined || u.pathname.startsWith(`${RUNTIME_ROOT}/`)) return url
  return base + u.pathname + u.search + u.hash
}
if (base) {
  // A link or a form built in the browser (an island's `<a href="/about">`): pointed in before it is followed.
  addEventListener(
    'click',
    (e) => {
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null
      if (!(a instanceof HTMLAnchorElement)) return
      const href = a.getAttribute('href') ?? ''
      const next = inside(href)
      if (next !== href) a.setAttribute('href', String(next))
    },
    true,
  )
  addEventListener(
    'submit',
    (e) => {
      const form = e.target
      if (!(form instanceof HTMLFormElement)) return
      const action = form.getAttribute('action')
      if (action === null) return
      const next = inside(action)
      if (next !== action) form.setAttribute('action', String(next))
    },
    true,
  )
  // Navigations from script (`location.href = '/x'`), where the browser has the Navigation API.
  const navigation: unknown = Reflect.get(window, 'navigation')
  if (navigation instanceof EventTarget)
    navigation.addEventListener('navigate', (e) => {
      const destination: unknown = Reflect.get(e, 'destination')
      const url =
        typeof destination === 'object' && destination !== null
          ? Reflect.get(destination, 'url')
          : undefined
      if (typeof url !== 'string' || !e.cancelable) return
      const next = inside(url)
      if (next === url) return
      e.preventDefault()
      location.assign(String(next))
    })
}
