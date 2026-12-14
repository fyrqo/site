import { defineConfig } from 'fyrqo/config'

// The app the showcase records: built and asked real requests when the site is built (scripts/showcase.ts).
export default defineConfig({
  security: { csp: true, frameOptions: 'DENY' },
  api: { openapi: { enabled: true, info: { title: 'Showcase API', version: '1.0.0' } } },
})
