/**
 * Checks the built site (dist/static) and fails the build on what a reader or a crawler would trip over:
 *   - an internal link, asset, form, frame, srcset candidate, canonical or `#anchor` that points to nothing, on every
 *     page (the 404 and error pages too), relative links resolved against their page, and stylesheet imports and assets;
 *   - a page (not an error page) without a link preview image, or one whose image isn't a PNG in the output;
 *   - a page that is not an older docs page or an error page and is not indexable, not in sitemap.xml, or without a
 *     canonical link to itself;
 *   - an older docs page (`/docs/v0.6/…`) that is indexable, has no canonical link to an existing latest page,
 *     or is listed in sitemap.xml, llms.txt, llms-full.txt or search.json;
 *   - an e-mail address in the text of a page that Cloudflare would replace;
 *   - a missing or stale Markdown copy of the latest guides in the AI indexes;
 *   - a search.json that is not a list of every latest docs page, once each, at addresses that resolve;
 *   - a redirect in `_redirects` with a status that is not a redirect, to no page, or from an address that is a page
 *     (the redirect would hide it). A link to a redirect's source is a link to its target.
 * Runs after `fyrqo build` in `bun run build`.
 *   bun scripts/check-output.ts [dir]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { ADDRESS, EMAIL_OFF, EMAIL_ON } from '../src/lib/as-written.ts'
import { minorOf } from '../src/lib/docs-versions.ts'
import { SITE } from '../src/lib/site.ts'

/** One page of the output: its URL path, its HTML, and whether it is an error page (404, 500). */
interface Page {
  path: string
  html: string
  error: boolean
}

const ERROR_PAGE = /(^|\/)(404|500|error)(\/index)?\.html$/

/** Every prerendered page in `dir`, by URL path (`docs/signals.html` → `/docs/signals`). */
export function readPages(dir: string): Page[] {
  return (
    readdirSync(dir, { recursive: true })
      .map(String)
      // The playground's runtime (public/playground: the preview's host) is not a page of the site.
      .filter((f) => f.endsWith('.html') && !f.startsWith('playground/'))
      .map((f) => ({
        path: `/${f.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`.replace(
          /(.)\/$/,
          '$1',
        ),
        html: readFileSync(join(dir, f), 'utf8'),
        error: ERROR_PAGE.test(f),
      }))
  )
}

/** What a page holds that the checks read, parsed with an HTML tokenizer (not a pattern over the text). */
export interface Parsed {
  /** Every URL the page refers to, as written. */
  urls: string[]
  /** The ids and names an `#anchor` can reach. */
  ids: Set<string>
  /** `<meta name|property>` → content. */
  meta: Map<string, string>
  /** `<link rel>` → href, the first of each. */
  links: Map<string, string>
  /** The text that Cloudflare looks for e-mail addresses in. */
  text: string
}

/** The URLs of a srcset: the first word of each candidate. */
const srcset = (value: string): string[] =>
  value
    .split(',')
    .map((c) => c.trim().split(/\s+/)[0] ?? '')
    .filter(Boolean)

/** A page's references, ids, meta tags and links. */
export function parse(html: string): Parsed {
  const out: Parsed = { urls: [], ids: new Set(), meta: new Map(), links: new Map(), text: '' }
  let off = false
  let code = false
  const add = (v: string | null) => {
    if (v) out.urls.push(v)
  }
  new HTMLRewriter()
    .onDocument({
      comments({ text }) {
        if (text === EMAIL_OFF) off = true
        if (text === EMAIL_ON) off = false
      },
      text(chunk) {
        if (!off && !code) out.text += chunk.text
      },
    })
    .on('script, style', {
      element(el) {
        code = true
        el.onEndTag(() => {
          code = false
        })
      },
    })
    .on('*', {
      element(el) {
        const id = el.getAttribute('id')
        if (id) out.ids.add(id)
        if (el.tagName === 'a' && el.getAttribute('name'))
          out.ids.add(el.getAttribute('name') ?? '')
      },
    })
    .on('a[href], area[href], use[href]', { element: (el) => add(el.getAttribute('href')) })
    .on('link[href]', {
      element(el) {
        const href = el.getAttribute('href')
        const rel = el.getAttribute('rel') ?? ''
        add(href)
        if (href && !out.links.has(rel)) out.links.set(rel, href)
      },
    })
    .on('img, source, script, iframe, video, audio, track, embed', {
      element(el) {
        add(el.getAttribute('src'))
        for (const u of srcset(el.getAttribute('srcset') ?? '')) add(u)
        add(el.getAttribute('poster'))
      },
    })
    .on('form[action]', { element: (el) => add(el.getAttribute('action')) })
    .on('meta', {
      element(el) {
        const key = el.getAttribute('property') ?? el.getAttribute('name')
        const content = el.getAttribute('content')
        if (key && content !== null) out.meta.set(key, content)
        if (key === 'og:image' || key === 'twitter:image') add(content)
      },
    })
    .transform(html)
  return out
}

