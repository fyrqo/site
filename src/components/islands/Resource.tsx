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
    <div class="resource-demo" aria-busy={docs.loading.value ? 'true' : 'false'}>
      <div class="resource-head">
        <span class={{ 'status-dot': true, loading: docs.loading.value }} aria-hidden="true" />
        <span>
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
          <div class="skeleton-rows" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        }
      >
        <div class="resource-body">
          <p>
            <strong>{docs.data.value?.pages}</strong> docs pages, fetched at{' '}
            {docs.data.value?.fetchedAt} · {fetches.value} request(s) this visit
          </p>
          <ul class="resource-list">
            <For each={docs.data.value?.sections ?? []}>
              {(s) => (
                <li>
                  <span>{s.name}</span>
                  <span class="pm-badge">{s.count}</span>
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
      <Show when={docs.error.value}>
        <p role="alert">Couldn't load: {String(docs.error.value)}</p>
      </Show>
    </div>
  )
}
