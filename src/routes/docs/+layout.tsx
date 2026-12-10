import { bookOpen, x } from '@prismora/icons'
import { For, type LayoutProps } from 'fyrqo'
import { Icon } from '../../components/Icon.tsx'
import { type DocPage, docs, sections } from '../../generated/docs.ts'

const href = (d: DocPage): string => (d.slug ? `/docs/${d.slug}` : '/docs')

/**
 * The docs shell: sidebar and mobile menu. As a layout it stays on screen during client
 * navigation (only the article changes), keeping its scroll position.
 */
export default function DocsLayout(props: LayoutProps) {
  const slug = props.url.pathname.replace(/^\/docs\/?/, '')
  const current = docs.find((d) => d.slug === slug)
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
        <DocsNav current={current} />
      </div>
      <aside class="docs-sidebar" aria-label="Documentation">
        <DocsNav current={current} />
      </aside>
      {props.children}
    </div>
  )
}

function DocsNav(props: { current: DocPage | undefined }) {
  return (
    <nav class="docs-nav">
      <For each={sections}>
        {(section) => (
          <div class="docs-nav-group">
            <p>{section}</p>
            <For each={docs.filter((d) => d.section === section)}>
              {(d) => (
                <a href={href(d)} aria-current={d === props.current ? 'page' : undefined}>
                  {d.title}
                </a>
              )}
            </For>
          </div>
        )}
      </For>
    </nav>
  )
}
