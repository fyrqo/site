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
  // Corners: 15 px for cards, code, panels and controls (buttons, fields, tabs, menu items); chips (inline code,
  // keys) half that, so a key stays a key and not a pill.
  radius: { base: 15, surface: 1, control: 1, chip: 0.5 },
  // Density and spacing as designed (a 4 px grid); the type scale's ratio, 1.2, from body text to headings.
  space: { density: 1, scale: 1 },
  typography: { font: 'grotesk', scale: 1.2 },
  // Every tab set on the site is a row of pills.
  components: { tabs: { variant: 'pills' } },
})

/** The foundation in app.css supplies the surface and preset rules. */
export const themeCss = (): string => buildThemeCss(THEME, { includeSurfaces: false })

export const THEME_FILE = new URL('../src/styles/theme.css', import.meta.url)

if (import.meta.main) {
  await Bun.write(THEME_FILE, themeCss())
  console.log('src/styles/theme.css written')
}
