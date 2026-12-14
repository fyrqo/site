/**
 * An example's files as a tree of folders, and the rules for changing it: what a name may be, what a rename or a
 * delete touches, and where the preview goes when a route folder is renamed. No DOM here (scripts/ tests it).
 *
 * The tree shows `src/` as its top: an app's code is all there, so `routes/`, `components/` and `app.css` are the
 * first things a reader sees. A file outside `src/` (`fyrqo.config.ts`) sits at the top beside them.
 */
import type { Files } from './protocol.ts'

/** The folder the tree's top stands for: what is created there goes in it. */
export const TOP = 'src'

/** A folder or a file of the tree; `path` is the project's (`src/routes/+page.tsx`). */
export interface Entry {
  name: string
  path: string
  folder: boolean
  children: Entry[]
}

/** Where a path shows: `src/routes/+page.tsx` as `routes/+page.tsx`, `fyrqo.config.ts` as it is. */
export const shown = (path: string): string =>
  path.startsWith(`${TOP}/`) ? path.slice(TOP.length + 1) : path

/** The folder a path is in (`''` for the project's own). */
export const parentOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/')))

/** A name in a folder (`''` is the project's own). */
export const join = (folder: string, name: string): string => (folder ? `${folder}/${name}` : name)

/** Every folder the files and the empty folders make, with their parents. */
export function foldersOf(files: Files, folders: Iterable<string>): Set<string> {
  const out = new Set<string>()
  const add = (dir: string) => {
    for (let d = dir; d; d = parentOf(d)) out.add(d)
  }
  for (const f of Object.keys(files)) add(parentOf(f))
  for (const d of folders) add(d)
  return out
}

/** The tree as it shows: `src/`'s entries and the project's other ones, folders first, then by name. */
export function treeOf(files: Files, folders: Iterable<string>): Entry[] {
  const all = new Map<string, Entry>()
  const entry = (path: string, folder: boolean): Entry => {
    const known = all.get(path)
    if (known) return known
    const made: Entry = { name: path.slice(path.lastIndexOf('/') + 1), path, folder, children: [] }
    all.set(path, made)
    return made
  }
  const top: Entry[] = []
  const place = (e: Entry) => {
    const parent = parentOf(e.path)
    const list = parent === '' || parent === TOP ? top : entry(parent, true).children
    if (!list.includes(e)) list.push(e)
    if (parent !== '' && parent !== TOP) place(entry(parent, true))
  }
  for (const dir of foldersOf(files, folders)) if (dir !== TOP) place(entry(dir, true))
  for (const f of Object.keys(files)) place(entry(f, false))
  const order = (list: Entry[]) => {
    list.sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name))
    for (const e of list) order(e.children)
    return list
  }
  return order(top)
}

/**
 * A segment of a path: letters, digits and `- _ . + @` (`+page.tsx`, `app.css`), or a route's `[param]`,
 * `[...rest]`, `[[optional]]` and `(group)` folders.
 */
const SEGMENT =
  /^(?:\[(?:\.\.\.)?[A-Za-z_]\w*\]|\[\[(?:\.\.\.)?[A-Za-z_]\w*\]\]|\([\w-]+\)|[\w@+.-]+)$/

/** Why `name` cannot be an entry of a folder that holds `siblings`, or `''` when it can. */
export function nameProblem(name: string, siblings: Iterable<string>): string {
  if (!name) return 'Give it a name.'
  if (name.includes('/')) return 'One name, without a /.'
  if (name === '.' || name === '..' || !SEGMENT.test(name))
    return `"${name}" is not a name a file can have here: letters, digits and - _ . + @, or a route's [param], [...rest], [[optional]] or (group).`
  for (const s of siblings) if (s === name) return `${name} is there already.`
  return ''
}

/** The names in a folder, files and folders alike. */
export function namesIn(folder: string, files: Files, folders: Iterable<string>): string[] {
  const out = new Set<string>()
  const inside = (p: string) => {
    if (parentOf(p) === folder) out.add(p.slice(p.lastIndexOf('/') + 1))
  }
  for (const f of Object.keys(files)) inside(f)
  for (const d of foldersOf(files, folders)) inside(d)
  return [...out]
}

