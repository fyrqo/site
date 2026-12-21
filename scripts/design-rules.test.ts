import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  compare,
  files,
  hasGlobalRule,
  MEASURES,
  type Measures,
  RECORD_FILE,
  record,
} from './design-rules.ts'

const root = join(import.meta.dir, '..')
const recorded: unknown = JSON.parse(readFileSync(join(root, RECORD_FILE), 'utf8'))
const now = record(root)

/** The record of one measure, as fingerprint → count. */
function recordOf(key: keyof Measures): Record<string, number> {
  const all =
    typeof recorded === 'object' && recorded !== null ? Reflect.get(recorded, key) : undefined
  const out: Record<string, number> = {}
  if (typeof all === 'object' && all !== null)
    for (const [fp, n] of Object.entries(all)) if (typeof n === 'number') out[fp] = n
  return out
}

describe('design rules: each finding may only go away, file by file', () => {
  for (const key of MEASURES) {
    test(key, () => {
      const { rose, fell } = compare(recordOf(key), now[key])
      if (rose.length > 0)
        throw new Error(
          `${key} rose. Use Prismora's parameters, elements and patterns instead:\n  ${rose.join('\n  ')}`,
        )
      // A fall is progress: record it, so it cannot come back.
      expect(fell, `fixed: run bun scripts/design-rules.ts --write to record it`).toEqual([])
    })
  }

  test('a new finding in one file is not paid for by a fix in another', () => {
    const { rose, fell } = compare({ 'a.css': 2 }, { 'a.css': 1, 'b.css': 1 })
    expect(rose).toEqual(['b.css (0 → 1)'])
    expect(fell).toEqual(['a.css (2 → 1)'])
  })
})

test('the scan reads files in path order, so the record is the same on every machine', () => {
  const list = files(join(root, 'src'), '.tsx')
  expect(list.length).toBeGreaterThan(10)
  expect(list).toEqual([...list].sort())
})

test('document state selects global utilities without counting local descendants', () => {
  const css = ':where(:root:not([data-mode]) .pm-a, :root[data-mode] .pm-b) { display: none }'
  expect(hasGlobalRule(css, 'pm-a')).toBe(true)
  expect(hasGlobalRule(css, 'pm-b')).toBe(true)
  expect(hasGlobalRule(':root[data-mode] .header .pm-a {}', 'pm-a')).toBe(false)
  expect(hasGlobalRule(':where(.header .pm-a) {}', 'pm-a')).toBe(false)
  expect(hasGlobalRule(':root[data-mode] .pm-a-more {}', 'pm-a')).toBe(false)
})
