import { menu, x } from '@prismora/icons'
import { github } from '@prismora/icons/brands'
import { For } from 'fyrqo'
import { FYRQO_VERSION } from '../generated/version.ts'
import { GITHUB, isCurrent, NAV } from '../lib/site.ts'
import { Icon } from './Icon.tsx'
import { Search } from './islands/Search.tsx'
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
            <pm-theme-switch />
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
      {/* A Prismora drawer as a native popover: it opens without JavaScript; light dismiss, Escape and the back
          button close it, and the router closes it on navigation. */}
      <nav
        id="site-menu"
        class="pm-drawer mobile-menu"
        data-side="bottom"
        data-sheet
        popover="auto"
        aria-labelledby="site-menu-title"
      >
        <header>
          <h2 id="site-menu-title" class="pm-dialog-title">
            Menu
          </h2>
        </header>
        <button
          type="button"
          class="pm-button pm-dialog-close"
          data-variant="ghost"
          data-icon
          popovertarget="site-menu"
          popovertargetaction="hide"
          aria-label="Close menu"
        >
          <Icon data={x} />
        </button>
        <div class="pm-dialog-body">
          <a href="/">Home</a>
          <For each={NAV}>{(item) => <a href={item.href}>{item.label}</a>}</For>
          <a href={GITHUB}>GitHub</a>
          <div class="mobile-menu-theme">
            <pm-theme-switch show-labels />
          </div>
        </div>
      </nav>
    </>
  )
}
