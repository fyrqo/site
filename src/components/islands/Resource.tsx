import { rotateCw } from '@prismora/icons'
import { For, Show, signal } from 'fyrqo'
import { resource } from 'fyrqo/store'
import { Icon } from '../Icon.tsx'

interface Summary {
  pages: number
  sections: { name: string; count: number }[]
  fetchedAt: string
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Async data with loading and error states, cached in sessionStorage (stale-while-revalidate). */
export function ResourceDemo() {
  const fetches = signal(0)
  const docs = resource<Summary>(
    async () => {
      fetches.value++
      await wait(700) // so the loading state is visible
      const list = (await fetch('/search.json').then((r) => r.json())) as { section: string }[]
      const counts = new Map<string, number>()
      for (const e of list) counts.set(e.section, (counts.get(e.section) ?? 0) + 1)
      return {
        pages: list.length,
        sections: [...counts].map(([name, count]) => ({ name, count })),
        fetchedAt: new Date().toLocaleTimeString(),
      }
    },
    { cacheKey: 'showcase:docs-summary' },
  )
  return (
    <div class="pm-stack pm-gap-4 resource-demo" aria-busy={docs.loading.value ? 'true' : 'false'}>
      <div class="pm-cluster pm-justify-between">
        <span
          class="pm-status"
          data-tone={docs.loading.value ? 'warning' : 'success'}
          data-pulse={docs.loading.value ? '' : undefined}
        >
          <span class="pm-status-dot" aria-hidden="true" />
          {docs.loading.value
            ? docs.data.value
              ? 'Showing cache, revalidating…'
              : 'Loading…'
            : 'Fresh'}
        </span>
        <button
          type="button"
          class="pm-button"
          data-variant="soft"
          data-size="sm"
          onClick={() => void docs.refetch()}
        >
          <Icon data={rotateCw} /> Refetch
        </button>
      </div>
      <Show
        when={docs.data.value}
        fallback={
          <div class="pm-stack pm-gap-3" aria-hidden="true">
            <span class="pm-skeleton" data-shape="text" />
            <span class="pm-skeleton" data-shape="text" />
            <span class="pm-skeleton" data-shape="text" style="inline-size: 60%" />
          </div>
        }
      >
        <div class="pm-stack pm-gap-3">
          <p class="pm-text-sm">
            <strong>{docs.data.value?.pages}</strong> docs pages, fetched at{' '}
            {docs.data.value?.fetchedAt} · {fetches.value} request(s) this visit
          </p>
          <ul
            class="pm-list"
            data-bordered /* biome-ignore lint/a11y/noRedundantRoles: Safari drops list semantics under list-style: none, and Prismora resets only role="list" lists */
            role="list"
            aria-label="Sections"
          >
            <For each={docs.data.value?.sections ?? []}>
              {(s) => (
                <li class="pm-list-item">
                  <span class="pm-list-main">{s.name}</span>
                  <span class="pm-list-end">
                    <span class="pm-badge">{s.count}</span>
                  </span>
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
      <Show when={docs.error.value}>
        <div class="pm-alert" data-tone="danger" role="alert">
          <p class="pm-alert-title">Couldn't load: {String(docs.error.value)}</p>
        </div>
      </Show>
    </div>
  )
}
