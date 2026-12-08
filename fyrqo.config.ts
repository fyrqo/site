import { staticAdapter } from '@fyrqo/adapter-static'
import { defineConfig } from 'fyrqo/config'

/**
 * Applies the saved colour mode and surface before first paint (no flash).
 * Reads the envelope `{ v, d }` that the `prefs` store persists under `fyrqo:prefs`.
 */
const NO_FLASH = `<script>try{var p=JSON.parse(localStorage.getItem('fyrqo:prefs')||'null'),d=p&&p.d,r=document.documentElement;if(d){if(d.mode&&d.mode!=='system')r.dataset.mode=d.mode;if(d.surface)r.dataset.surface=d.surface;if(d.codeLang==='js')r.dataset.codeLang='js'}}catch(e){}</script>`

export default defineConfig({
  adapter: staticAdapter(),
  // TS runtime only: pages read icon data from npm packages on the server.
  portable: false,
  // Links and forms update the page in place; see the navigation overlay in src/styles/nav.css.
  navigation: { mode: 'client', prefetch: 'hover' },
  app: {
    lang: 'en',
    head: [
      NO_FLASH,
      '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
      '<link rel="apple-touch-icon" href="/brand/fyrqo-180.png">',
      '<meta name="theme-color" content="#FF6A00">',
      '<meta property="og:site_name" content="Fyrqo">',
      '<meta name="twitter:card" content="summary_large_image">',
    ].join(''),
  },
  budgets: { clientJs: 20, css: 40 },
})
