import { staticAdapter } from '@fyrqo/adapter-static'
import { defineConfig } from 'fyrqo/config'

/**
 * Applies the saved colour mode and surface before first paint (no flash).
 * Reads the envelope `{ v, d }` that the `prefs` store persists under `fyrqo:prefs`.
 */
const NO_FLASH = `<script>try{var p=JSON.parse(localStorage.getItem('fyrqo:prefs')||'null'),d=p&&p.d,r=document.documentElement;if(d){if(d.mode&&d.mode!=='system')r.dataset.mode=d.mode;if(d.surface)r.dataset.surface=d.surface;if(d.codeLang==='js')r.dataset.codeLang='js'}}catch(e){}</script>`

/** Marks client navigations for the page transition in src/styles/nav.css (theme flips keep a plain fade). */
const PAGE_TURN = `<script>(function(r,t){document.addEventListener('fyrqo:navigate-start',function(){r.setAttribute('data-page-turn','');clearTimeout(t);t=setTimeout(function(){r.removeAttribute('data-page-turn')},900)})})(document.documentElement)</script>`

export default defineConfig({
  // No noTransform: Cloudflare would stop compressing every response. The analytics beacon is off in the dashboard.
  adapter: staticAdapter(),
  // TS runtime only: pages read icon data from npm packages on the server.
  portable: false,
  // Links and forms update the page in place; see the navigation overlay and page transition in
  // src/styles/nav.css. showAfter 0: the ember bar runs on every navigation, prefetched ones too.
  navigation: { mode: 'client', prefetch: 'hover', showAfter: 0 },
  app: {
    lang: 'en',
    head: [
      NO_FLASH,
      PAGE_TURN,
      '<meta property="og:site_name" content="Fyrqo">',
      '<meta name="twitter:card" content="summary_large_image">',
    ].join(''),
  },
  // Favicon, Apple touch, manifest and maskable icons, all from the brand mark.
  icon: { src: 'public/favicon.svg', background: '#FF6A00' },
  // Installable; pages come from the network, the last copy offline.
  pwa: {
    name: 'Fyrqo',
    description:
      'A TypeScript web framework: server-rendered HTML, compiled signals, lazy islands.',
    themeColor: '#FF6A00',
  },
  // The inline scripts above are allowed by their hashes, which the build adds to script-src.
  security: { csp: true, hsts: true, frameOptions: true, crossOriginOpenerPolicy: true },
  budgets: { clientJs: 20, css: 40 },
})
