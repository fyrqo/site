/**
 * Builds the site against a local checkout of the core repo instead of npm: for unreleased
 * changes, and in CI until a version is published.
 *
 *   bun run link-core [/path/to/core]     (default: FYRQO_CORE, then ../fyrqo, then ../framework)
 *
 * The `fyrqo` package of the checkout is registered with `bun link`, the dependency on it in
 * package.json (dependencies or devDependencies) becomes a `link:` entry (Bun's `bun link --save` form), and `bun install` runs.
 * The checkout needs `bun install` first. Undo: `git checkout package.json bun.lock && bun install`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = join(import.meta.dir, '..')
// packages/fyrqo since RFC 0010 (one package); packages/cli before it.
const isCore = (dir: string): boolean =>
  ['fyrqo', 'cli'].some((d) => existsSync(join(dir, 'packages', d, 'package.json')))
const given = process.argv[2] ?? process.env.FYRQO_CORE
const candidates = given
  ? [resolve(given)]
  : ['fyrqo', 'framework'].map((name) => resolve(root, '..', name))
const core = candidates.find(isCore)
if (!core) {
  console.error(`link-core: no checkout of fyrqo/fyrqo at ${candidates.join(' or ')}`)
  process.exit(1)
}
console.log(`link-core: using ${core}`)

type Deps = Record<string, string>
const isDeps = (v: unknown): v is Deps =>
  typeof v === 'object' && v !== null && Object.values(v).every((x) => typeof x === 'string')
/** A package.json's field, read as an object. */
const field = (json: unknown, key: string): unknown =>
  typeof json === 'object' && json !== null ? Reflect.get(json, key) : undefined
const run = (cmd: string[], cwd: string): void => {
  const r = Bun.spawnSync(cmd, { cwd, stdout: 'ignore', stderr: 'pipe' })
  if (r.exitCode !== 0) throw new Error(`${cmd.join(' ')} (in ${cwd}): ${r.stderr.toString()}`)
}
const glob = new Bun.Glob('packages/**/package.json')
const dirs = new Map<string, string>()
for (const f of glob.scanSync(core)) {
  if (f.includes('node_modules')) continue
  const m: unknown = JSON.parse(readFileSync(join(core, f), 'utf8'))
  const name = field(m, 'name')
  if (typeof name === 'string' && field(m, 'private') !== true) dirs.set(name, join(core, f, '..'))
}
const pkgFile = join(root, 'package.json')
const pkg: unknown = JSON.parse(readFileSync(pkgFile, 'utf8'))
const linked: string[] = []
for (const key of ['dependencies', 'devDependencies']) {
  const deps = field(pkg, key)
  if (!isDeps(deps) || !('fyrqo' in deps)) continue
  const dir = dirs.get('fyrqo')
  if (!dir) throw new Error(`link-core: fyrqo is not in ${core}`)
  run(['bun', 'link'], dir)
  deps.fyrqo = 'link:fyrqo'
  linked.push(key)
}
if (linked.length === 0) throw new Error('link-core: package.json does not depend on fyrqo')
writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`)
run(['bun', 'install'], root)
console.log(`linked fyrqo (${linked.join(', ')}) → ${core}`)
