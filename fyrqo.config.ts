import { noFlashScript } from '@prismora/elements/theme'
import { APPLE_KEYS_SCRIPT } from '@prismora/elements/utils'
import { CODE_VARIANTS_KEY, codeVariantScript } from '@prismora/elements/utils/code-variants'
import { staticAdapter } from 'fyrqo/adapters/static'
import { defineConfig } from 'fyrqo/config'
import { securityHeaders } from 'fyrqo/plugins'
import { BRAND } from './src/lib/brand.ts'
import { DEFINITIONS } from './src/lib/elements.ts'
import { PLAYGROUND_PREVIEW_ORIGIN, SITE } from './src/lib/site.ts'
import { TAGLINE } from './src/lib/tagline.ts'
import { HOST, RUNTIME } from './src/playground/protocol.ts'

/**
 * The playground's preview on an origin of its own (src/lib/site.ts), serving this same build: the site's pages may
 * frame that origin, and the preview's host page may be framed by the site (every other page keeps `frame-ancestors
 * 'self'`). With the preview on the site's origin, nothing changes.
 */
const PREVIEW_APART = PLAYGROUND_PREVIEW_ORIGIN !== ''
const HOST_HEADERS = {
  'X-Frame-Options': null,
  'Content-Security-Policy': `default-src 'self'; style-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self' ${SITE}`,
}
const PREVIEW_HEADERS = PREVIEW_APART
  ? {
      // Its address (Cloudflare Pages redirects the file's name there), and its file's name for other hosts.
      [HOST]: HOST_HEADERS,
      [`${HOST}.html`]: HOST_HEADERS,
    }
  : {}

/**
 * Carries the language of code examples saved before the site used Prismora's code block (the `prefs` store under
 * `fyrqo:prefs`, `codeLang`) over to the key Prismora's code blocks share (`pm-code-variants`, sync key `code-lang`),
 * once. Runs before Prismora's codeVariantScript, which then shows the saved version before first paint. It runs after
 * CARRY_THEME and removes the old key, so both are done with it: once no reader has `fyrqo:prefs` (a release or two
 * after 2026-12-14), delete both scripts.
 */
const CARRY_CODE_LANG = `<script>try{var k='${CODE_VARIANTS_KEY}',v=JSON.parse(localStorage.getItem(k)||'{}');if(!v['code-lang']){var p=JSON.parse(localStorage.getItem('fyrqo:prefs')||'null');if(p&&p.d&&p.d.codeLang==='js'){v['code-lang']='js';localStorage.setItem(k,JSON.stringify(v))}}localStorage.removeItem('fyrqo:prefs')}catch(e){}</script>`

/**
 * Carries a colour mode and surface saved before the site used Prismora's theme controller (the `prefs` store under
 * `fyrqo:prefs`) over to the controller's key `pm-theme`, once, so a returning reader keeps them. Runs before
 * Prismora's no-flash script, which then applies them.
 */
const CARRY_THEME = `<script>try{if(!localStorage.getItem('pm-theme')){var p=JSON.parse(localStorage.getItem('fyrqo:prefs')||'null'),d=p&&p.d,t={};if(d){if(d.mode==='light'||d.mode==='dark')t.mode=d.mode;if(typeof d.surface==='string'&&d.surface!=='flat')t.surface=d.surface;if(t.mode||t.surface)localStorage.setItem('pm-theme',JSON.stringify(t))}}}catch(e){}</script>`

/**
 * Connects Fyrqo's navigation to Prismora's page patterns: `data-page-transition` only while a client navigation runs
 * (theme flips keep a plain fade), and `data-busy` whenever the router marks a slow navigation (`data-nav`). The
 * transition attribute goes when the navigation has ended and Prismora's page-change animation (its fast and moderate
 * durations, which carry the motion setting) has played. The browser resolves those durations (they are calc()s): read
 * as plain numbers they were 0, the attribute went before the animation began, and both pages showed at once. That is
 * asked before the page changes: asked after it, the browser had to work out the style of the whole new page at once.
 */
const PAGE_TURN = `<script>(function(r,t,w){var d=document,wait=function(){var p=d.createElement('i');p.style.transitionDuration='calc(var(--pm-duration-fast) + var(--pm-duration-moderate))';d.body.append(p);var s=parseFloat(getComputedStyle(p).transitionDuration)||0;p.remove();return s*1000+50};d.addEventListener('fyrqo:navigate-start',function(){clearTimeout(t);w=wait();r.setAttribute('data-page-transition','')});d.addEventListener('fyrqo:navigate-end',function(){clearTimeout(t);t=setTimeout(function(){r.removeAttribute('data-page-transition')},w)});new MutationObserver(function(){var n=r.getAttribute('data-nav');n?r.setAttribute('data-busy',n==='submitting'?'':'Loading…'):r.removeAttribute('data-busy')}).observe(r,{attributes:true,attributeFilter:['data-nav']})})(document.documentElement)</script>`

