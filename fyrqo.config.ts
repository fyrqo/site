import { noFlashScript } from '@prismora/elements/theme'
import { CODE_VARIANTS_KEY, codeVariantScript } from '@prismora/elements/utils/code-variants'
import { staticAdapter } from 'fyrqo/adapters/static'
import { defineConfig } from 'fyrqo/config'

/**
 * Carries the language of code examples saved before the site used Prismora's code block (the `prefs` store under
 * `fyrqo:prefs`, `codeLang`) over to the key Prismora's code blocks share (`pm-code-variants`, sync key `code-lang`),
 * once. Runs before Prismora's codeVariantScript, which then shows the saved version before first paint.
 */
const CARRY_CODE_LANG = `<script>try{var k='${CODE_VARIANTS_KEY}',v=JSON.parse(localStorage.getItem(k)||'{}');if(!v['code-lang']){var p=JSON.parse(localStorage.getItem('fyrqo:prefs')||'null');if(p&&p.d&&p.d.codeLang==='js'){v['code-lang']='js';localStorage.setItem(k,JSON.stringify(v))}}}catch(e){}</script>`

/**
 * Carries a colour mode and surface saved before the site used Prismora's theme controller (the `prefs` store under
 * `fyrqo:prefs`) over to the controller's key `pm-theme`, once, so a returning reader keeps them. Runs before
 * Prismora's no-flash script, which then applies them.
 */
const CARRY_THEME = `<script>try{if(!localStorage.getItem('pm-theme')){var p=JSON.parse(localStorage.getItem('fyrqo:prefs')||'null'),d=p&&p.d,t={};if(d){if(d.mode==='light'||d.mode==='dark')t.mode=d.mode;if(typeof d.surface==='string'&&d.surface!=='flat')t.surface=d.surface;if(t.mode||t.surface)localStorage.setItem('pm-theme',JSON.stringify(t))}}}catch(e){}</script>`

/**
 * Connects Fyrqo's navigation to Prismora's page patterns: `data-page-transition` only while a client navigation runs
 * (theme flips keep a plain fade), and `data-busy` whenever the router marks a slow navigation (`data-nav`).
 */
const PAGE_TURN = `<script>(function(r,t){document.addEventListener('fyrqo:navigate-start',function(){r.setAttribute('data-page-transition','');clearTimeout(t);t=setTimeout(function(){r.removeAttribute('data-page-transition')},900)});new MutationObserver(function(){var n=r.getAttribute('data-nav');n?r.setAttribute('data-busy',n==='submitting'?'':'Loading…'):r.removeAttribute('data-busy')}).observe(r,{attributes:true,attributeFilter:['data-nav']})})(document.documentElement)</script>`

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
      // The version of a code example the reader chose (TSX or JSX), on every code block before first paint.
      CARRY_CODE_LANG,
      `<script>${codeVariantScript}</script>`,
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
  // The playground's workers (scripts/build-playground.ts) run an example's compiled modules from blob: URLs and the
  // parser's WebAssembly, which the site's script-src rightly refuses to pages. A worker's policy is its script's
  // response's, and these scripts render no markup, so theirs is lifted; every page keeps the site's.
  headers: { '/playground/rt/*': { 'Content-Security-Policy': null } },
  // clientJs was 20 until Fyrqo 0.9.0 (2026-12-12): its client router grew by about 0.9 KB (form edits, scroll and
  // focus kept across navigations, bounded prefetch), and every script of the site together measures 21.06 KB.
  // 21.5 → 22 (2026-12-12, Fyrqo 0.10.0): the fixes for the GPT audit's findings 57–77 grew the router by 452 B (forms
  // keep each record's values) and the runtime by 150 B (control flow follows its data): 21.84 KB measured.
  // 22 → 51 (2026-12-13): the site is built from Prismora's elements (docs/prismora-usage.md), 50.71 KB measured.
  // 51 → 60 (2026-12-13): 58.76 KB measured (+8.05): pm-code-block for code blocks and their TSX/JSX switch +4.65 KB,
  // pm-icon and the search result icons +1.72, rich pm-command items +1.31, pm-tabs align +0.20, the rest the
  // showcase's islands on Prismora's classes. This budget adds up every script of every page; a reader loads one page's
  // share, as each element is its own chunk loaded only where its tag is (the Elements island): / 43.85 KB, /showcase
  // 39.76, a docs page 34.12, /brand and the 404 28.44 (inline scripts included). Shared by all elements: Lit with
  // Prismora's base and foundation sheet, 7.49 KB. A budget per page would check what a reader pays; that is a Fyrqo
  // option still to propose (an RFC).
  // 60 → 76 (2026-12-14): 74.80 KB measured (+16.04): the docs chrome on Prismora's elements, loaded on docs pages
  // only: pm-combobox for the version picker (6.20 KB, with the listbox and popup chunks it shares with pm-command),
  // pm-nav-filter for the page filter (2.92) and pm-toc for "On this page" (2.46, replacing TocSpy); and the
  // showcase's Signals island (0.56).
  // 76 → 72 (2026-12-14): 70.18 KB measured (-4.66): the showcase became the playground. Its islands went (the cart,
  // todos, resource, navigation lab and signals demos, now example apps); the playground adds its 0.25 KB island and
  // pm-splitter, on /playground only. Its editor, compiler and runtimes are not in the site's bundles: they load on
  // /playground alone, from public/playground, checked by scripts/build-playground.ts against their own budget.
  // 72 → 82 (2026-12-14): 80.94 KB measured (+10.73): the playground's file tree. pm-tree, pm-menu and
  // pm-context-menu (with the bottom sheet a menu becomes on a phone) load on /playground only; no other page has
  // those tags, so no other page loads them.
  budgets: { clientJs: 82, css: 40 },
})
