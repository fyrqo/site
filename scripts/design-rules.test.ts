import { expect, test } from 'bun:test'
import { join } from 'node:path'
import limits from './design-rules.json'
import { findings, type Measures, measure } from './design-rules.ts'

const root = join(import.meta.dir, '..')
const now = measure(root)
const all = findings(root)

for (const key of Object.keys(limits) as (keyof Measures)[]) {
  test(`${key} does not rise (limit ${limits[key]})`, () => {
    if (now[key] > limits[key]) {
      throw new Error(
        `${key} rose to ${now[key]} (limit ${limits[key]}). Use Prismora's parameters, elements and patterns instead:\n  ${all[key].join('\n  ')}`,
      )
    }
    // A fall is progress: record it, so it cannot come back.
    expect(now[key], `${key} fell to ${now[key]}: lower it in scripts/design-rules.json`).toBe(
      limits[key],
    )
  })
}
