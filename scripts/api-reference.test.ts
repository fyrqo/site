import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { apiIndex, apiSections } from './api-reference.ts'

test('API imports become pages, keeping fenced headings and promoting real sections', () => {
  const source = [
    '# API reference',
    '',
    '## `fyrqo`',
    '### Exports',
    '#### `batch`',
    '```md',
    '## `fyrqo/example`',
    '```',
    '',
    '## `fyrqo/adapters/node`',
    '#### `handler`',
  ].join('\n')
  const { intro, imports } = apiSections(source)
  expect(intro.trim()).toBe('# API reference')
  expect(imports.map((p) => p.name)).toEqual(['fyrqo', 'fyrqo/adapters/node'])
  expect(imports[0]?.body).toContain('## Exports\n### `batch`')
  expect(imports[0]?.body).toContain('```md\n## `fyrqo/example`\n```')
  expect(imports[1]?.body).toContain('### `handler`')
  expect(() => apiSections('## `fyrqo/../file`')).toThrow('Unexpected')
  expect(() => apiSections('## `fyrqo`\n## `fyrqo`')).toThrow('duplicate')
})

test('the original fragment ids link to their exact declaration with no script', () => {
  const page = {
    title: 'fyrqo',
    url: '/docs/api/fyrqo',
    apiAnchor: 'fyrqo',
    toc: [{ id: 'value', text: 'value' }],
  }
  const html = apiIndex(
    [
      page,
      {
        ...page,
        apiAnchor: 'fyrqostore',
        title: 'fyrqo/store',
        url: '/docs/api/fyrqo/store',
        toc: [{ id: 'value-1', text: 'value' }],
      },
    ],
    String,
  )
  expect(html).toContain('id="fyrqo" href="/docs/api/fyrqo"')
  expect(html).toContain('id="value" href="/docs/api/fyrqo#value"')
  expect(html).toContain('id="value-1" href="/docs/api/fyrqo/store#value-1"')
})

test('the current reference keeps every declaration and no page carries the whole file', () => {
  const guide = readFileSync(join(import.meta.dir, '../content/docs/api.md'), 'utf8')
  const { imports } = apiSections(guide.replace(/^---\n[\s\S]*?\n---\n/, ''))
  const symbols = (body: string, level: number) =>
    [...body.matchAll(new RegExp(`^#{${level}} (.+)$`, 'gm'))].map((m) => m[1])
  expect(imports.flatMap((part) => symbols(part.body, 3))).toEqual(symbols(guide, 4))
  expect(Math.max(...imports.map((p) => p.body.length))).toBeLessThan(guide.length / 2)
})