/** An internal reference as a path and an anchor, relative to the page at `from`; other origins are `undefined`. */
export function internal(url: string, from: string): { path: string; hash: string } | undefined {
  const site = new URL(SITE)
  let u: URL
  try {
    u = new URL(url, `${SITE}${from}`)
  } catch {
    return { path: url, hash: '' }
  }
  if (u.host !== site.host || !/^https?:$/.test(u.protocol)) return undefined
  return { path: u.pathname, hash: u.hash.slice(1) }
}

/** Internal URLs a page refers to (anchors and queries dropped): links, assets, forms, frames, preview images. */
export function internalUrls(html: string, from = '/'): string[] {
  return parse(html)
    .urls.map((u) => internal(u, from)?.path)
    .filter((u): u is string => u !== undefined)
}

/** Whether URL path `url` is served from `dir` (a page as `<path>.html` or `<path>/index.html`, else a file). */
export function resolves(dir: string, url: string): boolean {
  let path: string
  try {
    path = decodeURIComponent(url)
  } catch {
    return false
  }
  if (path === '/') return existsSync(join(dir, 'index.html'))
  const file = join(dir, path)
  return [`${file}.html`, join(file, 'index.html'), file].some(
    (f) => existsSync(f) && statSync(f).isFile(),
  )
}

/** The redirects of `_redirects`, source → target, and the problems of its lines. */
export function readRedirects(text: string): { rules: Map<string, string>; problems: string[] } {
  const rules = new Map<string, string>()
  const problems: string[] = []
  for (const line of text.split('\n')) {
    const [from, to, status = '301'] = line.trim().split(/\s+/)
    if (!from || from.startsWith('#')) continue
    if (!to) problems.push(`_redirects: ${from} has no target`)
    else if (!['301', '302', '307', '308'].includes(status))
      problems.push(`_redirects: ${from} → ${to} has status ${status}, not a redirect`)
    else rules.set(from.replace(/(.)\/$/, '$1'), to)
  }
  return { rules, problems }
}

