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
import { Marked, type Tokens } from 'marked'
import { createCssVariablesTheme, createHighlighter } from 'shiki'
import { callout as calloutHtml, isCalloutKind } from '../src/lib/callout.ts'
import { docUrl, versionLinks } from '../src/lib/docs-versions.ts'
import { HOSTS } from '../src/lib/hosts.ts'
import { isRecord } from '../src/lib/record.ts'
import { SITE } from '../src/lib/site.ts'
import { apiIndex, apiSections } from './api-reference.ts'
import duoryn from './duoryn.tmLanguage.json'
import { htmlText } from './html-text.ts'
import { playgroundModule } from './playground-examples.ts'
import { playgroundId } from './playground-id.ts'
import { type GuideSource, javascriptOf, jsLabel } from './strip-types.ts'
import { guideFiles, minorOfVersion, type Release, type VersionsManifest } from './versions.ts'

const root = join(import.meta.dir, '..')
const docsDir = join(root, 'content', 'docs')
const versionsDir = join(root, 'content', 'versions')
const versionsFile = join(root, 'content', 'versions.json')
const snippetsDir = join(root, 'content', 'snippets')
const outDir = join(root, 'src', 'generated')
const publicDir = join(root, 'public')
mkdirSync(outDir, { recursive: true })

/**
 * Shiki's CSS-variables theme: each token is coloured by its role (`var(--shiki-token-keyword)`), and Prismora's code
 * block gives the roles the theme's colours, so code follows the palette, both colour modes and contrast with no
 * colours of its own.
 */
const THEME = createCssVariablesTheme({
  name: 'prismora',
  variablePrefix: '--shiki-',
  fontStyle: true,
})
/** The fence languages the docs and snippets use, by their Shiki name. */
const LANGS = [
  'tsx',
  'jsx',
  'ts',
  'js',
  'json',
  'jsonc',
  'bash',
  'html',
  'css',
  'toml',
  'yaml',
  'diff',
  'dockerfile',
  'http',
  'rust',
  'po',
] as const
/** Shiki has none for Duoryn. The file is that of the language's repository (editors/vscode, 0.9.0, MIT), unchanged. */
const DUORYN = { ...duoryn, name: 'duoryn' }
const highlighter = await createHighlighter({ themes: [THEME], langs: [...LANGS, DUORYN] })

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const LANG_ALIAS: Record<string, string> = {
  sh: 'bash',
  shell: 'bash',
  typescript: 'ts',
  javascript: 'js',
  rs: 'rust',
  gettext: 'po',
  '': 'text',
  txt: 'text',
}
/**
 * A block's bar names its file when the fence gives one (`title="src/app.ts"`); otherwise, when there is no TS/JS
 * switch to say it, its language, by these short names. `text` is what a fence without a language holds: output.
 */
const LABELS: Record<string, string> = {
  tsx: 'TSX',
  jsx: 'JSX',
  ts: 'TS',
  js: 'JS',
  bash: 'Shell',
  http: 'HTTP',
  json: 'JSON',
  jsonc: 'JSON',
  html: 'HTML',
  css: 'CSS',
  toml: 'TOML',
  yaml: 'YAML',
  diff: 'Diff',
  dockerfile: 'Dockerfile',
  rust: 'Rust',
  duoryn: 'Duoryn',
  po: 'Gettext',
  text: 'Output',
}

/** Languages that get a JavaScript twin, and the switch labels for each. */
const VARIANTS: Record<string, { js: string; labels: [string, string] }> = {
  tsx: { js: 'jsx', labels: ['TSX', 'JSX'] },
  ts: { js: 'js', labels: ['TS', 'JS'] },
}

/** The language a fence names, by its Shiki name; a language Shiki was not given fails the build, never shows plain. */
export function fenceLang(raw: string): string {
  const lang = LANG_ALIAS[raw] ?? raw
  if (lang !== 'text' && lang !== DUORYN.name && !(LANGS as readonly string[]).includes(lang))
    throw new Error(
      `A code fence names "${raw}", which is not highlighted: add it to LANGS and LABELS`,
    )
  return lang
}

/**
 * Highlighted code in a Prismora code block, set up one way everywhere: a long line scrolls inside the block, as code
 * reads best unbroken (on a phone a wrapped line breaks mid-token; Wrap turns wrapping on, except in a diff, whose +/-
 * column a wrapped line breaks), and the bar names the file when there is one. TypeScript whose types
 * matter also comes as JavaScript (types stripped at build time) behind a TS ⇄ JS switch, which then names the
 * language; the reader's choice is site-wide and remembered (`sync="code-lang"`). Code that is the same in both
 * languages is shown once.
 */
