import { describe, expect, test } from 'bun:test'
import { docUrl, minorOf, versionHref, versionLinks } from '../src/lib/docs-versions.ts'
import { compareVersions, guideFiles, olderReleases, parseTags } from './versions.ts'

const LS_REMOTE = [
  'a1\trefs/tags/fyrqo@0.1.7',
  'a2\trefs/tags/fyrqo@0.2.0',
  'a3\trefs/tags/fyrqo@0.4.0',
  'a4\trefs/tags/fyrqo@0.5.0',
  'a5\trefs/tags/fyrqo@0.6.0',
  'a6\trefs/tags/fyrqo@0.6.1',
  'a7\trefs/tags/fyrqo@0.6.1^{}',
  'a8\trefs/tags/fyrqo@0.7.0',
  'a9\trefs/tags/fyrqo@0.7.1',
  'b0\trefs/tags/fyrqo@0.8.0-next.1',
  'b1\trefs/tags/create-fyrqo@0.7.1',
  '',
].join('\n')

describe('release tags', () => {
  test('parseTags keeps released fyrqo versions once, oldest first', () => {
    expect(parseTags(LS_REMOTE)).toEqual([
      '0.1.7',
      '0.2.0',
      '0.4.0',
      '0.5.0',
      '0.6.0',
      '0.6.1',
      '0.7.0',
      '0.7.1',
    ])
  })

  test('compareVersions is numeric, not lexical', () => {
    expect(compareVersions('0.10.0', '0.9.3')).toBeGreaterThan(0)
    expect(compareVersions('0.6', '0.6.1')).toBeLessThan(0)
    expect(compareVersions('1.0.0', '1.0')).toBe(0)
  })

  test('olderReleases: each minor below the installed one, its newest patch, newest first', () => {
    const versions = parseTags(LS_REMOTE)
    expect(olderReleases(versions, '0.7.1', '0.5')).toEqual([
      { minor: '0.6', version: '0.6.1' },
      { minor: '0.5', version: '0.5.0' },
    ])
    expect(olderReleases(versions, '0.7.1', '0.2').map((r) => r.minor)).toEqual([
      '0.6',
      '0.5',
      '0.4',
      '0.2',
    ])
  })

  test('olderReleases: when 0.8 is installed, 0.7 becomes an older version by itself', () => {
    const versions = [...parseTags(LS_REMOTE), '0.8.0']
    expect(olderReleases(versions, '0.8.0', '0.5')).toEqual([
      { minor: '0.7', version: '0.7.1' },
      { minor: '0.6', version: '0.6.1' },
      { minor: '0.5', version: '0.5.0' },
    ])
    // A linked, unreleased core (0.8.0-next) counts as 0.8 too.
    expect(olderReleases(parseTags(LS_REMOTE), '0.8.0-next.3', '0.7')).toEqual([
      { minor: '0.7', version: '0.7.1' },
    ])
  })
})

describe('docs URLs', () => {
  test('the latest docs keep their URLs; older minors live under /docs/v<minor>', () => {
    expect(docUrl('introduction')).toBe('/docs')
    expect(docUrl('signals')).toBe('/docs/signals')
    // An older introduction has its own name: a URL ending in `v0.6` would read as a file.
    expect(docUrl('introduction', '0.6')).toBe('/docs/v0.6/introduction')
    expect(docUrl('signals', '0.6')).toBe('/docs/v0.6/signals')
  })

  test('minorOf reads the version from a URL', () => {
    expect(minorOf('/docs/v0.6/signals')).toBe('0.6')
    expect(minorOf('/docs/v0.10/introduction')).toBe('0.10')
    expect(minorOf('/docs/signals')).toBeUndefined()
    expect(minorOf('/docs')).toBeUndefined()
    expect(minorOf('/docs/v0.6.1/x')).toBeUndefined()
  })
})

describe('links in older docs', () => {
  test('versionHref points docs links at the version, keeping anchors and queries', () => {
    expect(versionHref('/docs/islands', '0.6')).toBe('/docs/v0.6/islands')
    expect(versionHref('/docs/routing#typed-routes', '0.6')).toBe('/docs/v0.6/routing#typed-routes')
    expect(versionHref('/docs', '0.6')).toBe('/docs/v0.6/introduction')
    expect(versionHref('/docs/', '0.6')).toBe('/docs/v0.6/introduction')
    expect(versionHref('/docs#why', '0.6')).toBe('/docs/v0.6/introduction#why')
    expect(versionHref('/docs/signals.md', '0.6')).toBe('/docs/v0.6/signals.md')
  })

  test('versionHref leaves other links alone', () => {
    for (const href of [
      '/playground',
      '/brand',
      '/docsearch',
      '/docs.md',
      'https://www.fyrqo.com/docs/signals',
      '#anchor',
      '/docs/v0.5/signals',
    ])
      expect(versionHref(href, '0.6')).toBe(href)
  })

  test('versionLinks rewrites inline links and definitions, not code', () => {
    const md = [
      'See [islands](/docs/islands) and [typed routes](/docs/routing#typed-routes).',
      'Back to [the start](/docs) or [the playground](/playground).',
      '[ref]: /docs/signals',
      '',
      '```md',
      'A [link in code](/docs/islands) stays.',
      '```',
      '',
      '````md',
      '```',
      '[nested](/docs/islands)',
      '```',
      '````',
      'After [the fence](/docs/config).',
    ].join('\n')
    expect(versionLinks(md, '0.6')).toBe(
      [
        'See [islands](/docs/v0.6/islands) and [typed routes](/docs/v0.6/routing#typed-routes).',
        'Back to [the start](/docs/v0.6/introduction) or [the playground](/playground).',
        '[ref]: /docs/v0.6/signals',
        '',
        '```md',
        'A [link in code](/docs/islands) stays.',
        '```',
        '',
        '````md',
        '```',
        '[nested](/docs/islands)',
        '```',
        '````',
        'After [the fence](/docs/v0.6/config).',
      ].join('\n'),
    )
  })

  test('versionLinks keeps a fence open past a marker with an info string, and leaves inline code alone', () => {
    const md = [
      '````md',
      '```ts',
      '[in code](/docs/islands)',
      '````',
      'Write `[a](/docs/x)` for [b](/docs/y).',
    ].join('\n')
    expect(versionLinks(md, '0.6')).toBe(
      [
        '````md',
        '```ts',
        '[in code](/docs/islands)',
        '````',
        'Write `[a](/docs/x)` for [b](/docs/v0.6/y).',
      ].join('\n'),
    )
  })
})

test('guides with the same navigation order start in filename order across filesystems', () => {
  const files = ['realtime.md', 'ignored.txt', 'jobs.md']
  expect(guideFiles(files)).toEqual(['jobs.md', 'realtime.md'])
  expect(guideFiles(files.reverse())).toEqual(['jobs.md', 'realtime.md'])
})
