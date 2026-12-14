import type { CommandItem, PmCommand } from '@prismora/elements/command'
import { arrowRight, fileText, search } from '@prismora/icons'
import { onMount } from 'fyrqo'
import { navigate } from 'fyrqo/navigation'
import { Icon } from '../Icon.tsx'

/** A page of `/search.json` (src/routes/search.json). */
interface Entry {
  slug: string
  title: string
  section: string
  description: string
  text: string
}

/**
 * A docs page as a palette item: its section over its title, its description under it, a page icon before and an
 * arrow after (the palette's `group-display="inline"` keeps the best match first instead of grouping by section).
 * Found by the words of its description too.
 */
const item = (e: Entry): CommandItem => {
  const href = e.slug ? `/docs/${e.slug}` : '/docs'
  return {
    value: href,
    label: e.title,
    group: e.section,
    description: e.description,
    icon: fileText.name,
    iconEnd: arrowRight.name,
    keywords: e.description.toLowerCase().split(/\W+/).filter(Boolean),
    href,
  }
}

/**
 * Docs search: Prismora's command palette (`<pm-command>`) over `/search.json`. The element and the index are both
 * loaded when search is first opened (⌘K / Ctrl+K, `/`, or the button), not before: most visits never search.
 * A chosen page opens through Fyrqo's client router. `fill`: the button takes the room its row leaves (a side bar), its text giving way when there is little.
 */
export function Search(props: { fill?: boolean }) {
  let palette: PmCommand | undefined
  let ready: Promise<void> | undefined
  const load = (): Promise<void> =>
    (ready ??= Promise.all([
      import('@prismora/elements/command'),
      import('@prismora/elements/icon'),
      fetch('/search.json').then((r) => r.json() as Promise<Entry[]>),
    ]).then(([, { registerIcons }, entries]) => {
      registerIcons([fileText, arrowRight])
      if (palette) palette.items = entries.map(item)
    }))
  const open = async () => {
    await load()
    palette?.show()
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
    // The palette would follow the link with a full page load (location.assign): the router takes it instead.
    const onSelect = (e: Event) => {
      const { href } = (e as CustomEvent<{ item: CommandItem }>).detail.item
      if (!href) return
      e.preventDefault()
      void navigate(href)
    }
    document.addEventListener('keydown', onKey)
    palette?.addEventListener('pm-select', onSelect)
    return () => {
      document.removeEventListener('keydown', onKey)
      palette?.removeEventListener('pm-select', onSelect)
    }
  })

  return (
    <>
      <button
        type="button"
        class={props.fill ? 'pm-search-trigger pm-grow' : 'pm-search-trigger'}
        data-size={props.fill ? 'sm' : undefined}
        aria-label="Search docs"
        aria-keyshortcuts="Control+K Meta+K /"
        onClick={() => void open()}
      >
        <Icon data={search} />
        <span class="pm-search-trigger-text">Search docs</span>
        <kbd class="pm-kbd">⌘K</kbd>
      </button>
      {/* Its own shortcut is off (shortcut=""): the island's above also opens it before it is defined. */}
      <pm-command
        ref={(el) => (palette = el as PmCommand)}
        label="Search the docs"
        placeholder="Search the docs…"
        empty-text="No page matches."
        group-display="inline"
        shortcut=""
      />
    </>
  )
}