export function codeBlock(
  code: string,
  rawLang = 'ts',
  title?: string,
  guide?: GuideSource,
): string {
  // A file's own name says more than a fence that calls a page with markup `ts`.
  const lang = fenceLang(rawLang === 'ts' && title?.endsWith('.tsx') ? 'tsx' : rawLang)
  const wrap = lang === 'diff' ? ' hide-wrap' : ''
  const variant = VARIANTS[lang]
  const js = variant ? javascriptOf(code, lang, guide) : null
  if (variant && js !== null) {
    const [tsName, jsName] = variant.labels
    // One block with both versions. The switch says which language shows, so the bar has only a file name, or nothing.
    // Without JavaScript the TypeScript version shows (Prismora's codeVariantScript in the head shows the reader's
    // choice before first paint).
    const label = title ?? ''
    return `<pm-code-block label="${escapeHtml(label)}" sync="code-lang"${wrap}>${highlight(code, lang, { variant: 'ts', name: tsName, label })}${highlight(js, variant.js, { variant: 'js', name: jsName, label: title ? jsLabel(title) : '' })}</pm-code-block>`
  }
  const label = title ?? LABELS[lang] ?? lang
  return `<pm-code-block label="${escapeHtml(label)}"${wrap}>${highlight(code, lang)}</pm-code-block>`
}

/** Code highlighted by role (the CSS-variables theme), on the `<pre>` Prismora's code block shows; a version says which. */
export function highlight(
  code: string,
  lang: string,
  version?: { variant: string; name: string; label: string },
): string {
  const attrs = version
    ? ` data-variant="${version.variant}" data-variant-label="${escapeHtml(version.name)}"${version.label ? ` data-label="${escapeHtml(version.label)}"` : ''}`
    : ''
  return highlighter
    .codeToHtml(code.replace(/\n$/, ''), { lang, theme: 'prismora' })
    .replace(
      /<pre class="shiki[^"]*"[^>]*>/,
      `<pre class="shiki" tabindex="0" role="group" aria-label="Code, ${escapeHtml(version?.name ?? LABELS[lang] ?? lang)}"${attrs}>`,
    )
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
  /** The import heading on the original, single-page API reference. */
  apiAnchor?: string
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
    .replace(/^\s*# .*\n+/, '')
    .replace(/\]\((\/[^)\s]*)\)/g, (_, path: string) => `](${SITE}${path})`)
    .replace(/^(\[[^\]]+\]:\s*)(\/\S*)/gm, (_, ref: string, path: string) => `${ref}${SITE}${path}`)
    .trim()
  return `# ${title}\n\n${description ? `> ${description}\n\n` : ''}${text}\n`
}

/** A heading's id from its text, as GitHub makes it (`Why it's fast` → `why-its-fast`). */
export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')

/** Ids for the headings of one page: a repeat gets `-1`, `-2`, … as on GitHub, so every id is unique and links match. */
export function headingIds(): (text: string) => string {
  const seen = new Map<string, number>()
  return (text) => {
    const base = slugify(text) || 'section'
    const n = seen.get(base)
    seen.set(base, (n ?? 0) + 1)
    return n === undefined ? base : `${base}-${n}`
  }
}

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

/**
 * Links in released docs to places of this site that moved: the docs are the core repo's, as released, so they are
 * pointed at the new place here. Each has a redirect too (writeRedirects), for links from elsewhere.
 */
const MOVED: Record<string, string> = {
  '/showcase#nav-lab': '/playground#example=navigation',
}

/** A page's Markdown with its links to moved places pointed at where they went. */
const movedLinks = (markdown: string): string =>
  markdown.replace(/\]\(([^)\s]+)\)/g, (all, href: string) => {
    const to = MOVED[href]
    return to ? `](${to})` : all
  })

