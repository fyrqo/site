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
    <div class="docs">
      {/* On a phone the docs menu is a bottom sheet opened from a floating button, as an app's would be; the
          browser's popover gives it a backdrop, light dismiss and Escape, and the router closes it on navigation. */}
      <button type="button" class="docs-fab" popovertarget="docs-menu">
        <Icon data={bookOpen} />
        <span>{current ? current.title : 'Docs'}</span>
      </button>
      <div id="docs-menu" class="sheet" popover="auto" role="dialog" aria-label="Documentation">
        <div class="sheet-head">
          <p class="sheet-title">Documentation</p>
          <button
            type="button"
            class="pm-button"
            data-variant="ghost"
            data-icon
            popovertarget="docs-menu"
            popovertargetaction="hide"
            aria-label="Close"
          >
            <Icon data={x} />
          </button>
        </div>
        <DocsNav name="sheet" version={version} current={current} />
      </div>
      <aside class="docs-sidebar" aria-label="Documentation">
        <DocsNav name="sidebar" version={version} current={current} />
      </aside>
      {props.children}
    </div>
  )
}

function DocsNav(props: { name: string; version: DocVersion; current: DocPage | undefined }) {
  return (
    <>
      {older.length ? (
        <VersionSwitcher name={props.name} current={props.version} page={props.current?.id} />
      ) : null}
      <nav class="docs-nav">
        <For each={props.version.sections}>
          {(section) => (
            <div class="docs-nav-group">
              <p>{section}</p>
              <For each={props.version.docs.filter((d) => d.section === section)}>
                {(d) => (
                  <a href={d.url} aria-current={d === props.current ? 'page' : undefined}>
                    {d.title}
                  </a>
                )}
              </For>
            </div>
          )}
        </For>
      </nav>
    </>
  )
}
