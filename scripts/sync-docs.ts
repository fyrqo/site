/**
 * The docs live with the code in the core repo (`fyrqo/fyrqo`, `docs/guide`), so a feature and its
 * docs change in one commit. This copies them into `content/docs` before a build, from:
 *
 *   1. `FYRQO_CORE=/path/to/core`, a local checkout
 *   2. the checkout `fyrqo` is linked to (`bun run link-core`), if it is linked
 *   3. GitHub: the `fyrqo@<installed version>` tag, else `FYRQO_CORE_REF` (default `main`)
 */
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = join(import.meta.dir, '..')
const target = join(root, 'content', 'docs')
const REPO = 'fyrqo/fyrqo'

function localCore(): string | undefined {
  if (process.env.FYRQO_CORE) return resolve(process.env.FYRQO_CORE)
  const pkg = join(root, 'node_modules', 'fyrqo')
  if (!existsSync(pkg)) return undefined
  const checkout = resolve(realpathSync(pkg), '..', '..') // packages/fyrqo (or packages/cli) → repo root
  return existsSync(join(checkout, 'docs', 'guide')) ? checkout : undefined
}

async function download(ref: string): Promise<string | undefined> {
  const r = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${ref}`)
  if (!r.ok) return undefined
  const dir = mkdtempSync(join(tmpdir(), 'fyrqo-docs-'))
  const tar = Bun.spawnSync(
    ['tar', '-xz', '-C', dir, '--strip-components=1', '--wildcards', '*/docs/guide/*'],
    {
      stdin: new Uint8Array(await r.arrayBuffer()),
    },
  )
  return tar.exitCode === 0 ? dir : undefined
}

let source = localCore()
let from = source
if (!source) {
  const version = (() => {
    try {
      return JSON.parse(readFileSync(join(root, 'node_modules', 'fyrqo', 'package.json'), 'utf8'))
        .version as string
    } catch {
      return undefined
    }
  })()
  const refs = [process.env.FYRQO_CORE_REF, version && `fyrqo@${version}`, 'main'].filter(
    Boolean,
  ) as string[]
  for (const ref of refs) {
    source = await download(ref)
    if (source) {
      from = `${REPO}@${ref}`
      break
    }
  }
}
if (!source || !existsSync(join(source, 'docs', 'guide'))) {
  console.error('sync-docs: no docs found (set FYRQO_CORE to a checkout of fyrqo/fyrqo)')
  process.exit(1)
}
rmSync(target, { recursive: true, force: true })
cpSync(join(source, 'docs', 'guide'), target, { recursive: true })
console.log(`docs: from ${from}`)
