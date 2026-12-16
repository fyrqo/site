import { defineConfig } from 'fyrqo/config'

export default defineConfig({
  // TypeScript runtime only: the slow page's loader reads the clock.
  portable: false,
  navigation: { mode: 'client', showAfter: 0 },
})
