/**
 * The site's design rules, measured. The look comes from Prismora (theme parameters, elements, patterns); the site's
 * own CSS is limited to its illustrations. Every finding has a fingerprint, its file and what it is (no line number,
 * so moving code keeps it), and `design-rules.json` records how many of each there are. `design-rules.test.ts` fails
 * on a fingerprint that is new or more frequent, whatever was fixed elsewhere, and asks for the record to be lowered
 * when one falls. `bun scripts/design-rules.ts --write` rewrites the record from the code: its diff shows, per file,
 * what changed.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

/** Class prefixes of the site's illustrations (SVG and canvas art), the one place the site draws its own pixels. */
export const ART_PREFIXES = [
  'ha-',
  'fa-',
  'isl-',
  'hero-art',
  'hero-field',
  'feature-art',
  'islands-diagram',
]
/** Stylesheets that hold only illustration rules. */
export const ART_SHEETS = ['art.css', 'features.css']
/** Files exempt from the inline-style rule, with the reason. */
export const INLINE_EXEMPT: Record<string, string> = {
  'src/og.tsx': 'social preview images are rendered by a library that reads inline styles only',
}

export interface Measures {
  /** style="…" that sets a property other than a custom property (data such as `--pm-value` is allowed). */
  inlineStyleProperties: number
  /** Class names that are neither Prismora's (`pm-*`) nor an illustration's. */
  ownClasses: number
  /** Lines of hand-written CSS outside the illustration sheets. */
  pageCssLines: number
  /** Literal colours (#hex, rgb(), hsl()) in CSS outside the illustration sheets. */
  literalColours: number
  /** Literal lengths (px, rem) in CSS outside the illustration sheets. */
  literalLengths: number
  /** `!important` anywhere in the site's CSS. */
  important: number
  /** Prismora classes in the markup that no stylesheet the site imports styles (a sheet missing from src/site.css). */
  unstyledClasses: number
}

/**
 * The files under `dir` with extension `ext`, in path order. A finding is recorded against the first file that has it
 * (a Prismora class used in two components); the directory's own order differs from machine to machine, so unsorted,
 * the same tree passed on one runner and failed on the next.
 */
export function files(dir: string, ext: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith(ext))
    .sort()
    .map((f) => join(dir, f))
}

/** Every finding, as its fingerprint `file: what` (page CSS lines as `file`, one per line). */
export function findings(root: string): Record<keyof Measures, string[]> {
  const out: Record<keyof Measures, string[]> = {
    inlineStyleProperties: [],
    ownClasses: [],
    pageCssLines: [],
    literalColours: [],
    literalLengths: [],
    important: [],
    unstyledClasses: [],
  }
  const own = new Set<string>()
  const used = new Map<string, string>()
  for (const file of files(join(root, 'src'), '.tsx')) {
    const rel = relative(root, file)
    const text = readFileSync(file, 'utf8')
    if (!(rel in INLINE_EXEMPT)) {
      for (const m of text.matchAll(/style=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
        const body = m[1] ?? m[2] ?? ''
        for (const decl of body.split(';')) {
          const prop = decl.split(':')[0]?.trim() ?? ''
          if (prop && !prop.startsWith('--'))
            out.inlineStyleProperties.push(`${rel}: ${decl.trim()}`)
        }
      }
    }
    for (const m of text.matchAll(/class="([^"]*)"/g)) {
      for (const name of (m[1] ?? '').split(/\s+/)) {
        if (name.startsWith('pm-') && !used.has(name)) used.set(name, rel)
        if (!name || name.startsWith('pm-') || ART_PREFIXES.some((p) => name.startsWith(p)))
          continue
        if (!own.has(name)) out.ownClasses.push(`${rel}: ${name}`)
        own.add(name)
      }
    }
  }
  const sheets = [...files(join(root, 'src/styles'), '.css'), join(root, 'src/site.css')].filter(
    (f) => !f.endsWith('theme.css'),
  )
  for (const file of sheets) {
    const rel = relative(root, file)
    const art = ART_SHEETS.some((s) => file.endsWith(`/${s}`))
    // Comments blanked (newlines kept, so line numbers stay right): they are not rules.
    const lines = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''))
      .split('\n')
    lines.forEach((line) => {
      const code = line.trim()
      if (code.includes('!important')) out.important.push(`${rel}: ${code}`)
      if (art) return
      if (code && !code.startsWith('@import')) out.pageCssLines.push(rel)
      if (/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i.test(code))
        out.literalColours.push(`${rel}: ${code}`)
      if (/(?<![\w-])\d*\.?\d+(?:px|rem)\b/.test(code)) out.literalLengths.push(`${rel}: ${code}`)
    })
  }
  // A class counts as styled when a rule starts with it (`.x`, `:where(.x)`, `.x[data-…]`, `.y, .x`, or nested in
  // its block's own rule, `& > :where(.x)`, as Prismora writes a part of an element), not only when it appears under
  // an ancestor: `.header .x` styles it in one place, so a missing sheet would go unseen.
  const seen = new Set<string>()
  const css = layoutSheets(root)
    .map((spec) => importedCss(Bun.resolveSync(spec, join(root, 'src/routes')), seen))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
  for (const [name, rel] of used) {
    if (!hasGlobalRule(css, name)) out.unstyledClasses.push(`${rel}: ${name}`)
  }
  return out
}

