import { noFlashScript } from '@prismora/elements/theme'
import { staticAdapter } from 'fyrqo/adapters/static'
import { defineConfig } from 'fyrqo/config'

/**
 * Applies the saved language of code examples before first paint (no flash). Reads the envelope `{ v, d }` that the
 * `prefs` store persists under `fyrqo:prefs`. Once the document is parsed it also marks the saved choice
 * `aria-pressed` in the code blocks' TS / JS switches, before the CodeCopy island wakes up.
 */
const CODE_LANG = `<script>try{var p=JSON.parse(localStorage.getItem('fyrqo:prefs')||'null'),d=p&&p.d,r=document.documentElement;if(d&&d.codeLang==='js')r.dataset.codeLang='js';document.addEventListener('DOMContentLoaded',function(){var l=r.dataset.codeLang||'ts';document.querySelectorAll('[data-set-lang]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.setLang===l))})})}catch(e){}</script>`

/**
 * Carries a colour mode and surface saved before the site used Prismora's theme controller (the `prefs` store under
 * `fyrqo:prefs`) over to the controller's key `pm-theme`, once, so a returning reader keeps them. Runs before
 * Prismora's no-flash script, which then applies them.
 */
const CARRY_THEME = `<script>try{if(!localStorage.getItem('pm-theme')){var p=JSON.parse(localStorage.getItem('fyrqo:prefs')||'null'),d=p&&p.d,t={};if(d){if(d.mode==='light'||d.mode==='dark')t.mode=d.mode;if(typeof d.surface==='string'&&d.surface!=='flat')t.surface=d.surface;if(t.mode||t.surface)localStorage.setItem('pm-theme',JSON.stringify(t))}}}catch(e){}</script>`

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
      // Colour mode and surface are Prismora's: its script applies the saved ones (ThemeController) before first paint.
      CARRY_THEME,
      `<script>${noFlashScript}</script>`,
      CODE_LANG,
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
  // 22 → 51 (2026-12-13): the site is built from Prismora's elements (docs/prismora-usage.md), 50.71 KB measured.
  // Every element is its own chunk, loaded only on a page that has its tag (the Elements island): Lit with
  // Prismora's base and foundation sheet, shared by all of them, 7.43 KB; pm-command 5.60 (on first search);
  // pm-tabs 3.89, pm-segmented 2.87, pm-theme-switch 1.47 and pm-copy-button 0.85, with their shared stylesheets
  // 2.9; the theme controller 3.51 (with the first switch). The heavy part is Prismora's floor of 7.43 KB for one
  // element on a page, reported to Prismora; per page it is +10.4 KB on a docs page (+14 with the controller).
  budgets: { clientJs: 51, css: 40 },
})
