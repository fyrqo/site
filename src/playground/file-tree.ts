/**
 * The example's files as a tree in the side navigation, under the example they belong to: Prismora's pm-tree in a
 * pm-context-menu. A right-click, a long press, Shift+F10 or an item's "…" button opens one menu, whose entries
 * fit what it opened on (a folder, a file, the example itself). New and Rename happen in place: the item's label
 * becomes a field. Delete asks first, in a dialog. The rules (names, what a rename moves) are in files.ts.
 */
import {
  braces,
  ellipsis,
  file,
  fileCode,
  folder as folderIcon,
  type IconData,
  icon,
  palette,
  settings,
} from '@prismora/icons'
import {
  copyOf,
  type Entry,
  join,
  type Kind,
  kindOf,
  lastPage,
  nameProblem,
  namesIn,
  parentOf,
  shown,
  TOP,
  treeOf,
} from './files.ts'
import type { Files } from './protocol.ts'

/** What the tree asks of the playground. */
export interface FileTreeHost {
  files(): Files
  folders(): string[]
  open(): string
  /** Whether a file differs from the example's own (changed, added or renamed). */
  modified(path: string): boolean
  openFile(path: string): void
  /** A new file (with `text`, a copy's) or an empty folder. */
  create(path: string, folder: boolean, text?: string): void
  rename(from: string, to: string): void
  remove(path: string): void
}

/** The tree's handle: draw it again, put it under an example's entry, start a rename. */
export interface FileTree {
  render(): void
  placeUnder(item: Element): void
  rename(path: string): void
  destroy(): void
}

const ICONS: Record<Kind, IconData> = {
  code: fileCode,
  style: palette,
  json: braces,
  config: settings,
  text: file,
}
type Action = 'new-file' | 'new-folder' | 'rename' | 'duplicate' | 'delete'
const isAction = (v: string | undefined): v is Action =>
  v === 'new-file' || v === 'new-folder' || v === 'rename' || v === 'duplicate' || v === 'delete'
/** The menu's entries for what it opened on. */
const ENTRIES: Record<'folder' | 'file' | 'top', Action[]> = {
  folder: ['new-file', 'new-folder', 'rename', 'delete'],
  file: ['rename', 'duplicate', 'delete'],
  top: ['new-file', 'new-folder'],
}

/** The dot of a file that differs from the example's own (Prismora's status dot, named for screen readers). */
export function changedDot(doc: Document): HTMLElement {
  const dot = doc.createElement('span')
  dot.className = 'pm-status'
  dot.dataset.size = 'sm'
  dot.dataset.tone = 'warning'
  dot.dataset.changed = ''
  dot.title = 'Changed from the example'
  dot.innerHTML =
    '<span class="pm-status-dot"></span><span class="pm-visually-hidden">changed</span>'
  return dot
}

const svg = (doc: Document, data: IconData, slot: string): Element => {
  const t = doc.createElement('template')
  t.innerHTML = icon(data)
  const el = t.content.firstElementChild ?? doc.createElement('span')
  el.setAttribute('slot', slot)
  el.classList.add('pm-icon')
  return el
}

