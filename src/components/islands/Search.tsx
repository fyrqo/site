import { arrowRight, search } from '@prismora/icons'
import { computed, For, onMount, Show, signal } from 'fyrqo'
import { Icon } from '../Icon.tsx'

interface Entry {
  slug: string
  title: string
  section: string
  description: string
  text: string
}

const href = (e: Entry): string => (e.slug ? `/docs/${e.slug}` : '/docs')

function score(e: Entry, q: string): number {
  const t = e.title.toLowerCase()
  if (t === q) return 100
  if (t.startsWith(q)) return 60
  if (t.includes(q)) return 40
  if (e.description.toLowerCase().includes(q)) return 20
  return e.text.toLowerCase().includes(q) ? 10 : 0
}

/** ⌘K docs search. The index is fetched on first open, then searched in memory. */
export function Search() {
  const query = signal('')
  const entries = signal<Entry[] | null>(null)
  const active = signal(0)
  let dialog: HTMLDialogElement | undefined
  let input: HTMLInputElement | undefined

  const results = computed(() => {
    const list = entries.value ?? []
    const q = query.value.trim().toLowerCase()
    if (!q) return list.slice(0, 7)
    return list
      .map((e) => ({ e, s: score(e, q) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8)
      .map((r) => r.e)
  })

  const open = async () => {
    if (!dialog || dialog.open) return
    dialog.showModal()
    input?.select()
    if (!entries.value)
      entries.value = (await fetch('/search.json').then((r) => r.json())) as Entry[]
  }

  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest?.(
        'input, textarea, [contenteditable]',
      )
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (dialog?.open) dialog.close()
        else void open()
      } else if (e.key === '/' && !typing) {
        e.preventDefault()
        void open()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const onInputKey = (e: KeyboardEvent) => {
    const n = results.value.length
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (n) active.value = (active.value + (e.key === 'ArrowDown' ? 1 : n - 1)) % n
    } else if (e.key === 'Enter') {
      const hit = results.value[active.value]
      if (hit) location.href = href(hit)
    }
  }

  return (
    <>
      <button
        type="button"
        class="search-trigger"
        aria-label="Search docs"
        onClick={() => void open()}
      >
        <Icon data={search} />
        <span class="search-label">Search docs</span>
        <kbd class="pm-kbd">⌘K</kbd>
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: closes on a backdrop click; <dialog> handles Esc itself */}
      <dialog
        class="search-dialog"
        aria-label="Search the docs"
        ref={(el) => (dialog = el as HTMLDialogElement)}
        onClick={(e) => {
          if (e.target === dialog) dialog?.close()
        }}
      >
        <div class="search-box">
          <Icon data={search} />
          <input
            ref={(el) => (input = el as HTMLInputElement)}
            type="search"
            placeholder="Search the docs…"
            aria-label="Search the docs"
            autocomplete="off"
            onInput={(e) => {
              query.value = (e.target as HTMLInputElement).value
              active.value = 0
            }}
            onKeyDown={onInputKey}
          />
          <kbd class="pm-kbd">Esc</kbd>
        </div>
        <Show when={entries.value} fallback={<p class="search-empty">Loading the index…</p>}>
          <Show
            when={results.value.length > 0}
            fallback={<p class="search-empty">No results for “{query.value}”.</p>}
          >
            <ul class="search-results">
              <For each={results.value}>
                {(r) => (
                  <li>
                    <a
                      href={href(r)}
                      data-active={results.value[active.value] === r ? '' : undefined}
                    >
                      <span class="search-section">{r.section}</span>
                      <strong>{r.title}</strong>
                      <span class="search-desc">{r.description}</span>
                      <Icon data={arrowRight} />
                    </a>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </Show>
      </dialog>
    </>
  )
}
