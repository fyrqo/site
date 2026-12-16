import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { HOSTS } from '../src/lib/hosts.ts'

/** deployment.md's adapter table, as `import path → run command` (the docs of the release this site is built with). */
function adapterTable(): Map<string, string> {
  const md = readFileSync(join(import.meta.dir, '..', 'content', 'docs', 'deployment.md'), 'utf8')
  const rows = new Map<string, string>()
  for (const line of md.split('\n')) {
    const cells = line.split('|').map((c) => c.trim())
    const from = /^`(fyrqo\/[^`]+)`$/.exec(cells[2] ?? '')?.[1]
    if (from) rows.set(from, cells[4] ?? '')
  }
  return rows
}

test("each host's import and command are the ones the released deployment guide gives", () => {
  const table = adapterTable()
  expect(table.size).toBeGreaterThan(5)
  for (const host of HOSTS) {
    const from = /from '(fyrqo\/(?:adapters\/[\w-]+|tauri))'/.exec(host.config)?.[1]
    if (!from) continue // the PWA is options, not an adapter
    const run = table.get(from)
    expect(run, `${host.id}: ${from} is not in deployment.md's table`).toBeDefined()
    // The guide's command (the first `code` of its cell) is what the host's command runs.
    const command = /`([^`]+)`/.exec(run ?? '')?.[1]
    if (command) expect(host.command, host.id).toContain(command)
  }
})

test('every host config imports defineConfig, so it compiles as copied', () => {
  for (const host of HOSTS)
    expect(host.config).toStartWith("import { defineConfig } from 'fyrqo/config'")
})
