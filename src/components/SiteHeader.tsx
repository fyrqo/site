import { themeSwitchFallback } from '@prismora/elements/theme'
import { menu } from '@prismora/icons'
import { github } from '@prismora/icons/brands'
import { For } from 'fyrqo'
import { GITHUB, isCurrent, NAV, SITE_PAGES } from '../lib/site.ts'
import { RELEASE } from '../lib/version.ts'
import { Icon } from './Icon.tsx'
import { Search } from './islands/Search.tsx'
import { Logo } from './Logo.tsx'
import { NavList } from './NavList.tsx'
import { Sheet } from './Sheet.tsx'

const MENU = [...SITE_PAGES, { href: GITHUB, label: 'GitHub' }]

export function SiteHeader(props: { url: URL }) {
  return (
    <>
      <header class="pm-site-header" data-test="site-header">
        <a class="pm-brand" href="/">
          <Logo id="logo-header" />
          <span class="pm-brand-name pm-font-display">Fyrqo</span>
          <span class="pm-badge">{RELEASE}</span>
        </a>
        <nav class="pm-site-nav" data-current="accent" aria-label="Main">
          <For each={NAV}>
            {(item) => (
              <a
                href={item.href}
                aria-current={isCurrent(props.url, item.href) ? 'page' : undefined}
              >
                {item.label}
              </a>
            )}
          </For>
        </nav>
        <div class="pm-site-actions">
          <Search client:idle />
          <pm-theme-switch class="pm-site-wide" innerHTML={themeSwitchFallback()} />
          <a
            class="pm-button pm-site-wide"
            data-variant="ghost"
            data-icon
            href={GITHUB}
            aria-label="Fyrqo on GitHub"
          >
            <Icon data={github} />
          </a>
          <button
            type="button"
            class="pm-button pm-site-menu"
            data-variant="ghost"
            data-icon
            popovertarget="site-menu"
            aria-label="Open menu"
          >
            <Icon data={menu} />
          </button>
        </div>
      </header>
      <Sheet id="site-menu" title="Menu">
        <nav aria-label="Site">
          <NavList
            links={MENU}
            current={(href) =>
              isCurrent(
                props.url,
                href,
                MENU.map((m) => m.href),
              )
            }
          />
        </nav>
        {/* biome-ignore lint/a11y/useSemanticElements: Prismora's documented separator markup */}
        <div class="pm-separator" role="separator" />
        <pm-theme-switch show-labels />
      </Sheet>
    </>
  )
}
