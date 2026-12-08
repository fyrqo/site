import { For, type LayoutProps } from 'fyrqo'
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
      <details class="docs-nav-toggle">
        <summary>{current ? `${current.section} · ${current.title}` : 'Documentation'}</summary>
        <DocsNav current={current} />
      </details>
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
