import { staticAdapter } from 'fyrqo/adapters/static'
import { defineConfig } from 'fyrqo/config'

/**
 * Applies the saved colour mode and surface before first paint (no flash).
 * Reads the envelope `{ v, d }` that the `prefs` store persists under `fyrqo:prefs`. Once the document is parsed it
 * also marks the saved choices `aria-pressed` in the switchers, before their islands wake up.
 */
const NO_FLASH = `<script>try{var p=JSON.parse(localStorage.getItem('fyrqo:prefs')||'null'),d=p&&p.d,r=document.documentElement;if(d){if(d.mode&&d.mode!=='system')r.dataset.mode=d.mode;if(d.surface)r.dataset.surface=d.surface;if(d.codeLang==='js')r.dataset.codeLang='js'}document.addEventListener('DOMContentLoaded',function(){var m=r.dataset.mode||'system',s=r.dataset.surface||'flat',l=r.dataset.codeLang||'ts';document.querySelectorAll('[data-mode-option],[data-surface-option],[data-set-lang]').forEach(function(b){var v=b.dataset.modeOption||b.dataset.surfaceOption||b.dataset.setLang;b.setAttribute('aria-pressed',String(v===(b.dataset.modeOption?m:b.dataset.surfaceOption?s:l)))})})}catch(e){}</script>`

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
  // Link preview images for every page, drawn at build time from src/og.tsx (www.fyrqo.com/docs/head-seo).
  og: {
    site: 'https://www.fyrqo.com',
    name: 'Fyrqo',
    fonts: [
      { path: '@fontsource/inter/files/inter-latin-400-normal.woff', name: 'Inter', weight: 400 },
      {
        path: '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff',
        name: 'Space Grotesk',
        weight: 700,
      },
    ],
  },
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
  // clientJs was 20 until Fyrqo 0.9.0 (2026-12-12): its client router grew by about 0.9 KB (form edits, scroll and
  // focus kept across navigations, bounded prefetch), and every script of the site together measures 21.06 KB.
  // 21.5 → 22 (2026-12-12, Fyrqo 0.10.0): the fixes for the GPT audit's findings 57–77 grew the router by 452 B (forms
  // keep each record's values) and the runtime by 150 B (control flow follows its data): 21.84 KB measured.
  budgets: { clientJs: 22, css: 40 },
})