/** The URLs of an llms file, by line: an exact address, not a substring of a longer one. */
const llmsUrls = (text: string): Set<string> =>
  new Set([...text.matchAll(/https?:\/\/[^\s)<>"']+/g)].map((m) => m[0].replace(/[.,;:]$/, '')))

const PNG = [0x89, 0x50, 0x4e, 0x47]

/** A search.json entry, as the docs search reads it. */
interface SearchEntry {
  url: string
}
const isEntry = (v: unknown): v is SearchEntry =>
  typeof v === 'object' && v !== null && typeof Reflect.get(v, 'url') === 'string'

/** Every problem in the build output at `dir`; empty when it is fine. */
export function checkOutput(dir: string): string[] {
  const problems: string[] = []
  const pages = readPages(dir)
  const read = (file: string): string =>
    existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : ''
  const sitemap = read('sitemap.xml')
  const listed = new Set([...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]))
  if (!read('robots.txt').split('\n').includes(`Sitemap: ${SITE}/sitemap.xml`))
    problems.push('robots.txt: does not name the sitemap of the site')
  const index = read('llms.txt')
  const full = read('llms-full.txt')
  const llms = llmsUrls(`${index}\n${full}`)
  const redirects = readRedirects(read('_redirects'))
  problems.push(...redirects.problems)
  const parsed = new Map(pages.map((p) => [p.path, parse(p.html)]))

  /** Where a path lands: itself when it is a file, else a redirect's target (a redirect over a page is reported below). */
  const land = (path: string): string =>
    resolves(dir, path) ? path : (redirects.rules.get(path.replace(/(.)\/$/, '$1')) ?? path)

  for (const page of pages) {
    const { path, error } = page
    const p = parsed.get(path)
    if (!p) continue
    for (const url of new Set(p.urls)) {
      const ref = internal(url, path)
      if (!ref) continue
      const target = land(ref.path)
      if (!resolves(dir, target)) {
        problems.push(`${path}: broken link ${url}`)
        continue
      }
      // An anchor must be an id on the page it points to. A hash of `key=value` pairs is a page's state (the
      // playground's example), not an anchor.
      if (ref.hash && !ref.hash.includes('=')) {
        const to = parsed.get(target.replace(/(.)\/$/, '$1'))
        let id = ref.hash
        try {
          id = decodeURIComponent(id)
        } catch {}
        if (to && !to.ids.has(id)) problems.push(`${path}: broken anchor ${url}`)
      }
    }

    const address = ADDRESS.exec(p.text)?.[0]
    if (address)
      problems.push(
        `${path}: Cloudflare would hide ${address} (use asWritten() of src/lib/as-written.ts)`,
      )

    // A page to share has a preview image; an error page is not shared.
    const image = p.meta.get('og:image')
    if (error) continue
    if (!image) problems.push(`${path}: no og:image`)
    else {
      const file = join(dir, internal(image, path)?.path ?? image)
      const bytes = existsSync(file) ? readFileSync(file).subarray(0, 4) : new Uint8Array()
      if (!PNG.every((b, i) => bytes[i] === b))
        problems.push(`${path}: og:image ${image} is not a PNG`)
    }

    const noindex = /noindex/.test(p.meta.get('robots') ?? '')
    const canonical = p.links.get('canonical')
    const canonicalPath = canonical ? internal(canonical, path)?.path : undefined
    if (minorOf(path) === undefined) {
      if (noindex) problems.push(`${path}: not indexable`)
      if (!listed.has(`${SITE}${path === '/' ? '' : path}`) && !listed.has(`${SITE}${path}`))
        problems.push(`${path}: not in sitemap.xml`)
      if (canonicalPath !== path)
        problems.push(`${path}: canonical ${canonical ?? '(none)'} is not the page itself`)
      continue
    }
    if (!noindex) problems.push(`${path}: older docs page without noindex`)
    if (!canonicalPath || minorOf(canonicalPath) !== undefined || !resolves(dir, canonicalPath))
      problems.push(`${path}: canonical ${canonical ?? '(none)'} is not a latest docs page`)
    if (listed.has(`${SITE}${path}`)) problems.push(`${path}: in sitemap.xml`)
    if (llms.has(`${SITE}${path}`) || llms.has(`${SITE}${path}.md`))
      problems.push(`${path}: in llms.txt or llms-full.txt`)
  }

  const latest = pages
    .filter((p) => p.path.startsWith('/docs') && minorOf(p.path) === undefined && !p.error)
    .map((p) => p.path)

  const links = [...index.matchAll(/^- \[.*?\]\(([^)]+\.md)\)/gm)].map((m) => m[1])
  const sources = [...full.matchAll(/^<!-- Source: (\S+) -->$/gm)]
  const expected = new Set(latest.map((p) => SITE + p))
  for (const path of latest) {
    const url = SITE + path
    const content = read(`${path.slice(1)}.md`).trim()
    if (!content) problems.push(`${path}.md: missing or empty`)
    if (links.filter((link) => link === `${url}.md`).length !== 1)
      problems.push(`llms.txt: ${path}.md is not listed once`)
    const position = sources.findIndex((m) => m[1] === url)
    const start = sources[position]
    if (!start || sources.some((m, i) => i > position && m[1] === url)) {
      problems.push(`llms-full.txt: ${path} is not listed once`)
    } else {
      const end = sources[position + 1]?.index
      const section = full.slice(start.index + start[0].length, end).trim()
      const copy = end === undefined ? section : section.replace(/\n---$/, '').trimEnd()
      if (copy !== content) problems.push(`llms-full.txt: stale copy of ${path}.md`)
    }
  }
  for (const link of links)
    if (link && !expected.has(link.slice(0, -3)))
      problems.push(`llms.txt: unexpected guide ${link}`)
  for (const [, url] of sources)
    if (url && !expected.has(url)) problems.push(`llms-full.txt: unexpected guide ${url}`)

  // The search index: every latest docs page once, each at an address that is a page, and nothing else.
  let search: unknown
  try {
    search = JSON.parse(read('search.json'))
  } catch {
    problems.push('search.json: missing or not JSON')
  }
  if (search !== undefined) {
    if (!Array.isArray(search) || !search.every(isEntry))
      problems.push('search.json: not a list of pages with a url')
    else {
      const urls = search.map((e) => e.url)
      for (const u of urls) {
        if (minorOf(u) !== undefined) problems.push(`${u}: in search.json`)
        else if (!resolves(dir, u)) problems.push(`search.json: ${u} is no page`)
      }
      for (const u of latest)
        if (urls.filter((x) => x === u).length !== 1)
          problems.push(`search.json: ${u} is not listed once`)
    }
  }

  // A missed @import can point at a source file that was never published.
  const references = /url\(\s*['"]?([^'")]+)['"]?\s*\)|@import\s+['"]([^'"]+)['"]/gi
  for (const f of readdirSync(dir, { recursive: true }).map(String)) {
    if (!f.endsWith('.css')) continue
    const from = `/${f}`
    for (const m of read(f).matchAll(references)) {
      const u = m[1] ?? m[2] ?? ''
      if (u.startsWith('data:') || u.startsWith('#')) continue
      const ref = internal(u, from)
      if (ref && !resolves(dir, ref.path)) problems.push(`${from}: broken ${m[0]}`)
    }
  }

  for (const [from, to] of redirects.rules) {
    if (!/^https?:/.test(to) && !resolves(dir, to))
      problems.push(`_redirects: ${from} → ${to}, which is no page`)
    if (resolves(dir, from))
      problems.push(`_redirects: ${from} is a page, which the redirect would hide`)
  }
  return problems
}

if (import.meta.main) {
  const dir = process.argv[2] ?? join(import.meta.dir, '..', 'dist', 'static')
  if (!existsSync(dir)) throw new Error(`check-output: ${dir} is missing; run fyrqo build first`)
  const problems = checkOutput(dir)
  const pages = readPages(dir)
  if (problems.length) {
    console.error(`check-output: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`)
    process.exit(1)
  }
  const older = pages.filter((p) => minorOf(p.path) !== undefined).length
  console.log(
    `check-output: ${pages.length} pages (${older} older docs), links, anchors, og images, search and indexing fine`,
  )
}
