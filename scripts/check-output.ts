/**
 * Checks the built site (dist/static) and fails the build on what a reader or a crawler would trip over:
 *   - an internal link, asset or canonical that points to no file (the version menu's links included);
 *   - a page without a link preview image, or one whose image isn't a PNG in the output;
 *   - an older docs page (`/docs/v0.6/…`) that is indexable, has no canonical link to an existing latest page,
 *     or is listed in sitemap.xml, llms.txt, llms-full.txt or search.json;
 *   - a latest docs page that isn't indexable or isn't in the sitemap;
 *   - a redirect in `_redirects` to no page, or from an address that is a page (the redirect would hide it).
 * Runs after `fyrqo build` and scripts/sitemap.ts in `bun run build`.
 *   bun scripts/check-output.ts [dir]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { minorOf } from '../src/lib/docs-versions.ts'
import { SITE } from '../src/lib/site.ts'

/** One page of the output: its URL path and its HTML. */
interface Page {
  path: string
  html: string
}

/** Links that lead to the 404 page on purpose: the showcase's navigation lab shows one (NavLab.tsx). */
const EXPECTED_404 = new Set(['/missing-page'])

const ERROR_PAGE = /(^|\/)(404|500|error)(\/index)?\.html$/

/** Every prerendered page in `dir`, by URL path (`docs/signals.html` → `/docs/signals`). */
export function readPages(dir: string): Page[] {
  return readdirSync(dir, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.html') && !ERROR_PAGE.test(f))
    .map((f) => ({
      path: `/${f.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`.replace(
        /(.)\/$/,
        '$1',
      ),
      html: readFileSync(join(dir, f), 'utf8'),
    }))
}

const attr = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]?.replaceAll('&amp;', '&')

/** The tags `<name …>` of a page. */
const tags = (html: string, name: string): string[] =>
  html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? []

/** Internal URLs a page refers to: links, assets, its canonical and its preview image (SITE made relative). */
export function internalUrls(html: string): string[] {
  const urls = [
    ...tags(html, 'a').map((t) => attr(t, 'href')),
    ...tags(html, 'link').map((t) => attr(t, 'href')),
    ...['img', 'script', 'source'].flatMap((n) => tags(html, n).map((t) => attr(t, 'src'))),
    ...tags(html, 'meta')
      .filter((t) => /property="og:image"|name="twitter:image"/.test(t))
      .map((t) => attr(t, 'content')),
  ]
  return urls
    .filter((u): u is string => Boolean(u))
    .map((u) => (u.startsWith(`${SITE}/`) || u === SITE ? u.slice(SITE.length) || '/' : u))
    .filter((u) => u.startsWith('/') && !u.startsWith('//'))
    .map((u) => u.replace(/[?#].*$/, ''))
}

/** Whether URL path `url` is served from `dir` (a page as `<path>.html` or `<path>/index.html`, else a file). */
export function resolves(dir: string, url: string): boolean {
  const path = decodeURIComponent(url)
  if (path === '/') return existsSync(join(dir, 'index.html'))
  const file = join(dir, path)
  return [`${file}.html`, join(file, 'index.html'), file].some(
    (f) => existsSync(f) && statSync(f).isFile(),
  )
}

const meta = (html: string, key: string): string | undefined =>
  tags(html, 'meta')
    .filter((t) => attr(t, 'name') === key || attr(t, 'property') === key)
    .map((t) => attr(t, 'content'))[0]

const linkHref = (html: string, rel: string): string | undefined =>
  tags(html, 'link')
    .filter((t) => attr(t, 'rel') === rel)
    .map((t) => attr(t, 'href'))[0]

const PNG = [0x89, 0x50, 0x4e, 0x47]

/** Every problem in the build output at `dir`; empty when it is fine. */
export function checkOutput(dir: string): string[] {
  const problems: string[] = []
  const pages = readPages(dir)
  const read = (file: string): string =>
    existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : ''
  const sitemap = read('sitemap.xml')
  const listed = new Set([...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]))
  const llms = `${read('llms.txt')}\n${read('llms-full.txt')}`
  let search: { slug?: unknown }[] = []
  try {
    search = JSON.parse(read('search.json') || '[]')
  } catch {
    problems.push('search.json: not JSON')
  }

  for (const { path, html } of pages) {
    for (const url of new Set(internalUrls(html)))
      if (!EXPECTED_404.has(url) && !resolves(dir, url))
        problems.push(`${path}: broken link ${url}`)

    const image = meta(html, 'og:image')
    if (!image) problems.push(`${path}: no og:image`)
    else {
      const file = join(dir, image.startsWith(SITE) ? image.slice(SITE.length) : image)
      const bytes = existsSync(file) ? readFileSync(file).subarray(0, 4) : new Uint8Array()
      if (!PNG.every((b, i) => bytes[i] === b))
        problems.push(`${path}: og:image ${image} is not a PNG`)
    }

    const noindex = /noindex/.test(meta(html, 'robots') ?? '')
    if (!path.startsWith('/docs')) continue
    if (minorOf(path) === undefined) {
      if (noindex) problems.push(`${path}: latest docs page is noindex`)
      if (!listed.has(`${SITE}${path}`)) problems.push(`${path}: not in sitemap.xml`)
      continue
    }
    if (!noindex) problems.push(`${path}: older docs page without noindex`)
    const canonical = linkHref(html, 'canonical')
    const target = canonical?.startsWith(`${SITE}/`) ? canonical.slice(SITE.length) : undefined
    if (!target || minorOf(target) !== undefined || !resolves(dir, target))
      problems.push(`${path}: canonical ${canonical ?? '(none)'} is not a latest docs page`)
    if (listed.has(`${SITE}${path}`)) problems.push(`${path}: in sitemap.xml`)
    if (llms.includes(`${SITE}${path}`)) problems.push(`${path}: in llms.txt or llms-full.txt`)
    if (search.some((e) => typeof e.slug === 'string' && `/docs/${e.slug}` === path))
      problems.push(`${path}: in search.json`)
  }
  for (const line of read('_redirects').split('\n')) {
    const [from, to] = line.trim().split(/\s+/)
    if (!from || from.startsWith('#') || !to) continue
    if (!resolves(dir, to)) problems.push(`_redirects: ${from} → ${to}, which is no page`)
    if (resolves(dir, from.replace(/(.)\/$/, '$1')))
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
    `check-output: ${pages.length} pages (${older} older docs), links, og images and indexing fine`,
  )
}
