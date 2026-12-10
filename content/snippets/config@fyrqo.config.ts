import { cloudflareAdapter } from 'fyrqo/adapters/cloudflare'
import { defineConfig } from 'fyrqo/config'

export default defineConfig({
  adapter: cloudflareAdapter(), // or bun, node, deno, vercel, netlify, static…
  app: { prerender: 'moderate', viewTransitions: true },
  budgets: { clientJs: 15, css: 20 }, // brotli KB; the build fails above them
})
