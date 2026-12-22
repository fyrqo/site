import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** The exact revision identified alongside the release tags, so a moving branch cannot change mid-build. */
export function roadmapRevision(refs: string): string | undefined {
  return /^([a-f0-9]{40})\trefs\/heads\/main$/m.exec(refs)?.[1]
}

/**
 * Only the current roadmap tracks main. Store its revision with the text, separately from the
 * immutable release folders. Offline, use the last successful copy, or keep the release page.
 */
export async function syncRoadmap(
  guide: string,
  cacheDir: string,
  revision: string | undefined,
  download: (revision: string) => Promise<string>,
): Promise<string | undefined> {
  const file = join(guide, 'roadmap.md')
  const cache = join(cacheDir, 'roadmap.json')
  if (existsSync(cache)) {
    const saved: { revision: string; markdown: string } = JSON.parse(readFileSync(cache, 'utf8'))
    if (!revision || saved.revision === revision) {
      writeFileSync(file, saved.markdown)
      return saved.revision
    }
  }
  if (!revision) return
  const markdown = await download(revision)
  if (!markdown.startsWith('---\n') || !markdown.includes('\n---\n'))
    throw new Error('The core roadmap has no Markdown frontmatter')
  const staging = `${cache}.tmp-${process.pid}`
  writeFileSync(staging, JSON.stringify({ revision, markdown }))
  renameSync(staging, cache)
  writeFileSync(file, markdown)
  return revision
}
