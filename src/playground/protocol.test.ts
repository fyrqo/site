import { expect, test } from 'bun:test'
import { previewUrl, RUNTIME, runtimeModule } from './protocol.ts'

test('the preview reuses shared entries and restricts worker and browser imports to their side', () => {
  for (const spec of ['fyrqo', 'fyrqo/store', 'fyrqo/navigation', 'fyrqo/fmt']) {
    const url = runtimeModule(spec, 'server')
    expect(url?.startsWith(`${RUNTIME}/shared/`)).toBe(true)
    expect(runtimeModule(spec, 'client')).toBe(url)
  }
  for (const spec of ['fyrqo/server', 'fyrqo/config', 'fyrqo/openapi', '@fyrqo/server/runtime']) {
    expect(runtimeModule(spec, 'client')).toBeUndefined()
    expect(runtimeModule(spec, 'server')?.startsWith(`${RUNTIME}/server/`)).toBe(true)
  }
  expect(runtimeModule('@fyrqo/dom', 'client')).toBe(`${RUNTIME}/client/dom.js`)
  expect(runtimeModule('@fyrqo/dom', 'server')).toBeUndefined()
  expect(runtimeModule('../server/fyrqo-server', 'client')).toBeUndefined()
  expect(runtimeModule('unknown', 'server')).toBeUndefined()
})

test('preview navigation stays in its own session after normalization', () => {
  const origin = 'https://example.test'
  const base = '/playground/preview/session'
  const url = (path: string) => previewUrl(origin, base, path).href
  expect(url('page?q=a#id')).toBe(`${origin + base}/page?q=a#id`)
  for (const path of ['/../other', '/%2e%2e/other', '/section/../../other']) {
    expect(url(path)).toBe(`${origin + base}/`)
  }
  expect(url('//other.test')).toStartWith(`${origin + base}/`)
  expect(() => previewUrl('file:///tmp', base, '/')).toThrow()
})
