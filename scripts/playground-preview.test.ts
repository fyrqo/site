import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { allowedParent } from '../src/playground/host.ts'
import {
  decodeShared,
  encodeShared,
  SHARED_MAX_FILES,
  safePath,
} from '../src/playground/project.ts'
import {
  appPath,
  isFromHost,
  isToHost,
  previewOrigin,
  RUNTIME,
} from '../src/playground/protocol.ts'
import { NARROW } from '../src/playground/regions.ts'
import { bridgeTag, prefixLinks, safeCut } from '../src/playground/rewrite.ts'

const base = '/playground/preview/abc'

describe("the preview keeps the app's links in its prefix", () => {
  test('URL attributes, srcset candidates and a refresh meta, not //hosts, the runtime or the preview itself', () => {
    const html = `<a href="/about">a</a><img src="/a.png" srcset="/a.png 1x, /b.png 2x" alt="">
<form action="/send"></form><video poster="/p.jpg"></video><meta http-equiv="refresh" content="0;url=/next">
<a href="//cdn.example/x">c</a><script src="${RUNTIME}/client/router.js"></script><a href="${base}/x">d</a>`
    const out = prefixLinks(html, base)
    for (const path of ['/about', '/a.png', '/send', '/p.jpg', '/next'])
      expect(out).toContain(`${base}${path}`)
    expect(out).toContain(`srcset="${base}/a.png 1x, ${base}/b.png 2x"`)
    expect(out).toContain('href="//cdn.example/x"')
    expect(out).toContain(`src="${RUNTIME}/client/router.js"`)
    expect(out).toContain(`href="${base}/x"`)
    expect(out).not.toContain(`${base}${base}`)
  })
  test('code in script, pre and code is left as it is', () => {
    const html = `<pre><a href="/about"></pre><script>const s = ' href="/x"'</script><code> src="/y"</code>`
    expect(prefixLinks(html, base)).toBe(html)
  })
  test('a chunk is cut before a tag still open, however far back it starts', () => {
    const text = `<p>hello</p><a class="pm-nav-link" data-x="${'y'.repeat(40)}" href="`
    expect(text.slice(safeCut(text))).toStartWith('<a class=')
    expect(safeCut('<p>done</p>')).toBe('<p>done</p>'.length)
    const script = '<p>x</p><script>if (a < b) {'
    expect(script.slice(safeCut(script))).toStartWith('<script>')
  })
  test('the bridge tag carries the base and the cookies, escaped', () => {
    expect(bridgeTag(base, '[{"name":"a&b"}]')).toBe(
      `<script src="${RUNTIME}/client/console-bridge.js" data-base="${base}" data-cookies="[{&quot;name&quot;:&quot;a&amp;b&quot;}]"></script>`,
    )
  })
  test("the app's path of a preview address, hash and query kept", () => {
    expect(appPath(new URL(`https://x.dev${base}`), base)).toBe('/')
    expect(appPath(new URL(`https://x.dev${base}?q=1`), base)).toBe('/?q=1')
    expect(appPath(new URL(`https://x.dev${base}/posts/1?x#top`), base)).toBe('/posts/1?x#top')
    expect(appPath(new URL(`https://x.dev${base}d/x`), base)).toBeUndefined()
    expect(appPath(new URL('https://x.dev/about'), base)).toBeUndefined()
  })
})