/** Starts the tree in `region` (a pm-context-menu holding a pm-tree), with `menu` and `confirm` from the page. */
export function createFileTree(
  region: HTMLElement,
  menu: HTMLElement,
  confirm: HTMLDialogElement,
  host: FileTreeHost,
): FileTree {
  const doc = region.ownerDocument
  const tree = region.querySelector('pm-tree') ?? fail('the pm-tree is missing')
  const collapsed = new Set<string>()
  const off: (() => void)[] = []
  const on = (target: EventTarget, type: string, fn: (e: Event) => void) => {
    target.addEventListener(type, fn)
    off.push(() => target.removeEventListener(type, fn))
  }
  /** What the menu opened on: a path, or `TOP` for the example itself. */
  let aimed = TOP
  let aimedFolder = true

  // ---- Drawing ----
  const itemOf = (path: string) =>
    [...tree.querySelectorAll('pm-tree-item')].find((i) => i.getAttribute('value') === path)
  function make(e: Entry): HTMLElement {
    const item = doc.createElement('pm-tree-item')
    item.setAttribute('label', e.name)
    item.setAttribute('value', e.path)
    item.title = shown(e.path)
    if (e.folder) {
      item.dataset.folder = ''
      if (!collapsed.has(e.path)) item.setAttribute('expanded', '')
      item.append(svg(doc, folderIcon, 'icon'))
    } else item.append(svg(doc, ICONS[kindOf(e.path)], 'icon'))
    if (!e.folder && host.modified(e.path)) {
      const dot = changedDot(doc)
      dot.slot = 'end'
      item.append(dot)
    }
    const more = doc.createElement('button')
    more.type = 'button'
    more.slot = 'end'
    more.className = 'pm-button'
    more.dataset.variant = 'ghost'
    more.dataset.size = 'xs'
    more.dataset.icon = ''
    more.dataset.reveal = ''
    more.dataset.more = ''
    more.tabIndex = -1
    more.setAttribute('aria-label', `More for ${e.name}`)
    more.setAttribute('aria-haspopup', 'menu')
    more.innerHTML = icon(ellipsis)
    item.append(more)
    for (const c of e.children) item.append(make(c))
    return item
  }
  function render() {
    const focused = doc.activeElement?.closest('pm-tree-item')?.getAttribute('value')
    tree.replaceChildren(...treeOf(host.files(), host.folders()).map(make))
    tree.setAttribute('value', host.open())
    if (focused) requestAnimationFrame(() => itemOf(focused)?.focus())
  }

  // ---- Choosing ----
  on(tree, 'pm-select', (e) => {
    const item = e instanceof CustomEvent && e.target === tree ? selected(e) : ''
    if (item && item in host.files()) host.openFile(item)
    // A folder opens and closes; the open file stays the selected one.
    else tree.setAttribute('value', host.open())
  })
  on(tree, 'pm-toggle', (e) => {
    const item = e.target instanceof Element ? e.target.getAttribute('value') : null
    if (!item || !(e instanceof CustomEvent)) return
    if (Reflect.get(Object(e.detail), 'expanded') === false) collapsed.add(item)
    else collapsed.delete(item)
  })

  // ---- The menu: its entries fit what it opens on, set before it opens ----
  function aim(target: EventTarget | null) {
    const item = target instanceof Element ? target.closest('pm-tree-item') : null
    aimed = item?.getAttribute('value') ?? TOP
    aimedFolder = !item || item.hasAttribute('data-folder')
    const entries = ENTRIES[item ? (aimedFolder ? 'folder' : 'file') : 'top']
    for (const b of menu.querySelectorAll<HTMLElement>('[data-action]'))
      b.hidden = !entries.some((a) => a === b.dataset.action)
    const last = !!item && lastPage(host.files(), aimed)
    const del = menu.querySelector<HTMLElement>('[data-action="delete"]')
    if (del) del.toggleAttribute('disabled', last)
  }
  on(region, 'contextmenu', (e) => aim(e.target))
  on(region, 'pointerdown', (e) => aim(e.target))
  on(region, 'keydown', (e) => {
    if (!(e instanceof KeyboardEvent) || editing(e.target)) return
    if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') aim(e.target)
    const item = e.target instanceof Element ? e.target.closest('pm-tree-item') : null
    const path = item?.getAttribute('value')
    if (!item || !path) return
    if (e.key === 'F2') {
      e.preventDefault()
      act('rename', path, item.hasAttribute('data-folder'))
    } else if (e.key === 'Delete') {
      e.preventDefault()
      act('delete', path, item.hasAttribute('data-folder'))
    }
  })
  const openMenu = (x: number, y: number, target: Element) => {
    aim(target)
    const openAt: unknown = Reflect.get(region, 'openAt')
    if (typeof openAt === 'function') openAt.call(region, x, y, target)
  }
  on(region, 'click', (e) => {
    const more = e.target instanceof Element ? e.target.closest('button[data-more]') : null
    const item = more?.closest('pm-tree-item')
    if (!more || !item) return
    e.stopPropagation()
    const r = more.getBoundingClientRect()
    item.focus()
    openMenu(r.left, r.bottom, item)
  })
  on(menu, 'pm-select', (e) => {
    const entry = e instanceof CustomEvent ? Reflect.get(Object(e.detail), 'item') : undefined
    const action = entry instanceof HTMLElement ? entry.dataset.action : undefined
    if (isAction(action)) act(action, aimed, aimedFolder)
  })
  /** The example's own entry in the list opens the menu for the tree's top. */
  function placeUnder(entry: Element) {
    entry.append(region)
    region.hidden = false
  }
  on(region.ownerDocument, 'contextmenu', (e) => {
    const link =
      e.target instanceof Element ? e.target.closest('a[data-example][aria-current]') : null
    if (!link || !(e instanceof MouseEvent)) return
    e.preventDefault()
    openMenu(e.clientX, e.clientY, link)
  })

  function act(action: Action, path: string, isFolder: boolean) {
    const at = isFolder ? path : parentOf(path)
    if (action === 'new-file') name({ kind: 'file', folder: path === TOP ? TOP : at })
    else if (action === 'new-folder') name({ kind: 'folder', folder: path === TOP ? TOP : at })
    else if (action === 'rename' && path !== TOP) name({ kind: isFolder ? 'folder' : 'file', path })
    else if (action === 'duplicate' && path in host.files()) {
      const copy = copyOf(path, Object.keys(host.files()))
      host.create(copy, false, host.files()[path] ?? '')
      render()
      host.openFile(copy)
    } else if (action === 'delete' && path !== TOP) ask(path, isFolder)
  }

  // ---- New and Rename, in place ----
  let naming: { input: HTMLInputElement; done: (commit: boolean) => void } | undefined
  function name(what: { kind: 'file' | 'folder'; folder?: string; path?: string }) {
    naming?.done(false)
    const renaming = what.path
    const folder = renaming !== undefined ? parentOf(renaming) : (what.folder ?? TOP)
    const before = renaming !== undefined ? renaming.slice(renaming.lastIndexOf('/') + 1) : ''
    const siblings = namesIn(folder, host.files(), host.folders()).filter((n) => n !== before)
    const input = doc.createElement('input')
    input.slot = 'label'
    input.className = 'pm-input'
    input.dataset.size = 'xs'
    input.value = before
    input.spellcheck = false
    input.autocomplete = 'off'
    input.setAttribute(
      'aria-label',
      renaming !== undefined
        ? `New name for ${before}`
        : `Name of the new ${what.kind} in ${shown(folder) || 'src'}`,
    )
    let item: HTMLElement | undefined
    if (renaming !== undefined) item = itemOf(renaming)
    else {
      item = doc.createElement('pm-tree-item')
      item.setAttribute('value', '')
      item.append(svg(doc, what.kind === 'folder' ? folderIcon : file, 'icon'))
      const parent = folder === TOP ? tree : itemOf(folder)
      if (!parent) return
      parent.setAttribute('expanded', '')
      collapsed.delete(folder)
      parent.prepend(item)
    }
    if (!item) return
    const label = item
    label.append(input)
    const done = (commit: boolean) => {
      if (naming?.input !== input) return
      const next = input.value.trim()
      const problem = nameProblem(next, siblings)
      if (commit && next !== before && problem) {
        input.setCustomValidity(problem)
        input.setAttribute('aria-invalid', 'true')
        input.reportValidity()
        return
      }
      naming = undefined
      input.remove()
      if (renaming === undefined) label.remove()
      if (!commit || next === before) {
        if (renaming !== undefined) label.focus()
        return
      }
      const path = join(folder, next)
      if (renaming !== undefined) host.rename(renaming, path)
      else host.create(path, what.kind === 'folder')
      render()
      itemOf(path)?.focus()
    }
    naming = { input, done }
    on(input, 'input', () => {
      input.setCustomValidity('')
      input.removeAttribute('aria-invalid')
    })
    on(input, 'keydown', (e) => {
      if (!(e instanceof KeyboardEvent)) return
      e.stopPropagation()
      if (e.key === 'Enter') {
        e.preventDefault()
        done(true)
      } else if (e.key === 'Escape') {
        e.preventDefault()
        done(false)
      }
    })
    on(input, 'blur', () => {
      // Leaving the field keeps a valid name and drops a wrong one.
      if (naming?.input !== input) return
      if (nameProblem(input.value.trim(), siblings) && input.value.trim() !== before) done(false)
      else done(true)
    })
    requestAnimationFrame(() => {
      input.focus()
      const dot = what.kind === 'file' ? before.indexOf('.', 1) : -1
      input.setSelectionRange(0, dot > 0 ? dot : before.length)
    })
  }

  // ---- Delete asks first ----
  function ask(path: string, isFolder: boolean) {
    const title = confirm.querySelector('[data-confirm="title"]')
    const text = confirm.querySelector('[data-confirm="text"]')
    const yes = confirm.querySelector<HTMLButtonElement>('button[value="delete"]')
    if (!title || !text || !yes) return
    const last = lastPage(host.files(), path)
    const count = Object.keys(host.files()).filter((f) => f.startsWith(`${path}/`)).length
    title.textContent = last ? `${shown(path)} stays` : `Delete ${shown(path)}?`
    text.textContent = last
      ? 'It holds the app’s last page, and an app needs one. Add another page first.'
      : isFolder
        ? `The folder and the ${count} file${count === 1 ? '' : 's'} in it go. Reset brings the example back.`
        : 'Reset brings the example back.'
    yes.hidden = last
    asked = last ? undefined : path
    confirm.returnValue = ''
    if (!confirm.open) confirm.showModal()
  }
  /** What the open question is about; one listener answers, so a close that comes late finds the newest one. */
  let asked: string | undefined
  on(confirm, 'close', () => {
    // The close of an earlier question, arriving after the dialog opened again: not this one's answer.
    if (confirm.open) return
    const path = asked
    asked = undefined
    if (path && confirm.returnValue === 'delete') {
      host.remove(path)
      render()
    }
    if (path) itemOf(path)?.focus()
  })

  return {
    render,
    placeUnder,
    rename(path) {
      const item = itemOf(path)
      if (item) name({ kind: item.hasAttribute('data-folder') ? 'folder' : 'file', path })
    },
    destroy() {
      naming = undefined
      for (const f of off.splice(0)) f()
    },
  }
}

const selected = (e: CustomEvent): string => {
  const v: unknown = Reflect.get(Object(e.detail), 'value')
  return typeof v === 'string' ? v : ''
}
const editing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.matches('input, textarea, select'))

function fail(message: string): never {
  throw new Error(`playground: ${message}`)
}
