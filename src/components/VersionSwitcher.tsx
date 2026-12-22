import { For } from 'fyrqo'
import { type DocVersion, latest, versions } from '../generated/docs.ts'
import { docUrl } from '../lib/docs-versions.ts'
import { versionLabel } from '../lib/version.ts'

/** Page `id` in version `v`, else that version's docs home. */
export function urlIn(v: DocVersion, id: string | undefined): string {
  const page = v.docs.find((d) => d.id === id)
  if (page) return page.url
  const anchor = latest.docs.find((d) => d.id === id)?.apiAnchor
  const api = anchor && v.docs.find((d) => d.id === 'api')
  if (api) return api.toc.some((h) => h.id === anchor) ? `${api.url}#${anchor}` : api.url
  return docUrl('introduction', v.latest ? undefined : v.minor)
}

/**
 * The docs version picker: Prismora's combobox over one link per version, so typing narrows the list and choosing one
 * opens it (a click on the link, which the client router takes). Each link is the same page in that version, or its
 * docs home when it has no such page; its hint says whether it is the latest. The current version is the link marked
 * `aria-current`, which the combobox shows as its value. Before the element is defined the current version stands in
 * the field, and with no script every version is a plain link.
 */
export function VersionSwitcher(props: { current: DocVersion; page: string | undefined }) {
  return (
    <pm-combobox label="Docs version" hide-label data-test="docs-version">
      <For each={versions}>
        {(v) => (
          <a
            href={urlIn(v, props.page)}
            data-value={v.minor}
            data-description={v.latest ? 'Latest' : 'Older'}
            aria-current={v.minor === props.current.minor ? 'true' : undefined}
          >
            {versionLabel(v.minor)}
          </a>
        )}
      </For>
    </pm-combobox>
  )
}
