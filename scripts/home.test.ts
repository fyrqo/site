/**
 * The home page against the docs of the release this site is built with (content/docs): the runtimes are the ones
 * `backend.runtime` takes, the systems, browsers and versions it names are the guide's, and every guide page has a
 * place on it or a reason not to. hosts.test.ts does the same for the hosts.
 */
import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ALSO, FAQ, FEATURES, MATRIX, NO_FEATURE, RUNS_ON } from '../src/lib/home.ts'
import { APP_PLATFORMS, BROWSERS, HOSTS } from '../src/lib/hosts.ts'
import { EXPERIMENTAL, RUNTIMES } from '../src/lib/runtimes.ts'
import { listOf } from '../src/lib/words.ts'
import { changedSince, outline, REVIEW_FILE, reviewOf } from './home-review.ts'
import { lighthouseOf, speedOf } from './measured.ts'
import { guideFiles } from './versions.ts'

const dir = join(import.meta.dir, '..', 'content', 'docs')
/** The guide's pages, by id. */
const GUIDE = new Map(
  guideFiles(readdirSync(dir)).map((f) => [
    f.replace(/\.md$/, ''),
    readFileSync(join(dir, f), 'utf8'),
  ]),
)
const page = (id: string): string => {
  const text = GUIDE.get(id)
  if (text === undefined) throw new Error(`content/docs/${id}.md does not exist`)
  return text
}
const field = (id: string, name: string): string =>
  new RegExp(`^${name}: (.*)$`, 'm').exec(page(id))?.[1] ?? ''

/** What is wrong with the places of the guide's pages, a line for each, with what to do. */
export function misplaced(
  guide: Iterable<string>,
  shown: readonly string[],
  also: readonly string[],
  noFeature: readonly string[],
): string[] {
  const pages = new Set(guide)
  const places = new Set([...shown, ...also])
  const out: string[] = []
  for (const id of pages) {
    if (places.has(id) && noFeature.includes(id))
      out.push(`${id}: is on the home page and in NO_FEATURE too: remove it from NO_FEATURE.`)
    if (!places.has(id) && !noFeature.includes(id))
      out.push(
        `${id}: a guide page with no place on the home page. In src/lib/home.ts give it a card (FEATURES) or a name under "Also in the box" (ALSO), or, when it describes no feature, an entry with the reason in NO_FEATURE.`,
      )
  }
  for (const id of new Set([...places, ...noFeature]))
    if (!pages.has(id))
      out.push(
        `${id}: named in src/lib/home.ts, hosts.ts or runtimes.ts, but the guide has no such page: remove or rename it.`,
      )
  for (const id of also)
    if (shown.includes(id) || also.indexOf(id) !== also.lastIndexOf(id))
      out.push(`${id}: has a card, host or runtime, or is listed twice: remove it from ALSO.`)
  return out
}

test('a page without a place, a stale entry and a double one are each found', () => {
  expect(misplaced(['a', 'b', 'c'], ['a'], ['b'], ['c'])).toEqual([])
  expect(misplaced(['a', 'new'], ['a'], [], [])).toEqual([
    expect.stringContaining('new: a guide page with no place'),
  ])
  expect(misplaced(['a'], ['a'], [], ['gone'])).toEqual([
    expect.stringContaining('gone: named in src/lib/home.ts'),
  ])
  expect(misplaced(['a'], ['a'], ['a'], ['a'])).toHaveLength(2)
})

test('every guide page has a place on the home page, or a reason not to', () => {
  const shown = [
    ...FEATURES.map((f) => f.doc),
    ...HOSTS.map((h) => h.doc.replace('/docs/', '')),
    ...MATRIX.map((r) => r.doc),
  ]
  expect(misplaced(GUIDE.keys(), shown, ALSO, Object.keys(NO_FEATURE))).toEqual([])
})

