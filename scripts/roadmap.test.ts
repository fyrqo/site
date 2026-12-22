import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { roadmapRevision, syncRoadmap } from './roadmap.ts'
import { parseTags } from './versions.ts'

const first = 'a'.repeat(40)
const second = 'b'.repeat(40)
const markdown = (text: string) => `---\ntitle: Roadmap\n---\n${text}\n`

test('the roadmap revision and release versions come from the same listing', () => {
  const tag = `${first}\trefs/tags/fyrqo@1.2.3`
  const refs = [tag, `${first}\trefs/heads/main-test`, `${second}\trefs/heads/main`].join('\n')
  expect(roadmapRevision(refs)).toBe(second)
  expect(roadmapRevision(tag)).toBeUndefined()
  expect(parseTags(refs)).toEqual(['1.2.3'])
})

test('only the roadmap follows main and offline builds never need a download', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fyrqo-roadmap-'))
  try {
    const guide = join(dir, 'guide')
    const roadmap = join(guide, 'roadmap.md')
    const api = join(guide, 'api.md')
    mkdirSync(guide)
    writeFileSync(api, 'release API')
    const requests: string[] = []
    const refresh = (revision?: string) => {
      // A fresh sync always starts with an exact copy of the installed release.
      writeFileSync(roadmap, markdown('release'))
      return syncRoadmap(guide, dir, revision, async (sha) => {
        requests.push(sha)
        return markdown(sha)
      })
    }

    expect(await refresh()).toBeUndefined()
    expect(readFileSync(roadmap, 'utf8')).toBe(markdown('release'))
    expect(await refresh(first)).toBe(first)
    expect(await refresh(first)).toBe(first)
    expect(await refresh()).toBe(first)
    expect(readFileSync(roadmap, 'utf8')).toBe(markdown(first))
    expect(await refresh(second)).toBe(second)
    expect(readFileSync(roadmap, 'utf8')).toBe(markdown(second))
    expect(readFileSync(api, 'utf8')).toBe('release API')
    expect(requests).toEqual([first, second])

    await expect(syncRoadmap(guide, dir, first, async () => 'invalid')).rejects.toThrow(
      'frontmatter',
    )
    expect(await refresh()).toBe(second)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
