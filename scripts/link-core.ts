/**
 * Builds the site against a local checkout of the core repo instead of npm: for unreleased
 * changes, and in CI until a version is published.
 *
 *   bun run link-core [/path/to/core]     (default: FYRQO_CORE, then ../fyrqo)
 *
 * Every public package of the checkout is registered with `bun link`, the Fyrqo dependencies in
 * package.json become `link:` entries (Bun's `bun link --save` form), and `bun install` runs.
 * The checkout needs `bun install` first. Undo: `git checkout package.json bun.lock && bun install`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = join(import.meta.dir, '..')
const core = resolve(process.argv[2] ?? process.env.FYRQO_CORE ?? join(root, '..', 'fyrqo'))
// packages/fyrqo since RFC 0010 (one package); packages/cli before it.
if (!['fyrqo', 'cli'].some((d) => existsSync(join(core, 'packages', d, 'package.json')))) {
  console.error(`link-core: ${core} is not a checkout of fyrqo/fyrqo`)
  process.exit(1)
}
const run = (cmd: string[], cwd: string): void => {
  const r = Bun.spawnSync(cmd, { cwd, stdout: 'ignore', stderr: 'pipe' })
  if (r.exitCode !== 0) throw new Error(`${cmd.join(' ')} (in ${cwd}): ${r.stderr.toString()}`)
}
const wanted = Object.keys({
  ...JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies,
}).filter((n) => n === 'fyrqo' || n.startsWith('@fyrqo/'))
const glob = new Bun.Glob('packages/**/package.json')
const dirs = new Map<string, string>()
for (const f of glob.scanSync(core)) {
  if (f.includes('node_modules')) continue
  const m = JSON.parse(readFileSync(join(core, f), 'utf8')) as { name: string; private?: boolean }
  if (!m.private) dirs.set(m.name, join(core, f, '..'))
}
const pkgFile = join(root, 'package.json')
const pkg = JSON.parse(readFileSync(pkgFile, 'utf8')) as { dependencies: Record<string, string> }
for (const name of wanted) {
  const dir = dirs.get(name)
  if (!dir) throw new Error(`link-core: ${name} is not in ${core}`)
  run(['bun', 'link'], dir)
  pkg.dependencies[name] = `link:${name}`
}
writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`)
run(['bun', 'install'], root)
console.log(`linked ${wanted.join(', ')} → ${core}`)
