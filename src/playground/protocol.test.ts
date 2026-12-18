import { expect, test } from 'bun:test'
import { previewUrl } from './protocol.ts'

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
