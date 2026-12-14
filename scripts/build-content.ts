/**
 * Compiles content/docs/*.md (synced from the core repo by sync-docs.ts) and content/snippets/* into src/generated/*.ts at build time:
 * Markdown via marked, code highlighted by shiki (light + dark), headings with anchors, a search index.
 * Nothing here ships to the browser except the resulting HTML.
 * The docs of older minors (content/versions/<minor>, listed in content/versions.json) are compiled the same way,
 * with their `/docs/…` links pointed at `/docs/v<minor>/…`.
 * Each page is also written as plain Markdown, for AI assistants and tools: `src/generated/markdown.ts`
 * (read by /llms.txt and /llms-full.txt; the latest docs only) and `public/docs/<page>.md` (`public/docs.md`
 * for the introduction, `public/docs/v<minor>/<page>.md` for older minors).
 *   bun scripts/build-content.ts [--watch]
 */

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  watch,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { alertTriangle, badgeInfo, type IconData, icon, info, lightbulb } from '@prismora/icons'
import { Marked, type Tokens } from 'marked'
import { createHighlighter } from 'shiki'
import { docUrl, versionLinks } from '../src/lib/docs-versions.ts'
import { FEATURES } from '../src/lib/showcase.ts'
import { GITHUB, SITE } from '../src/lib/site.ts'
import { htmlText } from './html-text.ts'
import { recordShowcase, showcaseModule } from './showcase.ts'
import { jsLabel, stripTypes } from './strip-types.ts'
import { minorOfVersion, type Release, type VersionsManifest } from './versions.ts'

const root = join(import.meta.dir, '..')
const docsDir = join(root, 'content', 'docs')
const versionsDir = join(root, 'content', 'versions')
const versionsFile = join(root, 'content', 'versions.json')
const snippetsDir = join(root, 'content', 'snippets')
const outDir = join(root, 'src', 'generated')
const publicDir = join(root, 'public')
mkdirSync(outDir, { recursive: true })

const highlighter = await createHighlighter({
  themes: ['github-light-high-contrast', 'github-dark-high-contrast'],
  langs: ['tsx', 'jsx', 'ts', 'js', 'json', 'bash', 'html', 'css', 'toml', 'yaml', 'diff', 'http'],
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
  http: 'HTTP',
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
 * TSX ⇄ JSX switch (Prismora's `pm-code-block` variants); the choice is site-wide and remembered (`sync="code-lang"`).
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
      const jsTitle = title ? jsLabel(title) : (LABELS[variant.js] ?? variant.js)
      // One Prismora code block with both versions; `sync` shares the reader's choice with every block of the site
      // and keeps it (Prismora's codeVariantScript in the head shows it before first paint). Without JavaScript the
      // TypeScript version shows.
      return `<pm-code-block label="${escapeHtml(label)}" sync="code-lang">${highlight(code, lang, { variant: 'ts', name: tsName, label })}${highlight(js, variant.js, { variant: 'js', name: jsName, label: jsTitle })}</pm-code-block>`
    }
  }
  const label = title ?? LABELS[lang] ?? lang
  // Wrap stays off only for a diff, whose +/- column a wrapped line would break; everything else can wrap.
  const wrap = lang === 'diff' ? ' hide-wrap' : ''
  return `<pm-code-block label="${escapeHtml(label)}"${wrap}>${highlight(code, lang)}</pm-code-block>`
}

/** A code block that shows its first lines and opens the rest on demand (the showcase's cards stay comparable). */
const shortBlock = (code: string, lang: string, title?: string): string =>
  codeBlock(code, lang, title).replace('<pm-code-block ', '<pm-code-block max-lines="12" ')

/** Shiki's light and dark colours on one `<pre>`, as Prismora's code block shows it; a version of a snippet says which. */
export function highlight(
  code: string,
  lang: string,
  version?: { variant: string; name: string; label: string },
): string {
  const attrs = version
    ? ` data-variant="${version.variant}" data-variant-label="${escapeHtml(version.name)}" data-label="${escapeHtml(version.label)}"`
    : ''
  const known = highlighter.getLoadedLanguages().includes(lang)
  return highlighter
    .codeToHtml(code.replace(/\n$/, ''), {
      lang: known ? lang : 'text',
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
      defaultColor: false,
      // The light theme's comment grey is too faint on our tinted code background (WCAG AA).
      colorReplacements: { 'github-light-high-contrast': { '#66707b': '#4b525b' } },
    })
    .replace(/<pre class="shiki[^"]*"[^>]*>/, `<pre class="shiki"${attrs}>`)
}

