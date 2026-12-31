import { afterAll, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { asWritten } from '../src/lib/as-written.ts'
import { SITE } from '../src/lib/site.ts'
import { checkOutput, internalUrls, readPages, readRedirects, resolves } from './check-output.ts'

const dirs: string[] = []
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true })
})

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const noindex = '<meta name="robots" content="noindex">'
const canonical = (to: string) => `<link rel="canonical" href="${SITE}${to}">`

/** A fixture site of its own for each test: `put` writes a file, `page` a page with its preview image. */
function site() {
  const dir = mkdtempSync(join(tmpdir(), 'fyrqo-site-output-'))
  dirs.push(dir)
  const put = (file: string, body: string | Uint8Array): void => {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), body)
  }
  const page = (path: string, head: string, body = ''): void => {
    const og = `og${path === '/' ? '/index' : path}.png`
    put(og, PNG)
    put(
      path === '/' ? 'index.html' : `${path.slice(1)}.html`,
      `<html><head><meta property="og:image" content="${SITE}/${og}">${head}</head><body>${body}</body></html>`,
    )
  }
  return { dir, put, page }
}

/** A consistent site: home, two latest docs pages, an older one, its search index, sitemap, llms files. */
const guides = `- [Docs](${SITE}/docs.md)\n- [Signals](${SITE}/docs/signals.md)`
function consistent() {
  const s = site()
  s.page(
    '/',
    canonical('/'),
    '<a href="/docs">Docs</a><a href="https://example.com">x</a><a href="/old">moved</a>',
  )
  s.page(
    '/docs',
    canonical('/docs'),
    '<h2 id="a">A</h2><a href="/docs/signals#b">Signals</a><a href="/docs/v0.6/signals">0.6</a>',
  )
  s.page(
    '/docs/signals',
    `${canonical('/docs/signals')}<link rel="alternate" href="/docs/signals.md">`,
    '<h2 id="b">B</h2><a href="/docs#a">x</a><a href="#b">here</a><a href="/docs#example=x">state</a><img srcset="/i-1.png 1x, /i-2.png 2x" alt="">',
  )
  s.put('i-1.png', PNG)
  s.put('i-2.png', PNG)
  s.put('docs.md', '# Docs')
  s.put('docs/signals.md', '# Signals')
  s.page(
    '/docs/v0.6/signals',
    noindex + canonical('/docs/signals'),
    '<a href="/docs/signals">latest</a>',
  )
  s.put(
    'sitemap.xml',
    ['/', '/docs', '/docs/signals'].map((p) => `<url><loc>${SITE}${p}</loc></url>`).join(''),
  )
  s.put('robots.txt', `User-agent: *\nSitemap: ${SITE}/sitemap.xml\n`)
  s.put('llms.txt', guides)
  s.put(
    'llms-full.txt',
    '<!-- Source: ' +
      SITE +
      '/docs -->\n\n# Docs\n\n---\n\n<!-- Source: ' +
      SITE +
      '/docs/signals -->\n\n# Signals\n',
  )
  s.put('search.json', JSON.stringify([{ url: '/docs' }, { url: '/docs/signals' }]))
  s.put('_redirects', '# comment\n/old /docs 301\n/old/ /docs 301\n')
  s.put('404.html', '<html><body><a href="/">home</a></body></html>')
  return s
}

