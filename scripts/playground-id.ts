import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** A deterministic directory for the workers, client runtime and editor of one playground build. */
export function playgroundId(root: string, version: string, examples: string): string {
  const hash = new Bun.CryptoHasher('sha256')
  hash.update(JSON.stringify([Bun.version, version, examples]))
  const sources = new Bun.Glob('src/playground/**/*.ts')
  const files = [...sources.scanSync({ cwd: root })].filter((name) => !name.endsWith('.test.ts'))
  for (const name of [
    'bun.lock',
    'scripts/build-playground.ts',
    'scripts/strip-types.ts',
    'src/lib/record.ts',
    'src/lib/site.ts',
    ...files.sort(),
  ]) {
    hash.update(name)
    hash.update(readFileSync(join(root, name)))
  }
  return hash.digest('hex').slice(0, 16)
}
