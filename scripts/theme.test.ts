import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { THEME_FILE, themeCss } from './build-theme.ts'

test('src/styles/theme.css is what the theme config and the installed Prismora generate (bun run theme)', () => {
  expect(readFileSync(THEME_FILE, 'utf8')).toBe(themeCss())
})
