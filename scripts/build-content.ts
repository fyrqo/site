/**
 * Compiles content/docs/*.md (synced from the core repo by sync-docs.ts) and content/snippets/* into src/generated/*.ts at build time:
 * Markdown via marked, code highlighted by shiki (light + dark), headings with anchors, a search index.
 * Nothing here ships to the browser except the resulting HTML.
 * Each page is also written as plain Markdown, for AI assistants and tools: `src/generated/markdown.ts`
 * (read by /llms.txt and /llms-full.txt) and `public/docs/<page>.md` (`public/docs.md` for the introduction).
 *   bun scripts/build-content.ts [--watch]
 */

import { mkdirSync, readdirSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { Marked, type Tokens } from 'marked'
import { createHighlighter } from 'shiki'
import { SITE } from '../src/lib/site.ts'
import { jsLabel, stripTypes } from './strip-types.ts'

const root = join(import.meta.dir, '..')
const docsDir = join(root, 'content', 'docs')
const snippetsDir = join(root, 'content', 'snippets')
const outDir = join(root, 'src', 'generated')
const publicDir = join(root, 'public')
mkdirSync(outDir, { recursive: true })

const highlighter = await createHighlighter({
  themes: ['github-light-high-contrast', 'github-dark-high-contrast'],
  langs: ['tsx', 'jsx', 'ts', 'js', 'json', 'bash', 'html', 'css', 'toml', 'yaml', 'diff'],
})

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const LANG_ALIAS: Record<string, string> = {
  sh: 'bash',
  shell: 'bash',
  typescript: 'ts',
  javascript: 'js',
}
const LABELS: Record<string, string> = {
  tsx: 'TSX',
  jsx: 'JSX',
  ts: 'TypeScript',
  js: 'JavaScript',
  bash: 'Terminal',
  json: 'JSON',
  html: 'HTML',
  css: 'CSS',
  toml: 'TOML',
  yaml: 'YAML',
  diff: 'Diff',
}

/** Languages that get a JavaScript twin, and the switch labels for each. */
const VARIANTS: Record<string, { js: string; labels: [string, string] }> = {
  tsx: { js: 'jsx', labels: ['TSX', 'JSX'] },
  ts: { js: 'js', labels: ['TS', 'JS'] },
}

/**
 * Highlighted code inside a Prismora code block with a label and a copy button.
 * TypeScript examples also get a JavaScript version (types stripped at build time) and a
 * TSX ⇄ JSX switch; the choice is site-wide and remembered (see `prefsStore.codeLang`).
 */
export function codeBlock(code: string, rawLang = 'ts', title?: string): string {
  const lang = LANG_ALIAS[rawLang] ?? rawLang
  const variant = VARIANTS[lang]
  if (variant) {
    let js: string | null = null
    try {
      // File paths in comments (`// src/routes/+page.tsx`) follow the language too.
      js = stripTypes(code, `example.${lang}`).replace(
        /^(\s*\/\/.*?)(\S+)$/gm,
        (line, head: string, word: string) => (/\.tsx?$/.test(word) ? head + jsLabel(word) : line),
      )
    } catch (e) {
      console.warn(`  no JS version for a ${lang} block: ${(e as Error).message}`)
    }
    if (js !== null) {
      const label = title ?? LABELS[lang] ?? lang
      const [tsName, jsName] = variant.labels
      return `<div class="pm-code" data-variants><div class="pm-code-bar"><span class="pm-code-label"><span data-v="ts">${escapeHtml(label)}</span><span data-v="js">${escapeHtml(title ? jsLabel(title) : (LABELS[variant.js] ?? variant.js))}</span></span><span class="code-lang" role="group" aria-label="Code language"><button type="button" data-set-lang="ts" aria-pressed="true">${tsName}</button><button type="button" data-set-lang="js" aria-pressed="false">${jsName}</button></span><button type="button" class="pm-code-btn" data-copy>Copy</button></div><div data-v="ts">${highlight(code, lang)}</div><div data-v="js">${highlight(js, variant.js)}</div></div>`
    }
  }
  const label = title ?? LABELS[lang] ?? lang
  return `<div class="pm-code"><div class="pm-code-bar"><span class="pm-code-label">${escapeHtml(label)}</span><button type="button" class="pm-code-btn" data-copy>Copy</button></div>${highlight(code, lang)}</div>`
}

function highlight(code: string, lang: string): string {
  const known = highlighter.getLoadedLanguages().includes(lang)
  return highlighter
    .codeToHtml(code.replace(/\n$/, ''), {
      lang: known ? lang : 'text',
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
      defaultColor: false,
      // The light theme's comment grey is too faint on our tinted code background (WCAG AA).
      colorReplacements: { 'github-light-high-contrast': { '#66707b': '#4b525b' } },
    })
    .replace(/<pre class="shiki[^"]*"[^>]*>/, '<pre class="shiki" tabindex="0">')
}

interface Heading {
  id: string
  text: string
  depth: number
}

export interface DocPage {
  slug: string
  title: string
  description: string
  section: string
  order: number
  html: string
  toc: Heading[]
  text: string
}

/** A page as it is rendered, plus its Markdown source (kept out of `docs.ts`, which pages import). */
interface Rendered extends DocPage {
  markdown: string
}

/** The URL of a docs page, and of its Markdown twin. */
const pageUrl = (slug: string): string => (slug ? `/docs/${slug}` : '/docs')
const markdownUrl = (slug: string): string => `${pageUrl(slug)}.md`

/**
 * Plain Markdown for a page: its title, the description as a summary, then the body, with
 * site-relative links made absolute so the text stands on its own.
 */
function toMarkdown(title: string, description: string, body: string): string {
  const text = body
    .replace(/^# .*\n+/m, '')
    .replace(/\]\((\/[^)\s]*)\)/g, (_, path: string) => `](${SITE}${path})`)
    .trim()
  return `# ${title}\n\n${description ? `> ${description}\n\n` : ''}${text}\n`
}

