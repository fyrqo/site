import type { CommandItem, PmCommand } from '@prismora/elements/command'
import { search } from '@prismora/icons'
import { onMount } from 'fyrqo'
import { navigate } from 'fyrqo/navigation'
import type { Entry } from '../../lib/search-items.ts'
import { Icon } from '../Icon.tsx'

// The custom element upgrades in place when search first opens.
const isCommand = (el: unknown): el is PmCommand =>
  el instanceof HTMLElement && el.localName === 'pm-command'

/**
 * Docs search: Prismora's command palette (`<pm-command>`) over `/search.json`. The element and the index are both
 * loaded when search first opens through a keyboard shortcut or the search button.
 * Selected pages use client navigation. With `fill`, the label shrinks to fit a narrow row.
 */
export function Search(props: { fill?: boolean }) {
  let palette: PmCommand | undefined
  let fallback: HTMLElement | undefined
  let ready: Promise<void> | undefined
  // A failed load (offline, a deploy under way) is not kept: the next open tries again.
  const load = (): Promise<void> =>
    (ready ??= Promise.all([
      import('../../lib/search-items.ts'),
      fetch('/search.json').then((r): Promise<Entry[]> => {
        if (!r.ok) throw new Error(`search.json: ${r.status}`)
        return r.json()
      }),
    ])
      .then(([{ item }, entries]) => {
        if (palette) palette.items = entries.map(item)
      })
      .catch((e: unknown) => {
        ready = undefined
        throw e
      }))
  const open = async () => {
    try {
      await load()
    } catch {
      // The index can fail before the command module defines show(). The fallback is native.
      if (fallback?.isConnected) fallback.showPopover()
      return
    }
    if (palette?.isConnected && !palette.open) palette.show()
  }

  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      // The first target of the path: a field in an element's shadow root (the docs' page filter) is still a field.
      const at = e.composedPath()[0]
      const typing =
        at instanceof Element && at.closest('input, textarea, select, [contenteditable]')
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (palette?.open) palette.hide()
        else void open()
      } else if (e.key === '/' && !typing && !e.defaultPrevented && !palette?.open) {
        // Not when another shortcut took the key first (the docs sidebar's page filter focuses its field on "/").
        e.preventDefault()
        void open()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  return (
    <>
      <button
        type="button"
        class={props.fill ? 'pm-search-trigger pm-grow' : 'pm-search-trigger'}
        data-size={props.fill ? 'sm' : undefined}
        aria-keyshortcuts="Control+K Meta+K /"
        onClick={() => void open()}
      >
        <Icon data={search} />
        {/* Keep the label when the mobile header hides the visible text. On wider screens
            the native button name also contains the keyboard shortcut the reader sees. */}
        <span class="pm-visually-hidden">Search docs</span>
        <span class="pm-search-trigger-text" aria-hidden="true">
          Search docs
        </span>
        <kbd class="pm-kbd">
          <span class="pm-key-apple">⌘K</span>
          <span class="pm-key-other">Ctrl K</span>
        </kbd>
      </button>
      <div
        class="pm-popover"
        popover="auto"
        role="alert"
        ref={(el) => {
          fallback = el
        }}
      >
        Search unavailable. Try again or <a href="/docs">browse the docs</a>.
      </div>
      {/* Its own shortcut is off (shortcut=""): the island's above also opens it before it is defined. */}
      <pm-command
        on:pm-select={(event: CustomEvent<{ item: CommandItem }>) => {
          const href = event.detail.item.href
          if (href) {
            event.preventDefault()
            void navigate(href)
          }
        }}
        ref={(el) => {
          if (isCommand(el)) palette = el
        }}
        label="Search the docs"
        placeholder="Search the docs…"
        empty-text="No page matches."
        group-display="inline"
        shortcut=""
      />
    </>
  )
}
