/** The site's origin, for absolute links (llms.txt, Markdown pages). */
export const SITE = 'https://www.fyrqo.com'
/**
 * Where the playground's preview runs: an origin of its own that serves this same build (here the address Cloudflare
 * Pages gives the project), or empty for the site's own. There the preview's code, the reader's or a shared link's,
 * can't reach the site's cookies, storage or pages, and its frame is sandboxed. fyrqo.config.ts lets the site frame
 * it, and `previewOrigin` (src/playground/protocol.ts) says which pages use it.
 */
export const PLAYGROUND_PREVIEW_ORIGIN: string = 'https://fyrqo.pages.dev'
export const GITHUB = 'https://github.com/fyrqo/fyrqo'
export const NPM = 'https://www.npmjs.com/org/fyrqo'
export const PRISMORA = 'https://www.prismora.design'

/** The canonical link of a page, for its head: one address in search results, wherever a copy of the build is served. */
export const canonical = (path: string): { rel: string; href: string }[] => [
  { rel: 'canonical', href: `${SITE}${path}` },
]

export const NAV = [
  { href: '/docs', label: 'Docs' },
  { href: '/docs/state-management', label: 'State' },
  { href: '/playground', label: 'Playground' },
  { href: '/brand', label: 'Brand' },
]

/**
 * Pages that are an app filling the window (the playground): the layout leaves out the site's header and footer, and
 * the page brings its own way back and its own route menu.
 */
export const APP_ROUTES = ['/playground']
export const isApp = (url: URL): boolean =>
  APP_ROUTES.some((r) => url.pathname === r || url.pathname.startsWith(`${r}/`))

/** The site's pages for a menu: home, then the main navigation. */
export const SITE_PAGES = [{ href: '/', label: 'Home' }, ...NAV]

/** The one-line description of the project, wherever the site gives one (head, footer, app manifest, llms.txt). */
export const TAGLINE =
  'Ship HTML, not JavaScript. A TypeScript framework with compiled signals, inferred islands and an optional native Rust server.'

/** True when `href` is the current page or a parent of it, and no other link of `hrefs` is a closer one. */
export const isCurrent = (
  url: URL,
  href: string,
  hrefs: readonly string[] = NAV.map((n) => n.href),
): boolean => {
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const under = (h: string) => path === h || (h !== '/' && path.startsWith(`${h}/`))
  if (!under(href)) return false
  // The longest link the page is under wins: /docs/state-management marks State, not Docs.
  return !hrefs.some((h) => h.length > href.length && under(h))
}

/** A footer link: a docs page by its id (its title is the docs' own), or any other page with a label. */
export type FooterLink = { doc: string } | { href: string; label: string }

/** The footer's columns: docs pages by id (scripts/site.test.ts checks every one exists), and the project's places. */
export const FOOTER: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Learn',
    links: [
      { doc: 'introduction' },
      { doc: 'quick-start' },
      { doc: 'ai' },
      { doc: 'cli' },
      { doc: 'islands' },
      { doc: 'state-management' },
      { doc: 'navigation' },
      { doc: 'openapi' },
      { doc: 'realtime' },
    ],
  },
  {
    title: 'Ship',
    links: [
      { doc: 'deployment' },
      { doc: 'runtimes' },
      { doc: 'rust-backend' },
      { doc: 'apps' },
      { doc: 'services' },
      { doc: 'caching' },
      { doc: 'budgets' },
    ],
  },
  {
    title: 'Project',
    links: [
      { href: GITHUB, label: 'GitHub' },
      { href: NPM, label: 'npm' },
      { doc: 'roadmap' },
      { href: '/brand', label: 'Brand' },
    ],
  },
]