/** A root attribute can switch a global rule on or off for the entire document. */
export function hasGlobalRule(css: string, name: string): boolean {
  const rootState = String.raw`(?::root(?:\[[^\]{}]+\]|:not\(\[[^\]{}]+\]\))?\s+)?`
  return new RegExp(
    String.raw`(?:^|[,{};]\s*)(?:&\s*[>+~]?\s*)?(?::where\(|:is\()?${rootState}[\w-]*\.${name}(?![\w-])`,
    'm',
  ).test(css)
}

/** Static CSS imports of the root layout, in cascade order. */
export function layoutSheets(root: string): string[] {
  const layout = readFileSync(join(root, 'src/routes/+layout.tsx'), 'utf8')
  return new Bun.Transpiler({ loader: 'tsx' })
    .scanImports(layout)
    .filter((entry) => entry.kind === 'import-statement' && entry.path.endsWith('.css'))
    .map((entry) => entry.path)
}

/** Follow the package's exports for component sheets, just as the site build does. */
function importedCss(file: string, seen: Set<string>): string {
  if (seen.has(file)) return ''
  seen.add(file)
  const text = readFileSync(file, 'utf8')
  let all = text
  for (const match of text.matchAll(/@import\s+['"]([^'"]+\.css)['"]/g)) {
    if (match[1]) all += `\n${importedCss(Bun.resolveSync(match[1], dirname(file)), seen)}`
  }
  return all
}

/** The measures, in the order the record lists them. */
export const MEASURES: readonly (keyof Measures)[] = [
  'inlineStyleProperties',
  'ownClasses',
  'pageCssLines',
  'literalColours',
  'literalLengths',
  'important',
  'unstyledClasses',
]

/** How many findings have each fingerprint, by measure: what `design-rules.json` records. */
export type DesignRecord = Record<keyof Measures, Record<string, number>>

/** The findings counted by fingerprint, sorted, so the record's diff reads file by file. */
export function record(root: string): DesignRecord {
  const f = findings(root)
  const count = (list: string[]): Record<string, number> => {
    const out: Record<string, number> = {}
    for (const fp of [...list].sort()) out[fp] = (out[fp] ?? 0) + 1
    return out
  }
  return {
    inlineStyleProperties: count(f.inlineStyleProperties),
    ownClasses: count(f.ownClasses),
    pageCssLines: count(f.pageCssLines),
    literalColours: count(f.literalColours),
    literalLengths: count(f.literalLengths),
    important: count(f.important),
    unstyledClasses: count(f.unstyledClasses),
  }
}

/** What differs between the record and the code: fingerprints that rose (new or more often) and ones that fell. */
export function compare(
  recorded: Record<string, number>,
  now: Record<string, number>,
): { rose: string[]; fell: string[] } {
  const rose: string[] = []
  const fell: string[] = []
  for (const [fp, n] of Object.entries(now)) {
    const was = recorded[fp] ?? 0
    if (n > was) rose.push(`${fp} (${was} → ${n})`)
  }
  for (const [fp, was] of Object.entries(recorded)) {
    const n = now[fp] ?? 0
    if (n < was) fell.push(`${fp} (${was} → ${n})`)
  }
  return { rose, fell }
}

export const RECORD_FILE = 'scripts/design-rules.json'

if (import.meta.main) {
  const root = join(import.meta.dir, '..')
  const now = record(root)
  if (process.argv.includes('--write'))
    writeFileSync(join(root, RECORD_FILE), `${JSON.stringify(now, null, 2)}\n`)
  for (const [k, v] of Object.entries(now)) {
    const total = Object.values(v).reduce((a, b) => a + b, 0)
    console.log(`${k}: ${total}`)
    if (process.argv.includes('--list'))
      for (const [fp, n] of Object.entries(v)) console.log(`  ${n}× ${fp}`)
  }
}