test('the words of the cards were read against the guide pages of this release', () => {
  expect(outline('---\ndescription: A.\n---\n# T\n## One\n```sh\n## no\n```\n### Two\n')).toEqual([
    'A.',
    '## One',
    '### Two',
  ])
  expect(changedSince({ a: ['x', 'gone'] }, { a: ['x', 'new'], b: ['y'] })).toEqual([
    'a.md\n  + new\n  - gone',
    'b.md\n  + y',
  ])
  const ids = [
    ...FEATURES.map((f) => f.doc),
    ...MATRIX.map((r) => r.doc),
    ...HOSTS.map((h) => h.doc.replace('/docs/', '')),
  ]
  const kept = JSON.parse(readFileSync(REVIEW_FILE, 'utf8'))
  expect(
    changedSince(kept, reviewOf(ids)),
    'These guide pages have changed. Read the cards, runtimes, hosts and answers about them again (src/lib/home.ts, hosts.ts), correct what is old, then: bun scripts/home-review.ts --write',
  ).toEqual([])
})

test('the speeds are the rows of the performance page, and the scores what CI asks for', () => {
  const speeds = speedOf(page('performance'))
  expect(speeds.length).toBeGreaterThan(4)
  for (const { hosts } of speeds)
    expect(hosts.map((h) => h.name).sort()).toEqual(['Bun', 'Deno', 'Duoryn', 'Node', 'Rust'])
  expect(() => speedOf('| Route | What it does |')).toThrow('no table')
  const asked = lighthouseOf(
    JSON.parse(readFileSync(join(import.meta.dir, '..', 'lighthouserc.json'), 'utf8')),
  )
  expect(asked.home.map((c) => c.id)).toEqual([
    'performance',
    'accessibility',
    'best-practices',
    'seo',
  ])
  expect(asked.pages).not.toContain('/')
  expect(() => lighthouseOf({})).toThrow('no home page')
})

test('the runtimes are the values of backend.runtime, all of them shown', () => {
  const row = /^\| `backend\.runtime` \| `([^`]+)`/m.exec(page('config'))?.[1]
  if (!row)
    throw new Error('config.md has no row for `backend.runtime` any more: read it here anew')
  const values = [...row.matchAll(/"([^"]+)"/g)].map((m) => m[1] ?? '')
  expect(
    Object.keys(RUNTIMES).sort(),
    'config.md lists other runtimes: change RUNTIMES (src/lib/runtimes.ts) and CARDS (src/lib/home.ts)',
  ).toEqual(values.sort())
  expect(MATRIX.map((r) => r.name)).toEqual(Object.values(RUNTIMES).map((r) => r.name))
  const strip = RUNS_ON.map((r) => r.name)
  for (const r of MATRIX) expect(strip).toContain(r.name)
})

test('the runtimes called experimental are the ones the guide calls so', () => {
  expect(
    page('runtimes').includes(EXPERIMENTAL),
    `runtimes.md does not say "${EXPERIMENTAL}": set \`experimental\` in src/lib/runtimes.ts as it says now`,
  ).toBe(true)
})

test('the systems of an app and the browsers of an extension are the ones the guide names', () => {
  expect(field('apps', 'description')).toContain(listOf(APP_PLATFORMS.map((p) => p.name)))
  expect(field('extension', 'description')).toContain(listOf(BROWSERS.map((b) => b.name)))
})

test("a version a card or an answer names is the guide's", () => {
  /** "OpenAPI 3.2", "Tauri 2": a name and its version. */
  const versions = (text: string) => text.match(/\b(?!Bun\b)[A-Z]\w+ \d+(?:\.\d+)*\b/g) ?? []
  // A page's description, not all of its text, where an older version may still be spoken of.
  for (const f of FEATURES)
    for (const v of versions(`${f.title}. ${f.body}`))
      expect(
        field(f.doc, 'description'),
        `the card "${f.title}" says ${v}, ${f.doc}.md does not`,
      ).toContain(v)
  const all = [...GUIDE.keys()].map((id) => field(id, 'description')).join('\n')
  for (const item of FAQ)
    for (const v of versions(item.a))
      expect(all, `the answer to "${item.q}" says ${v}, no guide page does`).toContain(v)
})
