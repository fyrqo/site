/**
 * Writes dist/static/sitemap.xml (every prerendered page but the error pages and noindex ones) and a robots.txt
 * that points to it. Fyrqo writes a sitemap only for translated sites so far; this covers the rest until it does.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { SITE } from '../src/lib/site.ts'

const out = join(import.meta.dir, '..', 'dist', 'static')
if (!existsSync(out)) throw new Error(`sitemap: ${out} is missing; run fyrqo build first`)

const pages = readdirSync(out, { recursive: true })
  .map(String)
  .filter((f) => f.endsWith('.html'))
  .filter((f) => !/(^|\/)(404|500|error)(\/index)?\.html$/.test(f))
  .filter(
    // A robots meta with noindex, its attributes in any order.
    (f) =>
      !/<meta\b(?=[^>]*\bname=["']?robots\b)(?=[^>]*noindex)[^>]*>/i.test(
        readFileSync(join(out, f), 'utf8'),
      ),
  )
  .map((f) => `/${f.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`)
  .sort()

const esc = (s: string): string => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
writeFileSync(
  join(out, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .map((p) => `  <url><loc>${esc(`${SITE}${p}`)}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
)
if (!existsSync(join(out, 'robots.txt')))
  writeFileSync(
    join(out, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`,
  )
console.log(`sitemap: ${pages.length} pages`)