type CalloutKind = 'NOTE' | 'TIP' | 'WARNING' | 'IMPORTANT'

/** GitHub's alert kinds (`> [!NOTE]`) as Prismora alert tones, with their title and icon. */
const CALLOUTS: Record<CalloutKind, { tone: string; title: string; icon: IconData }> = {
  NOTE: { tone: 'info', title: 'Note', icon: info },
  TIP: { tone: 'success', title: 'Tip', icon: lightbulb },
  WARNING: { tone: 'warning', title: 'Warning', icon: alertTriangle },
  IMPORTANT: { tone: 'accent', title: 'Important', icon: badgeInfo },
}

/** A Markdown alert as a Prismora alert (its plain-HTML form: no script, drawn by alert.css). */
export function callout(kind: CalloutKind, body: string): string {
  const c = CALLOUTS[kind]
  return `<aside class="pm-alert" data-tone="${c.tone}" role="note"><span class="pm-alert-icon">${icon(c.icon)}</span><p class="pm-alert-title">${c.title}</p><div class="pm-alert-body">${body}</div></aside>`
}

interface Heading {
  id: string
  text: string
  depth: number
}

export interface DocPage {
  /** The page's name, the same in every version (`signals`, `introduction`). */
  id: string
  /** Its file in the core repo's `docs/guide`, without `.md`. */
  file: string
  /** Its URL after `/docs/` (`signals`, `v0.6/signals`; `''` for the latest introduction). */
  slug: string
  url: string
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

/** A docs version as compiled: the latest one has no `minor`. */
interface Version {
  minor: string | undefined
  version: string
  sections: string[]
  docs: Rendered[]
}

/** The Markdown twin of a page URL (`/docs/signals` → `/docs/signals.md`). */
const markdownUrl = (url: string): string => `${url}.md`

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

/**
 * `{{size:runtime}}` → `2.72 KB`, `{{budget:router}}` → `4.25 KB`: docs never go stale. Sizes are measured on
 * the installed release only, so older docs show those too; a name it no longer measures shows `—` there.
 */
const withSizes = (text: string, strict: boolean): string =>
  text.replace(/\{\{(size|budget):([\w-]+)\}\}/g, (all, kind: string, name: string) => {
    const s = measured[name]
    if (!s) {
      if (strict) throw new Error(`Unknown size placeholder ${all}`)
      return '—'
    }
    return `${(kind === 'size' ? s.kb : s.budget).toFixed(2)} KB`
  })

function renderDoc(file: string, minor: string | undefined, version: string): Rendered {
  const { data, body: source } = frontmatter(readFileSync(file, 'utf8'))
  const raw = minor === undefined ? source : versionLinks(source, minor)
  const body = withSizes(raw, minor === undefined)
  const toc: Heading[] = []
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens)
        if (depth === 1) return ''
        const id = slugify(inner)
        if (depth <= 3) toc.push({ id, text: htmlText(inner), depth })
        return `<h${depth} id="${id}"><a class="pm-anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${inner}</h${depth}>`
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
        return callout(m[1] as CalloutKind, inner.replace(m[0], '<p>'))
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
        // Prismora's plain-HTML table, in its frame; the frame scrolls sideways on a narrow screen.
        return `<div class="pm-table-wrap"><div class="pm-table-scroll"><table class="pm-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div></div>`
      },
    },
  })
  const html = marked.parse(body, { async: false }) as string
  const name = basename(file, '.md')
  const id = name.replace(/^\d+-/, '')
  const title = data.title || id
  const description = data.description ?? ''
  const url = docUrl(id, minor)
  const order = Number(data.order)
  // Older docs say which release they describe, so a copied page still does.
  const note =
    minor === undefined
      ? ''
      : `> These are the docs for Fyrqo ${minor} (${version}). The latest docs are at ${SITE}/docs.\n\n`
  return {
    id,
    file: name,
    slug: url.replace(/^\/docs\/?/, ''),
    url,
    title,
    description,
    markdown: note + toMarkdown(title, description, body),
    section: data.section || 'Docs',
    order: Number.isFinite(order) ? order : 999,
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

/** Section order: the known sections as listed, then any other (older docs may name one) as first seen. */
function sectionsOf(docs: Rendered[]): string[] {
  const rank = (s: string): number => {
    const i = SECTION_ORDER.indexOf(s)
    return i === -1 ? SECTION_ORDER.length : i
  }
  const seen = [...new Set(docs.map((d) => d.section))]
  return seen.sort((a, b) => rank(a) - rank(b) || seen.indexOf(a) - seen.indexOf(b))
}

function compileVersion(dir: string, minor: string | undefined, version: string): Version {
  const rendered = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => renderDoc(join(dir, f), minor, version))
  const sections = sectionsOf(rendered)
  const docs = rendered.sort(
    (a, b) => sections.indexOf(a.section) - sections.indexOf(b.section) || a.order - b.order,
  )
  return { minor, version, sections, docs }
}