const slugify = (s: string): string =>
  s
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')

function frontmatter(src: string): { data: Record<string, string>; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(src)
  if (!m) return { data: {}, body: src }
  const data: Record<string, string> = {}
  for (const line of (m[1] as string).split('\n')) {
    const i = line.indexOf(':')
    if (i > 0)
      data[line.slice(0, i).trim()] = line
        .slice(i + 1)
        .trim()
        .replace(/^['"]|['"]$/g, '')
  }
  return { data, body: src.slice(m[0].length) }
}

/** Measured bundle sizes (brotli KB), filled in before the first build. */
let measured: Record<string, { kb: number; budget: number }> = {}

/** `{{size:runtime}}` → `2.72 KB`, `{{budget:router}}` → `4.25 KB`: docs never go stale. */
const withSizes = (text: string): string =>
  text.replace(/\{\{(size|budget):([\w-]+)\}\}/g, (all, kind: string, name: string) => {
    const s = measured[name]
    if (!s) throw new Error(`Unknown size placeholder ${all}`)
    return `${(kind === 'size' ? s.kb : s.budget).toFixed(2)} KB`
  })

function renderDoc(file: string): Rendered {
  const { data, body: raw } = frontmatter(readFileSync(file, 'utf8'))
  const body = withSizes(raw)
  const toc: Heading[] = []
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens)
        if (depth === 1) return ''
        const id = slugify(inner)
        if (depth <= 3) toc.push({ id, text: inner.replace(/<[^>]+>/g, ''), depth })
        return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${inner}</h${depth}>`
      },
      code({ text, lang }: Tokens.Code) {
        const [l, ...rest] = (lang ?? 'ts').split(/\s+/)
        const title = /title="([^"]+)"/.exec(rest.join(' '))?.[1]
        return codeBlock(text, l, title)
      },
      blockquote({ tokens }: Tokens.Blockquote) {
        const inner = this.parser.parse(tokens)
        const m = /^<p>\[!(NOTE|TIP|WARNING|IMPORTANT)\]\s*/.exec(inner)
        if (!m) return `<blockquote>${inner}</blockquote>`
        const kind = (m[1] as string).toLowerCase()
        return `<aside class="callout" data-kind="${kind}"><strong>${m[1]?.[0]}${m[1]?.slice(1).toLowerCase()}</strong>${inner.replace(m[0], '<p>')}</aside>`
      },
      table(token: Tokens.Table) {
        const head = token.header
          .map((c) => `<th>${this.parser.parseInline(c.tokens)}</th>`)
          .join('')
        const rows = token.rows
          .map(
            (r) =>
              `<tr>${r.map((c) => `<td>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`,
          )
          .join('')
        return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`
      },
    },
  })
  const html = marked.parse(body, { async: false }) as string
  const name = basename(file, '.md').replace(/^\d+-/, '')
  const title = data.title ?? name
  return {
    slug: name === 'introduction' ? '' : name,
    title,
    description: data.description ?? '',
    markdown: toMarkdown(title, data.description ?? '', body),
    section: data.section ?? 'Docs',
    order: Number(data.order ?? 999),
    html,
    toc,
    text: body
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/[#>*_`[\]()|-]/g, ' ')
      .replace(/\s+/g, ' ')
      .slice(0, 600),
  }
}

