/**
 * The site's design rules, measured. The look comes from Prismora (theme parameters, elements, patterns); the site's
 * own CSS is limited to its illustrations. Each count below may only fall: `design-rules.test.ts` fails when one rises,
 * and asks for the recorded limit in `design-rules.json` to be lowered when one falls.
 */
import { readdirSync, readFileSync } from 'node:fs'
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
  /** Prismora classes in the markup that no stylesheet the site imports styles (a sheet missing from src/app.css). */
  unstyledClasses: number
}

function files(dir: string, ext: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith(ext))
    .map((f) => join(dir, f))
}

/** Every finding, as `file: what`, so a failing test says where. */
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
  const sheets = [...files(join(root, 'src/styles'), '.css'), join(root, 'src/app.css')].filter(
    (f) => !f.endsWith('theme.css'),
  )
  for (const file of sheets) {
    const rel = relative(root, file)
    const art = ART_SHEETS.some((s) => file.endsWith(`/${s}`))
    // Comments blanked (newlines kept, so line numbers stay right): they are not rules.
    const lines = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''))
      .split('\n')
    lines.forEach((line, i) => {
      const at = `${rel}:${i + 1}`
      if (line.includes('!important')) out.important.push(at)
      if (art) return
      const code = line.trim()
      if (code && !code.startsWith('@import')) out.pageCssLines.push(at)
      if (/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i.test(code))
        out.literalColours.push(`${at}: ${code}`)
      if (/(?<![\w-])\d*\.?\d+(?:px|rem)\b/.test(code)) out.literalLengths.push(`${at}: ${code}`)
    })
  }
  // A class counts as styled when a rule starts with it (`.x`, `:where(.x)`, `.x[data-…]`, `.y, .x`), not only
  // when it appears under an ancestor: `.header .x` styles it in one place, so a missing sheet would go unseen.
  const css = importedCss(root, join(root, 'src/app.css'), new Set()).replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  )
  for (const [name, rel] of used) {
    const leads = new RegExp(
      `(?:^|[,{};]\\s*)(?::where\\(|:is\\()?[\\w-]*\\.${name}(?![\\w-])`,
      'm',
    )
    if (!leads.test(css)) out.unstyledClasses.push(`${rel}: ${name}`)
  }
  return out
}

/** The text of a stylesheet and, recursively, of every sheet it imports (Prismora's through its package exports). */
function importedCss(root: string, file: string, seen: Set<string>): string {
  if (seen.has(file)) return ''
  seen.add(file)
  const text = readFileSync(file, 'utf8')
  let all = text
  for (const m of text.matchAll(/@import\s+"([^"]+)"/g)) {
    const spec = m[1] ?? ''
    const path = spec.startsWith('@prismora/elements/css')
      ? join(
          root,
          'node_modules/@prismora/elements/css/dist',
          spec.slice('@prismora/elements/css'.length) || 'prismora.css',
        )
      : spec.startsWith('.')
        ? join(dirname(file), spec)
        : ''
    if (path.endsWith('.css')) all += `\n${importedCss(root, path, seen)}`
  }
  return all
}

/** The counts of {@link findings}. */
export function measure(root: string): Measures {
  const f = findings(root)
  return {
    inlineStyleProperties: f.inlineStyleProperties.length,
    ownClasses: f.ownClasses.length,
    pageCssLines: f.pageCssLines.length,
    literalColours: f.literalColours.length,
    literalLengths: f.literalLengths.length,
    important: f.important.length,
    unstyledClasses: f.unstyledClasses.length,
  }
}

if (import.meta.main) {
  const f = findings(process.cwd())
  for (const [k, v] of Object.entries(f)) {
    console.log(`${k}: ${v.length}`)
    if (process.argv.includes('--list')) for (const x of v) console.log(`  ${x}`)
  }
}
