import { check, chevronsUpDown } from '@prismora/icons'
import { For } from 'fyrqo'
import { type DocVersion, versions } from '../generated/docs.ts'
import { docUrl } from '../lib/docs-versions.ts'
import { Icon } from './Icon.tsx'

/** Page `id` in version `v`, else that version's docs home. */
export function urlIn(v: DocVersion, id: string | undefined): string {
  const page = v.docs.find((d) => d.id === id) ?? v.docs.find((d) => d.id === 'introduction')
  return page?.url ?? docUrl('introduction', v.latest ? undefined : v.minor)
}

/** Version label: `0.7 (latest)`, `0.6`. */
export const versionLabel = (v: DocVersion): string => (v.latest ? `${v.minor} (latest)` : v.minor)

/**
 * The docs version menu: a Prismora menu in a popover, so it opens without JavaScript; the router closes it
 * on navigation. Each entry is the same page in that version, or its docs home when it has no such page.
 * `name` keeps the id unique, as the sidebar and the phone's sheet both show one.
 * The current version is `aria-current="true"` (the current one of a set); `page` stays the sidebar's.
 */
export function VersionSwitcher(props: {
  name: string
  current: DocVersion
  page: string | undefined
}) {
  const menu = `docs-versions-${props.name}`
  return (
    <div class="docs-version">
      <button
        type="button"
        class="pm-button"
        data-variant="outline"
        popovertarget={menu}
        aria-label={`Docs version: Fyrqo ${versionLabel(props.current)}`}
      >
        <span>Fyrqo {versionLabel(props.current)}</span>
        <Icon data={chevronsUpDown} />
      </button>
      <nav id={menu} class="pm-menu docs-version-menu" popover="auto" aria-label="Docs versions">
        <For each={versions}>
          {(v) => (
            <a
              class="pm-menu-item"
              href={urlIn(v, props.page)}
              aria-current={v === props.current ? 'true' : undefined}
            >
              <span>Fyrqo {versionLabel(v)}</span>
              {v === props.current ? <Icon data={check} /> : null}
            </a>
          )}
        </For>
      </nav>
    </div>
  )
}