/** The older minors sync-docs.ts fetched (content/versions.json); none without it. */
function fetchedReleases(): Release[] {
  if (!existsSync(versionsFile)) return []
  const m: VersionsManifest = JSON.parse(readFileSync(versionsFile, 'utf8'))
  return m.older.filter((r) => existsSync(join(versionsDir, r.minor)))
}

/** A version as `docs.ts` exports it: pages without their Markdown. */
const exported = (v: Version, latest: boolean): string =>
  JSON.stringify({
    minor: v.minor ?? minorOfVersion(v.version),
    version: v.version,
    latest,
    sections: v.sections,
    docs: v.docs.map(({ markdown: _, ...page }) => page),
  })

function build(): void {
  const started = performance.now()
  // The version the header shows: the Fyrqo this site is built with (the npm release, or core main when linked).
  const fyrqo = JSON.parse(
    readFileSync(join(root, 'node_modules', 'fyrqo', 'package.json'), 'utf8'),
  ) as { version: string }
  const latest = compileVersion(docsDir, undefined, fyrqo.version)
  const older = fetchedReleases().map((r) =>
    compileVersion(join(versionsDir, r.minor), r.minor, r.version),
  )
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
export interface DocPage { id: string; file: string; slug: string; url: string; title: string; description: string; section: string; order: number; html: string; toc: DocHeading[]; text: string }
/** The docs of one Fyrqo minor. \`latest\` is the installed release, at /docs; older ones are at /docs/v<minor>. */
export interface DocVersion { minor: string; version: string; latest: boolean; sections: string[]; docs: DocPage[] }
export const latest: DocVersion = ${exported(latest, true)}
/** Older minors, newest first. */
export const older: DocVersion[] = [${older.map((v) => exported(v, false)).join(',\n')}]
export const versions: DocVersion[] = [latest, ...older]
export const sections: string[] = latest.sections
export const docs: DocPage[] = latest.docs
`,
  )
  writeMarkdown(latest, older)
  writeRedirects(latest, older)
  writeFileSync(
    join(outDir, 'showcase.ts'),
    showcaseModule(
      FEATURES,
      latest.docs,
      recordings,
      shortBlock,
      slugify,
      `${GITHUB}/blob/main/docs/guide`,
    ),
  )
  writeFileSync(
    join(outDir, 'snippets.ts'),
    `// Generated by scripts/build-content.ts. Do not edit.
export const snippets: Record<string, string> = ${JSON.stringify(snippets)}
`,
  )
  writeFileSync(
    join(outDir, 'version.ts'),
    `// Generated by scripts/build-content.ts. Do not edit.
export const FYRQO_VERSION = ${JSON.stringify(fyrqo.version)}
`,
  )
  const counts = older.map((v) => `${v.minor} ${v.docs.length}`).join(', ')
  console.log(
    `content: ${latest.docs.length} docs${counts ? ` (older: ${counts})` : ''}, ${Object.keys(snippets).length} snippets in ${Math.round(performance.now() - started)} ms`,
  )
}

/**
 * The Markdown twins: `src/generated/markdown.ts` for /llms.txt and /llms-full.txt (the latest docs only),
 * and one `.md` file per page of every version in `public/`, served next to the HTML (`/docs/signals` →
 * `/docs/signals.md`, `/docs/v0.6/signals` → `/docs/v0.6/signals.md`).
 */
function writeMarkdown(latest: Version, older: Version[]): void {
  const pages = latest.docs.map(({ slug, title, description, section, url, markdown }) => ({
    slug,
    title,
    description,
    section,
    url: `${SITE}${url}`,
    markdownUrl: `${SITE}${markdownUrl(url)}`,
    markdown,
  }))
  writeFileSync(
    join(outDir, 'markdown.ts'),
    `// Generated by scripts/build-content.ts. Do not edit.
export interface DocMarkdown { slug: string; title: string; description: string; section: string; url: string; markdownUrl: string; markdown: string }
export const sections: string[] = ${JSON.stringify(latest.sections)}
export const pages: DocMarkdown[] = ${JSON.stringify(pages)}
`,
  )
  rmSync(join(publicDir, 'docs'), { recursive: true, force: true })
  rmSync(join(publicDir, 'docs.md'), { force: true })
  for (const d of [latest, ...older].flatMap((v) => v.docs)) {
    const file = join(publicDir, markdownUrl(d.url).slice(1))
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, d.markdown)
  }
}

/**
 * Cloudflare Pages redirects (`public/_redirects`) for addresses people type that no page has: a version's root
 * (`/docs/v0.7` → its first page) and the latest first page by its file name (`/docs/introduction` → `/docs`), each
 * with and without a trailing slash.
 */
function writeRedirects(latest: Version, older: Version[]): void {
  const rules: [from: string, to: string][] = []
  const first = latest.docs[0]
  if (first && first.url !== `/docs/${first.id}`) rules.push([`/docs/${first.id}`, first.url])
  for (const v of older) {
    const page = v.docs[0]
    if (page && page.url !== `/docs/v${v.minor}`) rules.push([`/docs/v${v.minor}`, page.url])
  }
  const lines = rules.flatMap(([from, to]) => [`${from} ${to} 301`, `${from}/ ${to} 301`])
  writeFileSync(
    join(publicDir, '_redirects'),
    `# Written by scripts/build-content.ts. Do not edit.\n${lines.join('\n')}\n`,
  )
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
/**
 * The Lighthouse scores the home page shows are the minimums CI asserts (lighthouserc.json) and the pages it
 * checks, never a number typed in a page: a page that scores lower fails the build.
 */