const SECTION_ORDER = [
  'Getting started',
  'Core concepts',
  'State',
  'Data & server',
  'Performance',
  'Deploy',
  'Reference',
  'Project',
]

function build(): void {
  const started = performance.now()
  const docs = readdirSync(docsDir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => renderDoc(join(docsDir, f)))
    .sort(
      (a, b) =>
        SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section) || a.order - b.order,
    )
  const sections = SECTION_ORDER.filter((s) => docs.some((d) => d.section === s))
  const snippets: Record<string, string> = {}
  for (const f of readdirSync(snippetsDir)) {
    // `<key>@<path with __ for />.<ext>`, e.g. `page@src__routes__+page.tsx`
    const ext = extname(f).slice(1)
    const [key, path = f] = basename(f).split('@')
    snippets[key as string] = codeBlock(
      readFileSync(join(snippetsDir, f), 'utf8'),
      ext,
      path.replaceAll('__', '/'),
    )
  }
  writeFileSync(
    join(outDir, 'docs.ts'),
    `// Generated by scripts/build-content.ts. Do not edit.
export interface DocHeading { id: string; text: string; depth: number }
export interface DocPage { slug: string; title: string; description: string; section: string; order: number; html: string; toc: DocHeading[]; text: string }
export const sections: string[] = ${JSON.stringify(sections)}
export const docs: DocPage[] = ${JSON.stringify(docs.map(({ markdown: _, ...page }) => page))}
`,
  )
  writeMarkdown(docs, sections)
  writeFileSync(
    join(outDir, 'snippets.ts'),
    `// Generated by scripts/build-content.ts. Do not edit.
export const snippets: Record<string, string> = ${JSON.stringify(snippets)}
`,
  )
  // The version the header shows: the Fyrqo this site is built with (the npm release, or core main when linked).
  const fyrqo = JSON.parse(
    readFileSync(join(root, 'node_modules', 'fyrqo', 'package.json'), 'utf8'),
  ) as { version: string }
  writeFileSync(
    join(outDir, 'version.ts'),
    `// Generated by scripts/build-content.ts. Do not edit.
export const FYRQO_VERSION = ${JSON.stringify(fyrqo.version)}
`,
  )
  console.log(
    `content: ${docs.length} docs, ${Object.keys(snippets).length} snippets in ${Math.round(performance.now() - started)} ms`,
  )
}

/**
 * The Markdown twins: `src/generated/markdown.ts` for /llms.txt and /llms-full.txt, and one
 * `.md` file per page in `public/`, served next to the HTML (`/docs/signals` → `/docs/signals.md`).
 */
function writeMarkdown(docs: Rendered[], sections: string[]): void {
  const pages = docs.map(({ slug, title, description, section, markdown }) => ({
    slug,
    title,
    description,
    section,
    url: `${SITE}${pageUrl(slug)}`,
    markdownUrl: `${SITE}${markdownUrl(slug)}`,
    markdown,
  }))
  writeFileSync(
    join(outDir, 'markdown.ts'),
    `// Generated by scripts/build-content.ts. Do not edit.
export interface DocMarkdown { slug: string; title: string; description: string; section: string; url: string; markdownUrl: string; markdown: string }
export const sections: string[] = ${JSON.stringify(sections)}
export const pages: DocMarkdown[] = ${JSON.stringify(pages)}
`,
  )
  rmSync(join(publicDir, 'docs'), { recursive: true, force: true })
  rmSync(join(publicDir, 'docs.md'), { force: true })
  mkdirSync(join(publicDir, 'docs'), { recursive: true })
  for (const d of docs) writeFileSync(join(publicDir, markdownUrl(d.slug).slice(1)), d.markdown)
}

/** The home page's numbers come from the same measurement as CI's size check, never typed by hand. */
async function buildSizes(): Promise<void> {
  const { measureSizes } = await import('fyrqo/framework-sizes')
  const sizes = Object.fromEntries(
    (await measureSizes()).map((s) => [s.name, { kb: s.brotli / 1024, budget: s.budget / 1024 }]),
  )
  measured = sizes
  writeFileSync(
    join(outDir, 'sizes.ts'),
    `// Generated by scripts/build-content.ts from fyrqo/framework-sizes. Do not edit.
export const sizes = ${JSON.stringify(sizes)} as const
`,
  )
}
await buildSizes()
build()

if (process.argv.includes('--watch')) {
  let timer: ReturnType<typeof setTimeout> | undefined
  for (const dir of [docsDir, snippetsDir]) {
    watch(dir, { recursive: true }, () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        try {
          build()
        } catch (e) {
          console.error(e)
        }
      }, 50)
    })
  }
}
