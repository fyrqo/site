import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_HOST, HOSTS, type Host } from '../src/lib/hosts.ts'

/** What a host's config imports its adapter or target from; none for the PWA, which is options. */
const importOf = (host: Host): string | undefined =>
  /from '(fyrqo\/(?!config')[\w/-]+)'/.exec(host.config)?.[1]

/**
 * deployment.md's table of adapters and targets, as `import path → its row's cells` (the docs of the release this
 * site is built with).
 */
function adapterTable(): Map<string, { name: string; run: string }> {
  const md = readFileSync(join(import.meta.dir, '..', 'content', 'docs', 'deployment.md'), 'utf8')
  const rows = new Map<string, { name: string; run: string }>()
  for (const line of md.split('\n')) {
    const cells = line.split('|').map((c) => c.trim())
    const from = /^`(fyrqo\/[^`]+)`$/.exec(cells[2] ?? '')?.[1]
    if (from) rows.set(from, { name: cells[1] ?? '', run: cells[4] ?? '' })
  }
  return rows
}

test("each host's import and command are the ones the released deployment guide gives", () => {
  const table = adapterTable()
  expect(table.size).toBeGreaterThan(5)
  for (const host of HOSTS) {
    const from = importOf(host)
    if (!from) continue
    const row = table.get(from)
    expect(row, `${host.id}: ${from} is not in deployment.md's table`).toBeDefined()
    // The guide's command (the first `code` of its cell) is what the host's command runs.
    const command = /`([^`]+)`/.exec(row?.run ?? '')?.[1]
    if (command) expect(host.command, host.id).toContain(command)
  }
})

test('every adapter and target of the deployment guide has a host, its default the one checked first', () => {
  const hosts = new Map(HOSTS.map((h) => [importOf(h), h.id]))
  const missing = [...adapterTable()].filter(([from]) => !hosts.has(from))
  expect(
    missing.map(([from, row]) => `${row.name} (${from})`),
    "deployment.md's table has rows without a host: add each to HOSTS in src/lib/hosts.ts",
  ).toEqual([])
  const standard = [...adapterTable()].find(([, row]) => row.name.includes('(default)'))?.[0]
  expect(hosts.get(standard)).toBe(DEFAULT_HOST)
})

test('every host config imports defineConfig, so it compiles as copied', () => {
  for (const host of HOSTS)
    expect(host.config).toStartWith("import { defineConfig } from 'fyrqo/config'")
})

test('the hosts called experimental are the ones the support table calls so', () => {
  const md = readFileSync(join(import.meta.dir, '..', 'content', 'docs', 'support.md'), 'utf8')
  /** "Vercel, Netlify, AWS Lambda" in the first cell, "experimental" in the second. */
  const states = md.split('\n').flatMap((line) => {
    const [, names = '', state = ''] = line.split('|').map((c) => c.trim())
    return state === 'experimental' || state === 'supported' ? [{ names, state }] : []
  })
  expect(states.length).toBeGreaterThan(4)
  const named = HOSTS.filter((host) => {
    const row = states.find(({ names }) =>
      names.toLowerCase().includes(host.name.toLowerCase().split(/[ .]/)[0] ?? ''),
    )
    if (row)
      expect(
        host.experimental ?? false,
        `${host.name}: support.md says ${row.state} (set \`experimental\` in src/lib/hosts.ts)`,
      ).toBe(row.state === 'experimental')
    return row
  })
  // All but the two that the table has no row for.
  expect(HOSTS.filter((h) => !named.includes(h)).map((h) => h.id)).toEqual(['tauri', 'pwa'])
})
