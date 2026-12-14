import { describe, expect, test } from 'bun:test'
import { STRICT_OPTIONS } from 'fyrqo-src/config/defaults.ts'
import { projectFiles } from '../src/playground/project.ts'
import { isLogLine, pageCookie } from '../src/playground/protocol.ts'
import { scanRouteFiles } from '../src/playground/routes.ts'

describe('a downloaded example builds with fyrqo build', () => {
  const out = projectFiles('fyrqo-x', { 'src/routes/+page.tsx': 'page' }, '0.10.0')
  test('its tsconfig has the options the build requires', () => {
    const options: unknown = JSON.parse(out['tsconfig.json'] ?? '{}').compilerOptions
    for (const name of STRICT_OPTIONS) expect(Reflect.get(Object(options), name)).toBe(true)
  })
  test('its config runs it on the TypeScript runtime, unless the example has a config', () => {
    expect(out['fyrqo.config.ts']).toContain('portable: false')
    const own = projectFiles('fyrqo-x', { 'fyrqo.config.ts': 'mine' }, '0.10.0')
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

test('a Set-Cookie of the app, as the page can set it: no HttpOnly, no Domain', () => {
  expect(pageCookie('sid=abc; Path=/; HttpOnly; Domain=example.com; SameSite=Lax')).toBe(
    'sid=abc; Path=/; SameSite=Lax',
  )
})

test('a terminal line is checked as it crosses from a worker', () => {
  expect(isLogLine({ source: 'request', level: 'info', text: 'GET /', status: 200, ms: 3 })).toBe(
    true,
  )
  expect(isLogLine({ source: 'console', level: 'info', text: 'x' })).toBe(false)
  expect(isLogLine({ source: 'server', level: 'loud', text: 'x' })).toBe(false)
  expect(isLogLine({ source: 'server', level: 'error', text: 'x', place: 'here' })).toBe(false)
})
