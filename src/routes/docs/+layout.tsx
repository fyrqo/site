import { bookOpen } from '@prismora/icons'
import { For, type LayoutProps } from 'fyrqo'
import { Icon } from '../../components/Icon.tsx'
import { NavList } from '../../components/NavList.tsx'
import { Sheet } from '../../components/Sheet.tsx'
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
        data-position="center"
        popovertarget="docs-menu"
        aria-label={`Documentation menu: ${current ? current.title : 'Docs'}`}
      >
        <Icon data={bookOpen} />
        <span class="pm-truncate">{current ? current.title : 'Docs'}</span>
      </button>
      {/* The same navigation as the sidebar, in a sheet: only one of the two is ever shown (the sidebar is hidden on
          a phone, the closed sheet everywhere else), so a reader and a screen reader meet it once. */}
      <Sheet id="docs-menu" title="Documentation">
        <DocsNav name="sheet" version={version} current={current} />
      </Sheet>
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
          narrows it as you type. "/" is the site's search everywhere, so the filter has no shortcut of its own. */}
      <pm-nav-filter
        label="Filter pages"
        count-label="{count} of {total} pages"
        empty-label="No pages match"
      >
        <nav class="pm-nav" aria-label="Documentation pages">
          <For each={props.version.sections}>
            {(section, i) => (
              <div class="pm-nav-group" data-labelled>
                <p class="pm-nav-heading" id={`docs-${props.name}-${i}`}>
                  {section}
                </p>
                <NavList
                  labelledby={`docs-${props.name}-${i}`}
                  links={props.version.docs
                    .filter((d) => d.section === section)
                    .map((d) => ({ href: d.url, label: d.title }))}
                  current={(href) => href === props.current?.url}
                />
              </div>
            )}
          </For>
        </nav>
      </pm-nav-filter>
    </>
  )
}
