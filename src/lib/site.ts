/** The site's origin, for absolute links (llms.txt, Markdown pages). */
export const SITE = 'https://www.fyrqo.com'
export const GITHUB = 'https://github.com/fyrqo/fyrqo'
export const NPM = 'https://www.npmjs.com/org/fyrqo'
export const PRISMORA = 'https://www.prismora.design'

export const NAV = [
  { href: '/docs', label: 'Docs' },
  { href: '/docs/state-management', label: 'State' },
  { href: '/showcase', label: 'Showcase' },
  { href: '/brand', label: 'Brand' },
]

/** True when `href` is the current page or a parent section of it. */
export const isCurrent = (url: URL, href: string): boolean =>
  href === '/docs'
    ? url.pathname === '/docs' ||
      (url.pathname.startsWith('/docs/') && !url.pathname.startsWith('/docs/state'))
    : url.pathname === href || url.pathname.startsWith(`${href}/`)
