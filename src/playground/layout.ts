/**
 * The playground's regions: the side, the code, the output and the terminal. On a wide screen they are split views
 * the reader resizes (and the terminal folds away); the sizes and whether the terminal is open are kept for the next
 * visit. On a phone they are views of one column, chosen by tabs. Folded regions stay in the document (the
 * splitter's `collapse`), so the preview keeps its page and the editor its state.
 */

/** Below this width the regions are views of one column. */
export const NARROW = '(width < 48rem)'
const KEY = 'fyrqo-playground-layout'

export type Tab = 'files' | 'code' | 'preview' | 'terminal'
export const isTab = (v: unknown): v is Tab =>
  v === 'files' || v === 'code' || v === 'preview' || v === 'terminal'

interface Saved {
  side: number
  split: number
  terminal: number
  open: boolean
}

export interface LayoutElements {
  side: HTMLElement
  term: HTMLElement
  split: HTMLElement
  tabs: HTMLElement
  status: HTMLElement
  toggle: HTMLButtonElement
  close: HTMLButtonElement
}

export interface Layout {
  readonly narrow: boolean
  /** The tab a phone shows (on a wide screen: what it would show, when it gets narrow). */
  readonly tab: Tab
  show(tab: Tab): void
  /** Opens or folds the terminal (on a phone: goes to its tab, or back to the preview). */
  terminal(open: boolean): void
  destroy(): void
}

function read(): Saved {
  const fallback: Saved = { side: 20, split: 50, terminal: 72, open: true }
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (typeof v !== 'object' || v === null) return fallback
    const n = (k: keyof Saved, d: number) => {
      const x: unknown = Reflect.get(v, k)
      return typeof x === 'number' && x > 0 && x < 100 ? x : d
    }
    const open: unknown = Reflect.get(v, 'open')
    return {
      side: n('side', fallback.side),
      split: n('split', fallback.split),
      terminal: n('terminal', fallback.terminal),
      open: typeof open === 'boolean' ? open : true,
    }
  } catch {
    return fallback
  }
}

const position = (e: Event): number | undefined => {
  const d: unknown = e instanceof CustomEvent ? e.detail : undefined
  const p: unknown = typeof d === 'object' && d !== null ? Reflect.get(d, 'position') : undefined
  return typeof p === 'number' ? p : undefined
}

/** Arranges the regions now and whenever the screen crosses NARROW; `onTab` hears which one a phone shows. */
export function createLayout(el: LayoutElements, onTab: (tab: Tab) => void): Layout {
  const saved = read()
  const media = matchMedia(NARROW)
  let tab: Tab = 'preview'
  const off: (() => void)[] = []
  const on = (target: EventTarget, type: string, fn: (e: Event) => void) => {
    target.addEventListener(type, fn)
    off.push(() => target.removeEventListener(type, fn))
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved))
    } catch {
      // Storage is off: the layout lasts this visit.
    }
  }
  const fold = (splitter: HTMLElement, pane: 'start' | 'end' | undefined) => {
    if (pane) splitter.setAttribute('collapse', pane)
    else splitter.removeAttribute('collapse')
  }

  function arrange() {
    const narrow = media.matches
    el.tabs.hidden = !narrow
    el.status.hidden = narrow
    el.close.hidden = narrow
    if (narrow) {
      fold(el.side, tab === 'files' ? 'end' : 'start')
      fold(el.term, tab === 'terminal' ? 'start' : 'end')
      fold(el.split, tab === 'code' ? 'end' : tab === 'preview' ? 'start' : undefined)
      el.tabs.setAttribute('value', tab)
    } else {
      fold(el.side, undefined)
      fold(el.split, undefined)
      fold(el.term, saved.open ? undefined : 'end')
      el.toggle.setAttribute('aria-expanded', String(saved.open))
    }
  }

  el.side.setAttribute('position', String(saved.side))
  el.split.setAttribute('position', String(saved.split))
  el.term.setAttribute('position', String(saved.terminal))
  const keep = (splitter: HTMLElement, key: 'side' | 'split' | 'terminal') =>
    on(splitter, 'pm-resize', (e) => {
      const p = position(e)
      if (p === undefined || media.matches || e.target !== splitter) return
      saved[key] = p
      save()
    })
  keep(el.side, 'side')
  keep(el.split, 'split')
  keep(el.term, 'terminal')

  const layout: Layout = {
    get narrow() {
      return media.matches
    },
    get tab() {
      return tab
    },
    show(next) {
      tab = next
      arrange()
      onTab(next)
    },
    terminal(open) {
      if (media.matches) {
        layout.show(open ? 'terminal' : 'preview')
        return
      }
      saved.open = open
      save()
      arrange()
    },
    destroy() {
      for (const f of off.splice(0)) f()
    },
  }
  on(media, 'change', arrange)
  on(el.tabs, 'pm-change', (e) => {
    const d: unknown = e instanceof CustomEvent ? e.detail : undefined
    const v: unknown = typeof d === 'object' && d !== null ? Reflect.get(d, 'value') : undefined
    if (isTab(v)) layout.show(v)
  })
  on(el.toggle, 'click', () => layout.terminal(el.term.getAttribute('collapse') === 'end'))
  on(el.close, 'click', () => layout.terminal(false))
  arrange()
  return layout
}