/** `path` with `from` (a file or a folder) renamed to `to`, or undefined when it is not inside. */
export function moved(path: string, from: string, to: string): string | undefined {
  if (path === from) return to
  return path.startsWith(`${from}/`) ? to + path.slice(from.length) : undefined
}

/** The files and empty folders after a rename of a file or a folder. */
export function renamed(
  files: Files,
  folders: Iterable<string>,
  from: string,
  to: string,
): { files: Files; folders: string[] } {
  const next: Files = {}
  for (const [p, text] of Object.entries(files)) next[moved(p, from, to) ?? p] = text
  return { files: next, folders: [...folders].map((d) => moved(d, from, to) ?? d) }
}

/** The files and empty folders after a file or a folder is deleted. */
export function removed(
  files: Files,
  folders: Iterable<string>,
  target: string,
): { files: Files; folders: string[] } {
  const next: Files = {}
  for (const [p, text] of Object.entries(files))
    if (moved(p, target, '') === undefined) next[p] = text
  return { files: next, folders: [...folders].filter((d) => moved(d, target, '') === undefined) }
}

/** A page of the app: `src/routes/…/+page.tsx`. */
export const isPage = (path: string): boolean =>
  /^src\/routes\/(?:.+\/)?\+page\.[jt]sx?$/.test(path)

/** Whether deleting `target` would leave the app without a page. */
export const lastPage = (files: Files, target: string): boolean =>
  Object.keys(files).some(isPage) &&
  !Object.keys(files).some((p) => isPage(p) && moved(p, target, '') === undefined)

/**
 * A free name beside `path` for its copy: `Counter.tsx` → `Counter-copy.tsx`, then `Counter-copy-2.tsx`. A folder's
 * name is taken too: a copy named like one would be a file and a folder at the same path.
 */
export function copyOf(path: string, files: Files, folders: Iterable<string>): string {
  const used = new Set([...Object.keys(files), ...foldersOf(files, folders)])
  const dir = parentOf(path)
  const name = path.slice(dir ? dir.length + 1 : 0)
  const dot = name.indexOf('.', 1)
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, '']
  for (let n = 1; ; n++) {
    const candidate = join(dir, `${stem}-copy${n > 1 ? `-${n}` : ''}${ext}`)
    if (!used.has(candidate)) return candidate
  }
}

/**
 * The URL a folder of `src/routes/` serves under: `src/routes/blog/(admin)/posts` → `/blog/posts`. Undefined for a
 * folder that is not a route's, or under a `[param]` (its URL is not one).
 */
export function urlOf(folder: string): string | undefined {
  if (folder !== 'src/routes' && !folder.startsWith('src/routes/')) return undefined
  let url = ''
  for (const part of folder.split('/').slice(2)) {
    if (part.startsWith('[')) return undefined
    if (!part.startsWith('(')) url += `/${part}`
  }
  return url || '/'
}

/** Where the preview goes once route folder `from` is `to`: its address, moved, or undefined when it stays. */
export function followRename(address: string, from: string, to: string): string | undefined {
  const before = urlOf(from)
  const after = urlOf(to)
  if (!before || !after || before === after) return undefined
  const at = address.split(/[?#]/)[0] ?? address
  if (at !== before && !at.startsWith(`${before}/`)) return undefined
  return after + address.slice(before.length)
}

/** What kind of file a path is, for its icon. */
export type Kind = 'code' | 'style' | 'json' | 'config' | 'text'
export function kindOf(path: string): Kind {
  const name = path.slice(path.lastIndexOf('/') + 1)
  if (/\.config\.[jt]s$|^tsconfig\.json$/.test(name)) return 'config'
  if (/\.[cm]?[jt]sx?$/.test(name)) return 'code'
  if (name.endsWith('.css')) return 'style'
  if (name.endsWith('.json')) return 'json'
  return 'text'
}