describe('the host answers only the playground that framed it', () => {
  const site = 'https://www.fyrqo.com'
  test("its own origin, the site's, or local ones while it is local itself", () => {
    expect(allowedParent(site, 'https://preview.fyrqo.dev', site)).toBe(true)
    expect(allowedParent('https://preview.fyrqo.dev', 'https://preview.fyrqo.dev', site)).toBe(true)
    expect(allowedParent('https://evil.example', 'https://preview.fyrqo.dev', site)).toBe(false)
    expect(allowedParent('https://evil.example', site, site)).toBe(false)
    expect(allowedParent('http://localhost:4391', 'http://127.0.0.1:4391', site)).toBe(true)
    expect(allowedParent('http://localhost:4391', site, site)).toBe(false)
    // A name under localhost is this machine too (a second local origin that works over IPv4 and IPv6 alike).
    expect(allowedParent('http://localhost:4391', 'http://preview.localhost:4391', site)).toBe(true)
    expect(allowedParent('http://preview.localhost:4391', site, site)).toBe(false)
    expect(
      allowedParent('http://localhost.evil.example', 'http://preview.localhost:4391', site),
    ).toBe(false)
    expect(allowedParent('https://www.fyrqo.com/path', site, site)).toBe(false)
    expect(allowedParent('not a url', site, site)).toBe(false)
  })
  test('the site runs its preview apart, and any other address of the build on its own', () => {
    const apart = 'https://preview.fyrqo.dev'
    expect(previewOrigin(apart, site, site)).toBe(apart)
    expect(previewOrigin('', site, site)).toBe(site)
    // A preview deployment, the origin apart itself, this machine: its host would not take the site's code there.
    for (const own of ['https://abc123.preview.fyrqo.dev', apart, 'http://localhost:3000'])
      expect(previewOrigin(apart, own, site)).toBe(own)
    // Two addresses of this machine (e2e).
    expect(previewOrigin('http://preview.localhost:4391', 'http://localhost:4391', site)).toBe(
      'http://preview.localhost:4391',
    )
    // Wherever a page's preview runs, the host there takes that page.
    for (const own of [site, apart, 'https://abc123.preview.fyrqo.dev', 'http://localhost:3000'])
      expect(allowedParent(own, previewOrigin(apart, own, site), site)).toBe(true)
  })
  test('messages are checked as they cross', () => {
    expect(isToHost({ type: 'mode', mode: 'dark' })).toBe(true)
    expect(isToHost({ type: 'mode', mode: '' })).toBe(true)
    expect(isToHost({ type: 'mode', mode: 'dark;x' })).toBe(false)
    expect(isFromHost({ type: 'started' })).toBe(true)
    expect(isToHost({ type: 'navigate', path: '/x' })).toBe(true)
    expect(isToHost({ type: 'fetch', id: 1, path: '/', method: 'DELETE' })).toBe(false)
    expect(isToHost({ type: 'eval', code: 'x' })).toBe(false)
    expect(isFromHost({ type: 'loaded', id: 1, routes: ['/'] })).toBe(true)
    expect(isFromHost({ type: 'loaded', id: 1, routes: [1] })).toBe(false)
    expect(isFromHost({ type: 'location', path: 3 })).toBe(false)
  })
})

describe('a shared link is checked before it is opened', () => {
  test('paths stay inside the project', () => {
    expect(safePath('src/routes/+page.tsx')).toBe(true)
    expect(safePath('src/routes/[slug]/+page.tsx')).toBe(true)
    for (const bad of ['../x', '/etc/passwd', 'a/../b', 'a\\b', '', 'a//b', '.git/hooks/x/..'])
      expect(safePath(bad)).toBe(false)
  })
  test('a link with a path outside the project, too many files or damaged bytes is refused', async () => {
    const ok = await encodeShared({
      example: 'counter',
      files: { 'src/a.ts': 'x' },
      open: 'src/a.ts',
    })
    expect(await decodeShared(`#example=counter&${ok}`)).toEqual({
      example: 'counter',
      files: { 'src/a.ts': 'x' },
      folders: [],
      open: 'src/a.ts',
    })
    const out = await encodeShared({
      example: 'counter',
      files: { '../../.bashrc': 'x' },
      open: 'x',
    })
    expect(await decodeShared(`#${out}`)).toBe('bad paths')
    const many: Record<string, string> = {}
    for (let i = 0; i <= SHARED_MAX_FILES; i++) many[`src/f${i}.ts`] = ''
    expect(
      await decodeShared(`#${await encodeShared({ example: 'x', files: many, open: '' })}`),
    ).toBe('too large')
    expect(await decodeShared('#code=!!!')).toBe('damaged')
    expect(await decodeShared('#example=counter')).toBeUndefined()
  })
  test('a link that unpacks past the limit is refused without unpacking it all', async () => {
    const big = await encodeShared({
      example: 'x',
      files: { 'src/a.ts': 'a'.repeat(3 * 1024 * 1024) },
      open: '',
    })
    expect(big.length).toBeLessThan(20_000)
    expect(await decodeShared(`#${big}`)).toBe('too large')
  })
})

test('the style sheet and the script lay a phone out below the same width', () => {
  const css = readFileSync(new URL('../src/styles/playground.css', import.meta.url), 'utf8')
  const widths = [...css.matchAll(/@media (\([^)]*\))/g)].map((m) => m[1])
  expect(widths.length).toBeGreaterThan(0)
  expect(new Set(widths)).toEqual(new Set([NARROW]))
})
