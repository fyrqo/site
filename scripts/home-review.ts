/**
 * What the home page was last read against: for each guide page behind a card, a runtime or a host, its description and
 * its headings (home-review.json). A release that gives a page a new section, or takes one away, makes
 * home.test.ts fail and say which words to read again. This writes the record, once they are right:
 *   bun scripts/home-review.ts --write
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')
export const REVIEW_FILE = join(import.meta.dir, 'home-review.json')

export type Review = Record<string, string[]>

/** A guide page as the review keeps it: its description, then its headings of the first two levels. */
export function outline(markdown: string): string[] {
  const description = /^description: (.*)$/m.exec(markdown)?.[1] ?? ''
  let fenced = false
  const headings = markdown.split('\n').filter((line) => {
    if (line.startsWith('```')) fenced = !fenced
    return !fenced && /^##{1,2} /.test(line)
  })
  return [description, ...headings]
}

/** What changed on the pages since the home page was read against them, a line for each. */
export function changedSince(kept: Review, now: Review): string[] {
  const out: string[] = []
  for (const [id, lines] of Object.entries(now)) {
    const before = kept[id] ?? []
    const added = lines.filter((line) => !before.includes(line))
    const gone = before.filter((line) => !lines.includes(line))
    if (added.length || gone.length)
      out.push(
        [`${id}.md`, ...added.map((l) => `  + ${l}`), ...gone.map((l) => `  - ${l}`)].join('\n'),
      )
  }
  return out
}

/** The outlines of these guide pages, as this build has them. */
export const reviewOf = (ids: Iterable<string>): Review =>
  Object.fromEntries(
    [...new Set(ids)]
      .sort()
      .map((id) => [id, outline(readFileSync(join(root, 'content', 'docs', `${id}.md`), 'utf8'))]),
  )

if (import.meta.main && process.argv.includes('--write')) {
  const { FEATURES, MATRIX } = await import('../src/lib/home.ts')
  const { HOSTS } = await import('../src/lib/hosts.ts')
  const ids = [
    ...FEATURES.map((f) => f.doc),
    ...MATRIX.map((r) => r.doc),
    ...HOSTS.map((h) => h.doc.replace('/docs/', '')),
  ]
  writeFileSync(REVIEW_FILE, `${JSON.stringify(reviewOf(ids), null, 2)}\n`)
}