// HTTP redirects cannot see fragments. Keep old signature links working on initial loads,
// same-page hash changes and client navigations. Each target is also a real link without JS.
const API_LINKS = `<script>(function(d){function go(){if(!location.hash)return;var a=d.getElementById(location.hash.slice(1));if(a&&a.closest('[data-api-index]')&&a.origin===location.origin)location.replace(a.href)}d.addEventListener('DOMContentLoaded',go);d.addEventListener('fyrqo:navigate-end',go);addEventListener('hashchange',go)})(document)</script>`

export default defineConfig({
  elements: DEFINITIONS,
  // No noTransform: Cloudflare would stop compressing every response. The analytics beacon is off in the dashboard.
  adapter: staticAdapter(),
  // TS runtime only: pages read icon data from npm packages on the server.
  portable: false,
  // Links and forms update the page in place; see the navigation overlay and page transition in
  // src/styles/nav.css. The bar and the docs skeleton (+loading) wait the router's default before they show: a
  // prefetched page arrives first, and goes straight from the old page to the new one with no skeleton in between.
  navigation: { mode: 'client', prefetch: 'hover' },
  // Link preview images for every page, drawn at build time from src/og.tsx (www.fyrqo.com/docs/head-seo).
  og: {
    site: SITE,
    name: 'Fyrqo',
    fonts: [
      { path: '@fontsource/inter/files/inter-latin-400-normal.woff2', name: 'Inter', weight: 400 },
      {
        path: '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2',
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
      `<script>${noFlashScript};${APPLE_KEYS_SCRIPT}</script>`,
      // The version of a code example the reader chose (TSX or JSX), on every code block before first paint.
      CARRY_CODE_LANG,
      `<script>${codeVariantScript}</script>`,
      PAGE_TURN,
      API_LINKS,
      '<meta property="og:site_name" content="Fyrqo">',
    ].join(''),
  },
  // Favicon, Apple touch, manifest and maskable icons, all from the brand mark.
  icon: { src: 'public/favicon.svg', background: BRAND.flame },
  // Installable; pages come from the network, the last copy offline.
  pwa: {
    name: 'Fyrqo',
    description: TAGLINE,
    themeColor: BRAND.flame,
  },
  // The inline scripts above are allowed by their hashes, which the build adds to script-src.
  plugins: [
    securityHeaders({
      permissionsPolicy: true,
      csp: {
        // Highlighted tokens and Prismora's per-instance custom properties need style
        // attributes. Stylesheets remain same-origin, plus Fyrqo's hashed build-time CSS.
        'style-src': ["'self'"],
        'style-src-attr': ["'unsafe-inline'"],
        ...(PREVIEW_APART ? { 'frame-src': ["'self'", PLAYGROUND_PREVIEW_ORIGIN] } : {}),
      },
      hsts: true,
      frameOptions: true,
      crossOriginOpenerPolicy: true,
    }),
  ],
  // The playground's workers (scripts/build-playground.ts) run an example's compiled modules from blob: URLs and the
  // parser's WebAssembly, which the site's script-src rightly refuses to pages. A worker's policy is its script's
  // response's, and these scripts render no markup, so theirs is lifted; every page keeps the site's.
  // Runtime paths change with the inputs. A proxy can cache them without mixing builds.
  headers: {
    [`${RUNTIME}/*`]: {
      'Content-Security-Policy': null,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
    ...PREVIEW_HEADERS,
  },
  // clientJs counts all pages and lazy chunks once. Playground-only controls share an import.
  // The editor and preview runtimes have their own budget in scripts/build-playground.ts.
  // 82 KB until Fyrqo 0.11: its store gained RFC 0016's lifecycle, history, scopes and route rules, all carried by
  // every defineStore (fyrqo's own store budget went 1.76 → 5.33 KB). Measured on this site: 82.05 KB on 0.10.0,
  // 86.08 KB on 0.11, the growth all in the home demo's store island (Spark, 2.38 → 5.90 KB) and the router (+0.37).
  // 87 until Prismora's conformance pass: its elements' own styles read the theme's corner, border, focus and motion
  // roles instead of fixed values. Measured: 86.23 → 87.61 KB, spread over the element chunks (0.1–0.35 KB each) and the router (+0.1 KB).
  // 88 until Fyrqo 0.23 and Prismora 0.17: both keep what a visitor did (typed text, focus, open layers) through every
  // change of the page. Measured: 89.82 KB for all pages with Fyrqo 0.23 alone, 99.55 KB with both; one page loads 2.5 to
  // 7.6 KB more.
  // 101 until Fyrqo 0.24: the runtime, the island loader and the router keep more of the page through a change (scroll
  // place, frames, layers and the history). Measured: 99.55 → 101.30 KB for all pages.
  // 103 until Prismora 0.18: menus, search, dialogs and code blocks have more for the keyboard and for screen readers, and
  // the stylesheet holds the exact room of each element before its script. Measured: 101.30 → 105.98 KB for all pages, and
  // CSS 35.37 → 39.94 KB.
  // CSS: 35.99 KB brotli on fyrqo 0.11.2, 33.70 KB on 0.11.3 (the stylesheet is no longer rewritten for Chrome 80).
  // 41 until Prismora 0.21: every element has the same states (hover, pressed, focus, chosen) in the shape of the theme.
  // Measured: 40.86 → 41.50 KB.
  budgets: { clientJs: 109, css: 42 },
})
