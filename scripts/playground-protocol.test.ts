import { describe, expect, test } from 'bun:test'
import { STRICT_OPTIONS } from 'fyrqo-src/config/defaults.ts'
import { FYRQO_VERSION } from '../src/generated/version.ts'
import { CookieJar, defaultPath, parseCookie, pathMatches } from '../src/playground/cookies.ts'
import { projectFiles } from '../src/playground/project.ts'
import { isLogLine } from '../src/playground/protocol.ts'
import { scanRouteFiles } from '../src/playground/routes.ts'

describe('a downloaded example builds with fyrqo build', () => {
  const out = projectFiles('fyrqo-x', { 'src/routes/+page.tsx': 'page' }, FYRQO_VERSION)
  test('its tsconfig has the options the build requires', () => {
    const options: unknown = JSON.parse(out['tsconfig.json'] ?? '{}').compilerOptions
    expect(STRICT_OPTIONS.length).toBeGreaterThan(0)
    for (const name of STRICT_OPTIONS) expect(Reflect.get(Object(options), name)).toBe(true)
  })
  test('its config runs it on the TypeScript runtime, unless the example has a config', () => {
    expect(out['fyrqo.config.ts']).toContain('portable: false')
    const own = projectFiles('fyrqo-x', { 'fyrqo.config.ts': 'mine' }, FYRQO_VERSION)
    expect(own['fyrqo.config.ts']).toBe('mine')
  })
})

test('the +loading pages, with the URL of their folder, deepest first', () => {
  const scan = scanRouteFiles([
    'src/routes/+page.tsx',
    'src/routes/+loading.tsx',
    'src/routes/(shop)/cart/+loading.tsx',
    'src/routes/(shop)/cart/+page.tsx',
  ])
  expect(scan.loading).toEqual([
    { pattern: '/cart', file: 'src/routes/(shop)/cart/+loading.tsx' },
    { pattern: '/', file: 'src/routes/+loading.tsx' },
  ])
})

describe("the preview's cookie jar: the app's cookies, apart from the site's", () => {
  const now = 1_000_000
  test('a cookie goes with requests under its path, longer paths first', () => {
    const jar = new CookieJar()
    jar.set('sid=abc; Path=/; HttpOnly; Domain=example.com; SameSite=Lax', '/login', now)
    jar.set('cart=2; Path=/shop', '/shop/x', now)
    jar.set('tab=1', '/shop/list/x', now)
    expect(jar.header('/', now)).toBe('sid=abc')
    expect(jar.header('/shop/list', now)).toBe('tab=1; cart=2; sid=abc')
    expect(jar.header('/shopping', now)).toBe('sid=abc')
  })
  test('HttpOnly hides a cookie from the page, which can neither set nor replace one', () => {
    const jar = new CookieJar()
    jar.set('sid=abc; HttpOnly', '/', now)
    jar.setFromScript('sid=stolen', '/', now)
    jar.setFromScript('theme=dark; path=/; max-age=60', '/', now)
    expect(jar.visible('/', now)).toBe('theme=dark')
    expect(jar.header('/', now)).toBe('sid=abc; theme=dark')
    expect(CookieJar.of(jar.forScript(now)).visible('/', now)).toBe('theme=dark')
  })
  test('Max-Age and Expires end a cookie; Max-Age wins; clear forgets every one', () => {
    const jar = new CookieJar()
    jar.set('a=1; Max-Age=10', '/', now)
    jar.set('b=1; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=100', '/', now)
    jar.set('c=1; Expires=Thu, 01 Jan 1970 00:00:00 GMT', '/', now)
    expect(jar.header('/', now)).toBe('a=1; b=1')
    jar.set('b=; Max-Age=0', '/', now)
    expect(jar.header('/', now)).toBe('a=1')
    expect(jar.header('/', now + 10_000)).toBe('')
    jar.set('a=1', '/', now)
    jar.clear()
    expect(jar.header('/', now)).toBe('')
  })
  test("the default path is the request's directory, and paths match on whole segments", () => {
    expect(defaultPath('/a/b/c')).toBe('/a/b')
    expect(defaultPath('/a')).toBe('/')
    expect(pathMatches('/a', '/a/b')).toBe(true)
    expect(pathMatches('/a', '/ab')).toBe(false)
    expect(pathMatches('/a/', '/a/b')).toBe(true)
    expect(parseCookie(';', '/', now)).toBeUndefined()
  })
})

test('a terminal line is checked as it crosses from a worker', () => {
  expect(isLogLine({ source: 'request', level: 'info', text: 'GET /', status: 200, ms: 3 })).toBe(
    true,
  )
  expect(isLogLine({ source: 'console', level: 'info', text: 'x' })).toBe(false)
  expect(isLogLine({ source: 'server', level: 'loud', text: 'x' })).toBe(false)
  expect(isLogLine({ source: 'server', level: 'error', text: 'x', place: 'here' })).toBe(false)
})
