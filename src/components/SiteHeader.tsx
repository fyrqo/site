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
      <header class="pm-site-header" data-test="site-header">
        <a class="pm-brand" href="/">
          <Logo />
          <span class="pm-brand-name pm-font-display">Fyrqo</span>
          <span class="pm-badge">v{FYRQO_VERSION}</span>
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
          <pm-theme-switch class="pm-site-wide" size="md" />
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
        class="pm-drawer"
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
        <div class="pm-dialog-body pm-stack">
          <div class="pm-nav">
            {/* biome-ignore lint/a11y/useSemanticElements: Prismora's documented nav markup */}
            <div class="pm-nav-group" role="list">
              <For each={[{ href: '/', label: 'Home' }, ...NAV, { href: GITHUB, label: 'GitHub' }]}>
                {(item) => (
                  // biome-ignore lint/a11y/useSemanticElements: Prismora's documented nav markup
                  <div class="pm-nav-item" role="listitem">
                    <a
                      class="pm-nav-link"
                      href={item.href}
                      aria-current={isCurrent(props.url, item.href) ? 'page' : undefined}
                    >
                      <span class="pm-nav-label">{item.label}</span>
                    </a>
                  </div>
                )}
              </For>
            </div>
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: Prismora's documented separator markup */}
          <div class="pm-separator" role="separator" />
          <pm-theme-switch show-labels size="md" />
        </div>
      </nav>
    </>
  )
}
