/**
 * The preview's cookie jar. The example's app sets cookies (a session, a preference) as a server would; they are kept
 * here, in the preview's server worker and per playground session, never in the browser's jar for the site: the
 * site's cookies never reach the example, the example's never reach the site, and Reset or another example starts
 * with none. Paths are the app's (`/api`), without the preview's prefix. Domain, Secure and SameSite have no meaning
 * inside one preview and are ignored; HttpOnly hides a cookie from the page's `document.cookie`, as in a browser.
 */

/** One cookie, as the jar keeps it. */
export interface Cookie {
  name: string
  value: string
  path: string
  /** Epoch ms after which it is gone; none for a session cookie. */
  expires?: number
  httpOnly: boolean
}

/** The default path of a cookie set from `path` (RFC 6265, 5.1.4): the directory of the request's path. */
export function defaultPath(path: string): string {
  if (!path.startsWith('/')) return '/'
  const last = path.lastIndexOf('/')
  return last <= 0 ? '/' : path.slice(0, last)
}

/** Whether a cookie for `cookiePath` goes with a request for `path` (RFC 6265, 5.1.4). */
export function pathMatches(cookiePath: string, path: string): boolean {
  if (path === cookiePath) return true
  if (!path.startsWith(cookiePath)) return false
  return cookiePath.endsWith('/') || path[cookiePath.length] === '/'
}

/**
 * A `Set-Cookie` value (or what a script writes to `document.cookie`), as a cookie set from `path`. Undefined when it
 * has no name and value.
 */
export function parseCookie(text: string, path: string, now: number): Cookie | undefined {
  const [pair = '', ...attributes] = text.split(';')
  const eq = pair.indexOf('=')
  const name = (eq < 0 ? '' : pair.slice(0, eq)).trim()
  const value = (eq < 0 ? pair : pair.slice(eq + 1)).trim()
  if (!name && !value) return undefined
  const cookie: Cookie = { name, value, path: defaultPath(path), httpOnly: false }
  let maxAge: number | undefined
  for (const attribute of attributes) {
    const at = attribute.indexOf('=')
    const key = (at < 0 ? attribute : attribute.slice(0, at)).trim().toLowerCase()
    const v = at < 0 ? '' : attribute.slice(at + 1).trim()
    if (key === 'path' && v.startsWith('/')) cookie.path = v
    else if (key === 'httponly') cookie.httpOnly = true
    else if (key === 'max-age' && /^-?\d+$/.test(v)) maxAge = Number(v)
    else if (key === 'expires') {
      const t = Date.parse(v)
      if (!Number.isNaN(t)) cookie.expires = t
    }
  }
  // Max-Age wins over Expires (RFC 6265, 5.3).
  if (maxAge !== undefined) cookie.expires = maxAge <= 0 ? 0 : now + maxAge * 1000
  return cookie
}

/** The cookies of one preview session. */
export class CookieJar {
  #cookies = new Map<string, Cookie>()

  /** Keeps a cookie the app set (`Set-Cookie` on a response to `path`), or forgets it when it has expired. */
  set(text: string, path: string, now = Date.now()): void {
    const cookie = parseCookie(text, path, now)
    if (cookie) this.#keep(cookie, now)
  }

  /** What a page's script writes to `document.cookie`: it can't set HttpOnly, nor replace an HttpOnly cookie. */
  setFromScript(text: string, path: string, now = Date.now()): void {
    const cookie = parseCookie(text, path, now)
    if (!cookie || cookie.httpOnly) return
    if (this.#cookies.get(keyOf(cookie))?.httpOnly) return
    this.#keep(cookie, now)
  }

  /** The `Cookie` header of a request for `path`: longer paths first, as a browser sends them. */
  header(path: string, now = Date.now()): string {
    return this.#for(path, now, true)
  }

  /** What `document.cookie` reads on a page at `path`: the cookies without HttpOnly. */
  visible(path: string, now = Date.now()): string {
    return this.#for(path, now, false)
  }

  /** The cookies a page's script can see, to copy into the page (`visible` works on the copy, as on the jar). */
  forScript(now = Date.now()): Cookie[] {
    this.#expire(now)
    return [...this.#cookies.values()].filter((c) => !c.httpOnly)
  }

  /** Forgets every cookie: Reset, or another example. */
  clear(): void {
    this.#cookies.clear()
  }

  /** A jar holding these cookies (the page's copy). */
  static of(cookies: readonly Cookie[]): CookieJar {
    const jar = new CookieJar()
    for (const c of cookies) jar.#cookies.set(keyOf(c), c)
    return jar
  }

  #keep(cookie: Cookie, now: number): void {
    const key = keyOf(cookie)
    if (cookie.expires !== undefined && cookie.expires <= now) this.#cookies.delete(key)
    else this.#cookies.set(key, cookie)
  }

  #expire(now: number): void {
    for (const [key, c] of this.#cookies)
      if (c.expires !== undefined && c.expires <= now) this.#cookies.delete(key)
  }

  #for(path: string, now: number, httpOnly: boolean): string {
    this.#expire(now)
    return [...this.#cookies.values()]
      .filter((c) => (httpOnly || !c.httpOnly) && pathMatches(c.path, path))
      .sort((a, b) => b.path.length - a.path.length)
      .map((c) => (c.name ? `${c.name}=${c.value}` : c.value))
      .join('; ')
  }
}

const keyOf = (c: Cookie): string => `${c.path}\n${c.name}`

/** Narrows cookies that crossed a worker or frame boundary. */
export const isCookie = (v: unknown): v is Cookie =>
  typeof v === 'object' &&
  v !== null &&
  typeof Reflect.get(v, 'name') === 'string' &&
  typeof Reflect.get(v, 'value') === 'string' &&
  typeof Reflect.get(v, 'path') === 'string' &&
  typeof Reflect.get(v, 'httpOnly') === 'boolean' &&
  ['number', 'undefined'].includes(typeof Reflect.get(v, 'expires'))
