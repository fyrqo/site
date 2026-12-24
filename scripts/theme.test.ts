import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import settings from '../prismora.json'
import { THEME_FILE, theme, themeCss } from './build-theme.ts'
import { layoutSheets } from './design-rules.ts'

test('src/styles/theme.css is what the theme config and the installed Prismora generate (bun run theme)', () => {
  expect(readFileSync(THEME_FILE, 'utf8')).toBe(themeCss())
})

test('Prismora reads the same settings as the site and the layout loads one palette', () => {
  expect(settings.theme).toBe('scripts/build-theme.ts')
  expect(settings.css).toBe('src/styles/theme.css')
  expect<string | undefined>(settings.font).toBe(theme.typography?.font)
  const imports = layoutSheets(join(import.meta.dir, '..'))
  expect(imports.filter((path) => !path.startsWith('@prismora/fonts/'))).toEqual([
    '@prismora/elements/css/foundation-core.css',
    '../styles/theme.css',
    '../site.css',
  ])
})
