import { For } from 'fyrqo'
import { docs } from '../generated/docs.ts'
import { NAV } from '../lib/site.ts'

/** The site's pages: home and the main navigation, then every docs page under its section, in the docs' order. */
const SITE = [{ href: '/', label: 'Home' }, ...NAV]

/**
 * "Go to" for a page with no site header (the playground): Prismora's combobox over a link per page, so typing
 * narrows the list and choosing one opens it through the client router. The pages are the header's (`NAV`) and the
 * docs sidebar's (`docs`, grouped by section), not a list of its own. The site's entries carry their own value, as
 * a docs page can be one of them too.
 */
export function RouteMenu(props: { current: string }) {
  return (
    <pm-combobox
      label="Go to a page"
      hide-label
      placeholder="Go to a page…"
      size="sm"
      data-test="route-menu"
    >
      <For each={SITE}>
        {(p) => (
          <a
            href={p.href}
            data-value={`site:${p.href}`}
            data-group="Fyrqo"
            aria-current={p.href === props.current ? 'page' : undefined}
          >
            {p.label}
          </a>
        )}
      </For>
      <For each={docs}>
        {(d) => (
          <a href={d.url} data-group={`Docs · ${d.section}`}>
            {d.title}
          </a>
        )}
      </For>
    </pm-combobox>
  )
}
