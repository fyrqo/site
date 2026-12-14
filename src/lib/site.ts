/** The site's origin, for absolute links (llms.txt, Markdown pages). */
export const SITE = 'https://www.fyrqo.com'
export const GITHUB = 'https://github.com/fyrqo/fyrqo'
export const NPM = 'https://www.npmjs.com/org/fyrqo'
export const PRISMORA = 'https://www.prismora.design'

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

/** True when `href` is the current page or a parent section of it. */
export const isCurrent = (url: URL, href: string): boolean =>
  href === '/docs'
    ? url.pathname === '/docs' ||
      (url.pathname.startsWith('/docs/') && !url.pathname.startsWith('/docs/state'))
    : url.pathname === href || url.pathname.startsWith(`${href}/`)

/** The footer's columns of links: docs pages by their address, and the project's places. */
export const FOOTER: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: 'Learn',
    links: [
      { href: '/docs', label: 'Introduction' },
      { href: '/docs/quick-start', label: 'Quick start' },
      { href: '/docs/islands', label: 'Islands' },
      { href: '/docs/state-management', label: 'State management' },
      { href: '/docs/openapi', label: 'APIs & OpenAPI' },
      { href: '/docs/realtime', label: 'Realtime' },
    ],
  },
  {
    title: 'Deploy',
    links: [
      { href: '/docs/deployment', label: 'Adapters' },
      { href: '/docs/budgets', label: 'Size budgets' },
      { href: '/docs/navigation', label: 'Navigation' },
      { href: '/docs/caching', label: 'Caching' },
      { href: '/docs/runtimes', label: 'Runtimes' },
      { href: '/docs/rust-backend', label: 'Rust backend' },
      { href: '/docs/apps', label: 'Desktop & mobile' },
    ],
  },
  {
    title: 'Project',
    links: [
      { href: GITHUB, label: 'GitHub' },
      { href: NPM, label: 'npm' },
      { href: '/docs/roadmap', label: 'Roadmap' },
      { href: '/brand', label: 'Brand' },
    ],
  },
]