function renderDoc(file: string, minor: string | undefined, version: string): Rendered[] {
  const { data, body: read } = frontmatter(readFileSync(file, 'utf8'))
  const source = movedLinks(read)
  const raw = minor === undefined ? source : versionLinks(source, minor)
  const body = withSizes(raw, minor === undefined)
  const toc: Heading[] = []
  const idOf = headingIds()
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens)
        if (depth === 1) return ''
        const text = htmlText(inner)
        const id = idOf(text)
        if (depth <= 3) toc.push({ id, text, depth })
        // Prismora's section link: a focusable link a keyboard and a screen reader reach too, named for its section.
        return `<h${depth} id="${id}"><a class="pm-anchor" href="#${id}" aria-label="Link to this section: ${escapeHtml(text)}">#</a>${inner}</h${depth}>`
      },
      code({ text, lang }: Tokens.Code) {
        // An indented block (no fence) and a fence with no language hold output, not TypeScript.
        const [l = 'text', ...rest] = (lang ?? '').split(/\s+/)
        const title = /title="([^"]+)"/.exec(rest.join(' '))?.[1]
        return codeBlock(text, l, title, { file: basename(file), minor })
      },
      blockquote({ tokens }: Tokens.Blockquote) {
        const inner = this.parser.parse(tokens)
        const m = /^<p>\[!(\w+)\]\s*/.exec(inner)
        const kind = m?.[1]
        if (!m || kind === undefined || !isCalloutKind(kind))
          return `<blockquote>${inner}</blockquote>`
        return calloutHtml(kind, inner.replace(m[0], '<p>'))
      },
      table(token: Tokens.Table) {
        // Markdown's column alignment (`:---:`, `---:`) as Prismora's cell alignment.
        const align = (i: number): string => {
          const a = token.align[i]
          return a === 'center' || a === 'right' ? ` data-align="${a === 'right' ? 'end' : a}"` : ''
        }
        const head = token.header
          .map((c, i) => `<th${align(i)}>${this.parser.parseInline(c.tokens)}</th>`)
          .join('')
        const rows = token.rows
          .map(
            (r) =>
              `<tr>${r.map((c, i) => `<td${align(i)}>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`,
          )
          .join('')
        // On a phone Prismora prose makes the table itself scroll. Focusing it reaches both
        // that scroll port and, on wider screens, its nearest scrollable ancestor.
        const label = escapeHtml(htmlText(head.replaceAll('</th>', ' ')).trim())
        return `<div class="pm-table-wrap"><div class="pm-table-scroll"><table class="pm-table" tabindex="0" aria-label="${label || 'Table'}"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div></div>`
      },
    },
  })
  const name = basename(file, '.md')
  const id = name.replace(/^\d+-/, '')
  const title = data.title || id
  const description = data.description ?? ''
  const order = Number(data.order)
  // Older docs say which release they describe, so a copied page still does.
  const note =
    minor === undefined
      ? ''
      : `> These are the docs for Fyrqo ${minor} (${version}). The latest docs are at ${SITE}/docs.\n\n`
  // Keep the original heading allocator for the entire file. The same export name can occur
  // in several modules and old links refer to the disambiguated id (for example #request-1).
  const render = (id: string, title: string, description: string, source: string): Rendered => {
    const url = docUrl(id, minor)
    const html = marked.parse(source, { async: false })
    return {
      id,
      file: name,
      slug: url.replace(/^\/docs\/?/, ''),
      url,
      title,
      description,
      markdown: note + toMarkdown(title, description, source),
      section: data.section || 'Docs',
      order: Number.isFinite(order) ? order : 999,
      html,
      toc: toc.splice(0),
    }
  }
  // Archived versions retain their published, single-page structure and fragment ids.
  if (minor !== undefined || id !== 'api') return [render(id, title, description, body)]
  const { intro, imports } = apiSections(body)
  const index = render(id, title, description, intro)
  const pages = imports.map(({ name, body }) => {
    const apiAnchor = idOf(name)
    return {
      ...render(`api/${name}`, name, `Exports, types and signatures for ${name}.`, body),
      apiAnchor,
    }
  })
  index.html += apiIndex(pages, escapeHtml)
  index.markdown += `\n${pages.map((p) => `- [${p.title}](${SITE}${markdownUrl(p.url)})`).join('\n')}\n`
  return [index, ...pages]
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
  return seen.sort((a, b) => rank(a) - rank(b))
}

function compileVersion(dir: string, minor: string | undefined, version: string): Version {
  const rendered = guideFiles(readdirSync(dir)).flatMap((f) =>
    renderDoc(join(dir, f), minor, version),
  )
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
const exported = (v: Version, latest: boolean) => ({
  minor: v.minor ?? minorOfVersion(v.version),
  version: v.version,
  latest,
  sections: v.sections,
  docs: v.docs.map(({ markdown: _, ...page }) => page),
})

function build(): string {
  const started = performance.now()
  // The version the header shows: the Fyrqo this site is built with (the npm release, or core main when linked).
  const fyrqo = JSON.parse(
    readFileSync(join(root, 'node_modules', 'fyrqo', 'package.json'), 'utf8'),
  ) satisfies { version: string; engines: { bun: string } }
  const latest = compileVersion(docsDir, undefined, fyrqo.version)
  const older = fetchedReleases().map((r) =>
    compileVersion(join(versionsDir, r.minor), r.minor, r.version),
  )
  const snippets: Record<string, string> = {}
  for (const f of readdirSync(snippetsDir).sort()) {
    // `<key>@<path with __ for />.<ext>`, e.g. `page@src__routes__+page.tsx`
    const ext = extname(f).slice(1)
    const [key, path = f] = basename(f).split('@')
    snippets[key as string] = codeBlock(
      readFileSync(join(snippetsDir, f), 'utf8'),
      ext,
      path.replaceAll('__', '/'),
    )
  }
  // The home page's hosts: the config lines that choose each one, highlighted as every other snippet is.
  for (const host of HOSTS)
    snippets[`host-${host.id}`] = codeBlock(host.config, 'ts', 'fyrqo.config.ts')
  // Keep archived HTML out of the JS parser, source maps and every dev bundle.
  // The static adapter and dev server both start in the project root.
  writeFileSync(
    join(outDir, 'docs.json'),
    JSON.stringify({ latest: exported(latest, true), older: older.map((v) => exported(v, false)) }),
  )
  writeFileSync(
    join(outDir, 'docs.ts'),
    `// Generated by scripts/build-content.ts. Do not edit.
import { readFileSync } from 'node:fs'
export interface DocHeading { id: string; text: string; depth: number }
export interface DocPage { id: string; file: string; slug: string; url: string; title: string; description: string; section: string; order: number; html: string; toc: DocHeading[]; apiAnchor?: string }
/** The docs of one Fyrqo minor. \`latest\` is the installed release, at /docs; older ones are at /docs/v<minor>. */
export interface DocVersion { minor: string; version: string; latest: boolean; sections: string[]; docs: DocPage[] }
export const { latest, older }: { latest: DocVersion; older: DocVersion[] } =
  JSON.parse(readFileSync('src/generated/docs.json', 'utf8'))
export const versions: DocVersion[] = [latest, ...older]
export const sections: string[] = latest.sections
export const docs: DocPage[] = latest.docs
`,
  )
  writeMarkdown(latest, older)
  writeRedirects(latest, older)
  const examples = playgroundModule(latest.docs)
  const id = playgroundId(root, fyrqo.version, examples)
  writeFileSync(join(outDir, 'playground.ts'), examples)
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
/** The oldest Bun this release's tooling runs on (its package.json). */
export const BUN_VERSION = ${JSON.stringify(fyrqo.engines.bun.replace(/^>=\s*/, ''))}
export const PLAYGROUND_ID = ${JSON.stringify(id)}
`,
  )
  const counts = older.map((v) => `${v.minor} ${v.docs.length}`).join(', ')
  console.log(
    `content: ${latest.docs.length} docs${counts ? ` (older: ${counts})` : ''}, ${Object.keys(snippets).length} snippets in ${Math.round(performance.now() - started)} ms`,
  )
  return id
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
  // The showcase became the playground.
  rules.push(['/showcase', '/playground'])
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
const initialId = build()

if (process.argv.includes('--watch')) {
  // The bundler imports the generated sources. A fresh process reads the new modules after each change.
  let bundled: string | undefined
  function refreshPlayground(id: string): void {
    if (id === bundled) return
    const result = Bun.spawnSync(['bun', 'scripts/build-playground.ts'], {
      stdio: ['inherit', 'inherit', 'inherit'],
    })
    if (result.exitCode !== 0) throw new Error('Playground build failed')
    bundled = id
  }
  refreshPlayground(initialId)
  // Started by scripts/dev.ts: the content is there, so the dev server can start.
  process.send?.('built')
  let timer: ReturnType<typeof setTimeout> | undefined
  // What the content is made of: the docs, the snippets, the older docs and the hosts' config lines.
  const hostsFile = join(root, 'src', 'lib', 'hosts.ts')
  for (const dir of [
    docsDir,
    snippetsDir,
    join(root, 'content', 'playground'),
    join(root, 'src', 'playground'),
    hostsFile,
    ...(existsSync(versionsDir) ? [versionsDir] : []),
  ]) {
    watch(dir, { recursive: true }, () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        try {
          refreshPlayground(build())
        } catch (e) {
          console.error(e)
        }
      }, 50)
    })
  }
}
