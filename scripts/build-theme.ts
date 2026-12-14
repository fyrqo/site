/**
 * The site's Prismora theme, set once: colours from the brand seed, and the parameters every component reads (corner
 * roles, density, spacing, type scale). `bun run theme` writes src/styles/theme.css; `scripts/theme.test.ts` fails
 * when the committed file is not what this config and the installed Prismora generate.
 */
import { buildThemeCss, defineTheme } from '@prismora/elements/theme'
import { BRAND } from '../src/lib/brand.ts'

export const THEME = defineTheme({
  name: 'fyrqo',
  seed: BRAND.flame,
  secondary: BRAND.magenta,
  neutralChroma: 0.012,
  surface: 'flat',
  // Corners: one family from a 10 px base. Cards, code and panels 16 px, controls 10 px, chips (inline code, keys) 5 px:
  // a button reads as rounded beside a card, and the step between them is the same everywhere.
  radius: { base: 10, surface: 1.6, control: 1, chip: 0.5 },
  // Density and spacing as designed (a 4 px grid); the type scale's ratio, 1.2, from body text to headings.
  space: { density: 1, scale: 1 },
  typography: { font: 'grotesk', scale: 1.2 },
  // Every tab set on the site is a row of pills.
  components: { tabs: { variant: 'pills' } },
})

/** The stylesheet the theme generates. */
export const themeCss = (): string => buildThemeCss(THEME)

export const THEME_FILE = new URL('../src/styles/theme.css', import.meta.url)

if (import.meta.main) {
  await Bun.write(THEME_FILE, themeCss())
  console.log('src/styles/theme.css written')
}
