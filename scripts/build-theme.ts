/** Generates the Fyrqo theme for Prismora from the brand seed. Run: `bun run theme`. */
import { buildThemeCss, defineTheme } from '@prismora/elements/theme'

const theme = defineTheme({
  name: 'fyrqo',
  seed: '#FF6A00',
  secondary: '#FF2D75',
  neutralChroma: 0.012,
  radius: 'soft',
  surface: 'flat',
  typography: { font: 'grotesk' },
})

await Bun.write(new URL('../src/styles/theme.css', import.meta.url), buildThemeCss(theme))
console.log('src/styles/theme.css written')
