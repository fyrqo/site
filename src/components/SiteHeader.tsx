import { menu, x } from '@prismora/icons'
import { github } from '@prismora/icons/brands'
import { For } from 'fyrqo'
import { FYRQO_VERSION } from '../generated/version.ts'
import { GITHUB, isCurrent, NAV } from '../lib/site.ts'
import { Icon } from './Icon.tsx'
import { Search } from './islands/Search.tsx'
import { ThemeControls } from './islands/ThemeControls.tsx'
import { Logo } from './Logo.tsx'

export function SiteHeader(props: { url: URL }) {
  return (
    <>
      <header class="pm-site-header site-header">
        <a class="brand" href="/">
          <Logo />
          <span class="brand-name">Fyrqo</span>
          <span class="pm-badge brand-version">v{FYRQO_VERSION}</span>
        </a>
        <nav class="pm-site-nav" aria-label="Main">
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
          <span class="pm-site-wide">
            <ThemeControls client:idle />
          </span>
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
      <nav id="site-menu" class="mobile-menu sheet" popover="auto" aria-label="Menu">
        <div class="sheet-head">
          <p class="sheet-title">Menu</p>
          <button
            type="button"
            class="pm-button"
            data-variant="ghost"
            data-icon
            popovertarget="site-menu"
            popovertargetaction="hide"
            aria-label="Close menu"
          >
            <Icon data={x} />
          </button>
        </div>
        <a href="/">Home</a>
        <For each={NAV}>{(item) => <a href={item.href}>{item.label}</a>}</For>
        <a href={GITHUB}>GitHub</a>
        <div class="mobile-menu-theme">
          <ThemeControls client:visible labels />
        </div>
      </nav>
    </>
  )
}