function buildLighthouse(): void {
  const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
  const rc: unknown = JSON.parse(readFileSync(join(root, 'lighthouserc.json'), 'utf8'))
  const ci = isRecord(rc) && isRecord(rc.ci) ? rc.ci : {}
  const urls = isRecord(ci.collect) && Array.isArray(ci.collect.url) ? ci.collect.url : []
  const assertions =
    isRecord(ci.assert) && isRecord(ci.assert.assertions) ? ci.assert.assertions : {}
  const categories = Object.entries(assertions).flatMap(([key, value]) => {
    const options: unknown = Array.isArray(value) ? value[1] : undefined
    const min =
      isRecord(options) && typeof options.minScore === 'number' ? options.minScore : undefined
    const id = key.replace(/^categories:/, '')
    return id !== key && min !== undefined ? [{ id, min: Math.round(min * 100) }] : []
  })
  const pages = urls.flatMap((u) => (typeof u === 'string' ? [new URL(u).pathname] : []))
  writeFileSync(
    join(outDir, 'lighthouse.ts'),
    `// Generated by scripts/build-content.ts from lighthouserc.json. Do not edit.
export const lighthouse = ${JSON.stringify({ categories, pages })} as const
`,
  )
}

await buildSizes()
buildLighthouse()
// The showcase's server answers: the demo app built and asked real requests (once; --watch keeps them).
const recordings = await recordShowcase()
build()

if (process.argv.includes('--watch')) {
  let timer: ReturnType<typeof setTimeout> | undefined
  for (const dir of [docsDir, snippetsDir, ...(existsSync(versionsDir) ? [versionsDir] : [])]) {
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
