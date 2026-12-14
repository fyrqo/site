import { bookOpen, x } from '@prismora/icons'
import { For, type LayoutProps } from 'fyrqo'
import { Icon } from '../../components/Icon.tsx'
import { VersionSwitcher } from '../../components/VersionSwitcher.tsx'
import { type DocPage, type DocVersion, latest, older } from '../../generated/docs.ts'
import { minorOf } from '../../lib/docs-versions.ts'

/**
 * The docs shell: version menu, sidebar and mobile menu, all of the version the URL is in
 * (`/docs/v0.6/…` is 0.6, the rest the latest). As a layout it stays on screen during client
 * navigation (only the article changes), keeping its scroll position.
 */
export default function DocsLayout(props: LayoutProps) {
  const minor = minorOf(props.url.pathname)
  const version = older.find((v) => v.minor === minor) ?? latest
  const path = props.url.pathname.replace(/\/+$/, '')
  const current = version.docs.find((d) => d.url === path)
  return (
    <div class="pm-docs">
      {/* On a phone the docs menu is a bottom sheet opened from a floating button, as an app's would be; the
          browser's popover (a Prismora drawer) gives it a backdrop, light dismiss and Escape, and the router closes it on navigation. */}
      <button
        type="button"
        class="pm-button pm-fab pm-docs-open"
        data-variant="outline"
        data-position="center"
        popovertarget="docs-menu"
      >
        <Icon data={bookOpen} />
        <span class="pm-truncate">{current ? current.title : 'Docs'}</span>
      </button>
      <div
        id="docs-menu"
        class="pm-drawer"
        data-side="bottom"
        data-sheet
        popover="auto"
        role="dialog"
        aria-labelledby="docs-menu-title"
      >
        <header>
          <h2 id="docs-menu-title" class="pm-dialog-title">
            Documentation
          </h2>
        </header>
        <button
          type="button"
          class="pm-button pm-dialog-close"
          data-variant="ghost"
          data-icon
          popovertarget="docs-menu"
          popovertargetaction="hide"
          aria-label="Close"
        >
          <Icon data={x} />
        </button>
        <div class="pm-dialog-body">
          <DocsNav name="sheet" version={version} current={current} />
        </div>
      </div>
      <aside class="pm-docs-nav" aria-label="Documentation">
        <DocsNav name="sidebar" version={version} current={current} />
      </aside>
      {props.children}
    </div>
  )
}

function DocsNav(props: { name: string; version: DocVersion; current: DocPage | undefined }) {
  return (
    <>
      {older.length ? <VersionSwitcher current={props.version} page={props.current?.id} /> : null}
      {/* Prismora's sidebar navigation in its plain-HTML form (links that work without JavaScript), in a filter that
          narrows it as you type; "/" focuses the filter that is on screen. */}
      <pm-nav-filter
        label="Filter pages"
        shortcut="/"
        count-label="{count} of {total} pages"
        empty-label="No pages match"
      >
        <nav class="pm-nav" aria-label={`Documentation pages (${props.name})`}>
          <For each={props.version.sections}>
            {(section, i) => (
              <div class="pm-nav-group" data-labelled>
                <p class="pm-nav-heading" id={`docs-${props.name}-${i}`}>
                  {section}
                </p>
                {/* biome-ignore lint/a11y/noRedundantRoles: Prismora's plain-HTML nav draws a labelled group's guide line on
                  [role="list"]; the role also keeps the list a list where list-style is none (Safari). */}
                <ul role="list" class="pm-nav-list" aria-labelledby={`docs-${props.name}-${i}`}>
                  <For each={props.version.docs.filter((d) => d.section === section)}>
                    {(d) => (
                      <li class="pm-nav-item">
                        <a
                          class="pm-nav-link"
                          href={d.url}
                          aria-current={d === props.current ? 'page' : undefined}
                        >
                          <span class="pm-nav-label">{d.title}</span>
                        </a>
                      </li>
                    )}
                  </For>
                </ul>
              </div>
            )}
          </For>
        </nav>
      </pm-nav-filter>
    </>
  )
}
