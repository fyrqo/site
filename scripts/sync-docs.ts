/**
 * The docs live with the code in the core repo (`fyrqo/fyrqo`, `docs/guide`), so a feature and its
 * docs change in one commit. This copies them in before a build.
 *
 * The latest docs (`content/docs`, served at /docs) come from:
 *   1. `FYRQO_CORE=/path/to/core`, a local checkout
 *   2. the checkout `fyrqo` is linked to (`bun run link-core`), if it is linked
 *   3. GitHub: `FYRQO_CORE_REF` if set, else the `fyrqo@<installed version>` tag, else `main`
 *
 * The docs of each older minor (`content/versions/<minor>`, served at /docs/v<minor>) come from the newest
 * `fyrqo@X.Y.Z` tag of that minor; the list is derived from the core repo's tags (scripts/versions.ts) and
 * written to `content/versions.json`. Tags don't change, so each tag's docs are downloaded once into
 * `.cache/docs/<tag>` and reused. Without network a cached copy is used; a missing one fails the build,
 * unless `FYRQO_DOCS_OFFLINE=1` (local builds), which skips what isn't cached.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { olderReleases, parseTags, type Release, type VersionsManifest } from './versions.ts'

const root = join(import.meta.dir, '..')
const target = join(root, 'content', 'docs')
const versionsDir = join(root, 'content', 'versions')
const cacheDir = join(root, '.cache', 'docs')
const REPO = 'fyrqo/fyrqo'
const offline = process.env.FYRQO_DOCS_OFFLINE === '1'

function fail(message: string): never {
  console.error(`sync-docs: ${message}`)
  process.exit(1)
}

function localCore(): string | undefined {
  if (process.env.FYRQO_CORE) return resolve(process.env.FYRQO_CORE)
  const pkg = join(root, 'node_modules', 'fyrqo')
  if (!existsSync(pkg)) return undefined
  const checkout = resolve(realpathSync(pkg), '..', '..') // packages/fyrqo (or packages/cli) → repo root
  return existsSync(join(checkout, 'docs', 'guide')) ? checkout : undefined
}

function installedVersion(): string | undefined {
  try {
    const pkg: { version?: unknown } = JSON.parse(
      readFileSync(join(root, 'node_modules', 'fyrqo', 'package.json'), 'utf8'),
    )
    return typeof pkg.version === 'string' ? pkg.version : undefined
  } catch {
    return undefined
  }
}

/**
 * `docs/guide` of `ref`, as a folder: `'network'` when GitHub can't be reached, `'missing'` when the ref
 * or its docs don't exist.
 */
async function download(ref: string): Promise<string | 'network' | 'missing'> {
  let r: Response
  try {
    r = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${encodeURIComponent(ref)}`)
  } catch {
    return 'network'
  }
  if (!r.ok) return r.status === 404 ? 'missing' : 'network'
  const dir = mkdtempSync(join(tmpdir(), 'fyrqo-docs-'))
  const tar = Bun.spawnSync(
    ['tar', '-xz', '-C', dir, '--strip-components=1', '--wildcards', '*/docs/guide/*'],
    { stdin: new Uint8Array(await r.arrayBuffer()) },
  )
  const guide = join(dir, 'docs', 'guide')
  return tar.exitCode === 0 && existsSync(guide) ? guide : 'missing'
}

/** `docs/guide` of release tag `fyrqo@<version>`, from the cache or downloaded into it. */
async function tagDocs(version: string): Promise<string | 'network' | 'missing'> {
  const tag = `fyrqo@${version}`
  const cached = join(cacheDir, tag)
  if (existsSync(cached)) return cached
  if (offline) return 'network'
  const got = await download(tag)
  if (got === 'network' || got === 'missing') return got
  // Into place in one step, so an interrupted download never leaves a half copy in the cache.
  mkdirSync(cacheDir, { recursive: true })
  const staging = `${cached}.tmp-${process.pid}`
  cpSync(got, staging, { recursive: true })
  renameSync(staging, cached)
  rmSync(resolve(got, '..', '..'), { recursive: true, force: true })
  return cached
}

/** The core repo's release versions: from `git ls-remote`, else the list the last successful run cached. */
function releaseVersions(): string[] | undefined {
  const cached = join(cacheDir, 'tags.json')
  if (!offline) {
    const r = Bun.spawnSync(
      ['git', 'ls-remote', '--tags', `https://github.com/${REPO}.git`, 'fyrqo@*'],
      { stdout: 'pipe', stderr: 'pipe', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } },
    )
    if (r.exitCode === 0) {
      const versions = parseTags(r.stdout.toString())
      mkdirSync(cacheDir, { recursive: true })
      writeFileSync(cached, `${JSON.stringify(versions)}\n`)
      return versions
    }
  }
  if (!existsSync(cached)) return undefined
  const list: unknown = JSON.parse(readFileSync(cached, 'utf8'))
  return Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : undefined
}

/* ------------------------------------------------------------------ the latest docs */

const installed = installedVersion()
let source = localCore()
let from = source
if (!source) {
  const refs = [process.env.FYRQO_CORE_REF, installed && `fyrqo@${installed}`, 'main'].filter(
    (r): r is string => Boolean(r),
  )
  for (const ref of refs) {
    const got =
      ref === `fyrqo@${installed}` && installed ? await tagDocs(installed) : await download(ref)
    if (got !== 'network' && got !== 'missing') {
      source = got
      from = `${REPO}@${ref}`
      break
    }
  }
} else source = join(source, 'docs', 'guide')
if (!source || !existsSync(source))
  fail('no docs found (set FYRQO_CORE to a checkout of fyrqo/fyrqo)')
rmSync(target, { recursive: true, force: true })
cpSync(source, target, { recursive: true })
console.log(`docs: from ${from}`)

/* ------------------------------------------------------------------ older minors */

rmSync(versionsDir, { recursive: true, force: true })
const versions = releaseVersions()
if (!versions && !offline)
  fail(
    `can't list the release tags of ${REPO} (no network, nothing cached). Set FYRQO_DOCS_OFFLINE=1 to build without older docs.`,
  )
const older: Release[] = []
for (const release of olderReleases(versions ?? [], installed ?? '0.0.0')) {
  const docs = await tagDocs(release.version)
  if (docs === 'missing') {
    console.warn(`docs: fyrqo@${release.version} has no docs/guide; skipped`)
    continue
  }
  if (docs === 'network') {
    if (offline) {
      console.warn(`docs: fyrqo@${release.version} isn't cached; skipped (FYRQO_DOCS_OFFLINE)`)
      continue
    }
    fail(
      `can't download the docs of fyrqo@${release.version} and they aren't cached. Set FYRQO_DOCS_OFFLINE=1 to build without them.`,
    )
  }
  cpSync(docs, join(versionsDir, release.minor), { recursive: true })
  older.push(release)
}
const manifest: VersionsManifest = { latest: installed ?? '0.0.0', older }
writeFileSync(join(root, 'content', 'versions.json'), `${JSON.stringify(manifest, null, 2)}\n`)
console.log(
  `docs: older versions ${older.length ? older.map((r) => `${r.minor} (${r.version})`).join(', ') : 'none'}`,
)