describe('checkOutput', () => {
  test('a consistent site passes, its 404 page included', () => {
    const s = consistent()
    expect(checkOutput(s.dir)).toEqual([])
    expect(
      readPages(s.dir)
        .map((p) => p.path)
        .sort(),
    ).toEqual(['/', '/404', '/docs', '/docs/signals', '/docs/v0.6/signals'])
  })

  test('checks both AI indexes against the built guides and their Markdown twins', () => {
    const s = consistent()
    s.put('docs/signals.md', '# New title')
    s.put('llms.txt', `${guides}\n${guides}`)
    expect(checkOutput(s.dir).sort()).toEqual(
      [
        'llms.txt: /docs.md is not listed once',
        'llms.txt: /docs/signals.md is not listed once',
        'llms-full.txt: stale copy of /docs/signals.md',
      ].sort(),
    )
  })

  test('finds broken links, anchors and assets, on error pages too', () => {
    const s = consistent()
    s.put(
      '404.html',
      '<html><body><a href="/gone">x</a><img src="/missing.png" alt=""></body></html>',
    )
    s.page(
      '/docs',
      canonical('/docs'),
      '<a href="/docs/signals#nope">x</a><a href="/docs/100%">y</a><form action="/send"></form>',
    )
    s.put('_fyrqo/site.css', '@layer base;@import "./missing.css";a{background:url(/font.woff2)}')
    expect(checkOutput(s.dir).sort()).toEqual(
      [
        '/404: broken link /gone',
        '/404: broken link /missing.png',
        '/docs: broken anchor /docs/signals#nope',
        '/docs: broken link /docs/100%',
        '/docs: broken link /send',
        '/_fyrqo/site.css: broken url(/font.woff2)',
        '/_fyrqo/site.css: broken @import "./missing.css"',
        '/docs/signals: broken anchor /docs#a',
      ].sort(),
    )
  })

  test('finds an e-mail address that Cloudflare would replace', () => {
    const s = consistent()
    const code = '<code>to: me@acme.example</code>'
    s.page('/docs', canonical('/docs'), `${asWritten(code)}<p id="a">fyrqo@latest</p>`)
    expect(checkOutput(s.dir)).toEqual([])
    s.page('/docs', canonical('/docs'), `<p id="a"></p>${code}<script>'a@b.example'</script>`)
    expect(checkOutput(s.dir)).toEqual([
      '/docs: Cloudflare would hide me@acme.example (use asWritten() of src/lib/as-written.ts)',
    ])
  })

  test('finds older pages that are indexable or listed, and a latest page that is not', () => {
    const s = consistent()
    s.page('/docs/v0.6/islands', canonical('/docs/v0.6/signals'))
    s.page('/docs/v0.6/routing', noindex + canonical('/docs/gone'))
    s.put('docs/v0.6/bare.html', `<html><head>${noindex}${canonical('/docs')}</head></html>`)
    s.page('/brand', noindex)
    s.put(
      'sitemap.xml',
      ['/', '/docs', '/docs/v0.6/islands'].map((p) => `<url><loc>${SITE}${p}</loc></url>`).join(''),
    )
    s.put('llms.txt', `${guides}\n${SITE}/docs/v0.6/routing.md`)
    s.put('search.json', JSON.stringify([{ url: '/docs' }, { url: '/docs/v0.6/routing' }]))
    expect(checkOutput(s.dir).sort()).toEqual(
      [
        '/brand: not indexable',
        '/brand: canonical (none) is not the page itself',
        '/brand: not in sitemap.xml',
        '/docs/signals: not in sitemap.xml',
        '/docs/v0.6/bare: no og:image',
        '/docs/v0.6/islands: older docs page without noindex',
        `/docs/v0.6/islands: canonical ${SITE}/docs/v0.6/signals is not a latest docs page`,
        '/docs/v0.6/islands: in sitemap.xml',
        `/docs/v0.6/routing: broken link ${SITE}/docs/gone`,
        `/docs/v0.6/routing: canonical ${SITE}/docs/gone is not a latest docs page`,
        '/docs/v0.6/routing: in llms.txt or llms-full.txt',
        '/docs/v0.6/routing: in search.json',
        'search.json: /docs/signals is not listed once',
      ].sort(),
    )
  })

  test('an og image that is not a PNG, a search index that is not a list, and bad redirects', () => {
    const s = consistent()
    s.put('og/docs.png', 'not a png')
    s.put('search.json', '{"url": "/docs"}')
    s.put(
      '_redirects',
      '/docs/v0.5 /docs/v0.5/introduction 301\n/docs/signals/ /docs 301\n/x /docs 200\n',
    )
    expect(checkOutput(s.dir).sort()).toEqual(
      [
        `/docs: og:image ${SITE}/og/docs.png is not a PNG`,
        '/: broken link /old',
        '_redirects: /docs/signals is a page, which the redirect would hide',
        '_redirects: /docs/v0.5 → /docs/v0.5/introduction, which is no page',
        '_redirects: /x → /docs has status 200, not a redirect',
        'search.json: not a list of pages with a url',
      ].sort(),
    )
  })
})

describe('link helpers', () => {
  test('internalUrls: site links, assets, frames, forms, srcsets and previews, relative ones resolved', () => {
    const html = `<a href="/docs#x" data-x="a>b">a</a><a href="#top">b</a><a href="//cdn.example/x">c</a>
      <link rel="modulepreload" href="/_fyrqo/a.js"><img src="/i.png" srcset="/i2.png 2x" alt=""><script src="/s.js"></script>
      <iframe src="frame"></iframe><svg><use href="/icons.svg#i"></use></svg>
      <meta property="og:image" content="${SITE}/og/x.png"><a href="${SITE}/brand?x=1">d</a>`
    expect(internalUrls(html, '/docs/signals').sort()).toEqual(
      [
        '/docs',
        '/docs/signals',
        '/brand',
        '/_fyrqo/a.js',
        '/i.png',
        '/i2.png',
        '/s.js',
        '/docs/frame',
        '/icons.svg',
        '/og/x.png',
      ].sort(),
    )
  })

  test('resolves: pages by .html, files as they are, a malformed address as nothing', () => {
    const s = consistent()
    expect(resolves(s.dir, '/')).toBe(true)
    expect(resolves(s.dir, '/docs')).toBe(true)
    expect(resolves(s.dir, '/docs/signals.md')).toBe(true)
    expect(resolves(s.dir, '/docs/v0.6')).toBe(false)
    expect(resolves(s.dir, '/missing')).toBe(false)
    expect(resolves(s.dir, '/100%')).toBe(false)
  })

  test('readRedirects: comments skipped, a trailing slash folded, the status checked', () => {
    const { rules, problems } = readRedirects('# x\n/a /b 301\n/a/ /b 301\n/c /d 200\n/e\n')
    expect([...rules]).toEqual([['/a', '/b']])
    expect(problems).toEqual([
      '_redirects: /c → /d has status 200, not a redirect',
      '_redirects: /e has no target',
    ])
  })
})
