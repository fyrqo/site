import { afterAll, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { SITE } from '../src/lib/site.ts'
import { checkOutput, internalUrls, readPages, resolves } from './check-output.ts'

const dir = mkdtempSync(join(tmpdir(), 'fyrqo-site-output-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function put(file: string, body: string | Uint8Array): void {
  mkdirSync(dirname(join(dir, file)), { recursive: true })
  writeFileSync(join(dir, file), body)
}

/** A page with its preview image, plus `head` and `body`. */
function page(path: string, head: string, body = ''): void {
  const og = `og${path === '/' ? '/index' : path}.png`
  put(og, PNG)
  put(
    path === '/' ? 'index.html' : `${path.slice(1)}.html`,
    `<html><head><meta property="og:image" content="${SITE}/${og}">${head}</head><body>${body}</body></html>`,
  )
}

const noindex = '<meta name="robots" content="noindex">'
const canonical = (to: string) => `<link rel="canonical" href="${SITE}${to}">`

describe('checkOutput', () => {
  test('a consistent site passes', () => {
    page('/', '', '<a href="/docs">Docs</a><a href="https://example.com">x</a>')
    page('/docs', '', '<a href="/docs/signals#a">Signals</a><a href="/docs/v0.6/signals">0.6</a>')
    page('/docs/signals', '<link rel="alternate" href="/docs/signals.md">', '<a href="/docs">x</a>')
    put('docs/signals.md', '# Signals')
    page(
      '/docs/v0.6/signals',
      noindex + canonical('/docs/signals'),
      '<a href="/docs/v0.6/introduction">home</a><a href="/docs/signals">latest</a>',
    )
    page('/docs/v0.6/introduction', noindex + canonical('/docs'))
    put(
      'sitemap.xml',
      ['/', '/docs', '/docs/signals'].map((p) => `<url><loc>${SITE}${p}</loc></url>`).join(''),
    )
    put('llms.txt', `- [Signals](${SITE}/docs/signals.md)`)
    put('llms-full.txt', `<!-- Source: ${SITE}/docs/signals -->`)
    put('search.json', JSON.stringify([{ slug: '' }, { slug: 'signals' }]))
    put(
      '_redirects',
      '# comment\n/docs/v0.6 /docs/v0.6/introduction 301\n/docs/v0.6/ /docs/v0.6/introduction 301\n',
    )
    expect(checkOutput(dir)).toEqual([])
    expect(
      readPages(dir)
        .map((p) => p.path)
        .sort(),
    ).toEqual(['/', '/docs', '/docs/signals', '/docs/v0.6/introduction', '/docs/v0.6/signals'])
  })

  test('finds broken links, missing images, and older pages that are indexable or listed', () => {
    page('/docs/v0.6/islands', canonical('/docs/v0.6/signals'), '<a href="/docs/v0.6/nope">x</a>')
    page('/docs/v0.6/routing', noindex + canonical('/docs/gone'))
    put('docs/v0.6/bare.html', `<html><head>${noindex}${canonical('/docs')}</head></html>`)
    put(
      'sitemap.xml',
      ['/', '/docs', '/docs/v0.6/islands'].map((p) => `<url><loc>${SITE}${p}</loc></url>`).join(''),
    )
    put('search.json', JSON.stringify([{ slug: 'v0.6/routing' }]))
    put('_redirects', '/docs/v0.5 /docs/v0.5/introduction 301\n/docs/signals/ /docs 301\n')
    expect(checkOutput(dir).sort()).toEqual(
      [
        '_redirects: /docs/v0.5 → /docs/v0.5/introduction, which is no page',
        '_redirects: /docs/signals/ is a page, which the redirect would hide',
        '/docs/signals: not in sitemap.xml',
        '/docs/v0.6/bare: no og:image',
        '/docs/v0.6/islands: broken link /docs/v0.6/nope',
        '/docs/v0.6/islands: older docs page without noindex',
        `/docs/v0.6/islands: canonical ${SITE}/docs/v0.6/signals is not a latest docs page`,
        '/docs/v0.6/islands: in sitemap.xml',
        '/docs/v0.6/routing: broken link /docs/gone',
        `/docs/v0.6/routing: canonical ${SITE}/docs/gone is not a latest docs page`,
        '/docs/v0.6/routing: in search.json',
      ].sort(),
    )
  })
})

describe('link helpers', () => {
  test('internalUrls: site links, assets and preview images, without anchors or other origins', () => {
    const html = `<a href="/docs#x">a</a><a href="#top">b</a><a href="//cdn.example/x">c</a>
      <link rel="modulepreload" href="/_fyrqo/a.js"><img src="/i.png" alt=""><script src="/s.js"></script>
      <meta property="og:image" content="${SITE}/og/x.png"><a href="${SITE}/brand?x=1">d</a>`
    expect(internalUrls(html)).toEqual([
      '/docs',
      '/brand',
      '/_fyrqo/a.js',
      '/i.png',
      '/s.js',
      '/og/x.png',
    ])
  })

  test('resolves: pages by .html, files as they are', () => {
    expect(resolves(dir, '/')).toBe(true)
    expect(resolves(dir, '/docs')).toBe(true)
    expect(resolves(dir, '/docs/signals.md')).toBe(true)
    expect(resolves(dir, '/docs/v0.6')).toBe(false)
    expect(resolves(dir, '/missing')).toBe(false)
  })
})
