/**
 * Every Prismora element the site writes is defined somewhere: by the Elements island's map (src/lib/elements.ts) or
 * by a static import. A tag missing from both stays the server's markup, without its behaviour, and nothing else
 * notices.
 */
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = join(import.meta.dir, '..')
const manifestFile = join(root, 'node_modules', '@prismora', 'elements', 'custom-elements.json')

/** Prismora's modules by the tags they define (`pm-tab` → `tabs`), from its custom elements manifest. */
function modulesByTag(): Map<string, string> {
  const manifest: unknown = JSON.parse(readFileSync(manifestFile, 'utf8'))
  const out = new Map<string, string>()
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
  const get = (v: unknown, key: string): unknown =>
    typeof v === 'object' && v !== null ? Reflect.get(v, key) : undefined
  for (const mod of list(get(manifest, 'modules'))) {
    const path = get(mod, 'path')
    const name = typeof path === 'string' ? /([\w-]+)\.ts$/.exec(path)?.[1] : undefined
    for (const d of list(get(mod, 'declarations'))) {
      const tag = get(d, 'tagName')
      if (name && typeof tag === 'string') out.set(tag, name)
    }
  }
  return out
}

/** The site's own source files (not the generated content, which build-content.ts writes from its own templates). */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return e.name === 'generated' ? [] : sources(path)
    return /\.tsx?$/.test(e.name) ? [path] : []
  })
}

const files = [...sources(join(root, 'src')), join(root, 'scripts', 'build-content.ts')]
const TAG = /<(pm-[a-z][a-z-]*)|createElement\(\s*['"](pm-[a-z][a-z-]*)['"]/g
const DEFINE = /['"]@prismora\/elements\/([\w-]+)['"]/g

describe('Prismora elements', () => {
  test('every tag the site writes is defined by a module the site loads', () => {
    const byTag = modulesByTag()
    const loaded = new Set<string>()
    const used = new Map<string, string>()
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(DEFINE)) if (m[1]) loaded.add(m[1])
      for (const m of text.matchAll(TAG)) {
        const tag = m[1] ?? m[2]
        if (tag && !used.has(tag)) used.set(tag, relative(root, file))
      }
    }
    expect(used.size).toBeGreaterThan(5)
    const missing = [...used]
      .filter(([tag]) => {
        const mod = byTag.get(tag)
        return !mod || !loaded.has(mod)
      })
      .map(([tag, file]) => `${tag} (${file}): ${byTag.get(tag) ?? 'not a Prismora element'}`)
    expect(missing).toEqual([])
  })
})
