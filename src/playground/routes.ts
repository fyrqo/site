/**
 * The route table of an example, from its list of files: what `fyrqo build` reads from `src/routes/` on disk
 * (`scanRoutes` in the package's router, which globs the folder), done over the files the playground holds. The rules
 * are the same: `+page`, `+server`, `+layout` from the root down, the nearest `+error` and `+404`, `(group)` folders
 * that add nothing to the URL, deepest fallbacks first.
 */

import type {
  EndpointModule,
  ErrorModule,
  LayoutModule,
  LoadingModule,
  PageModule,
} from 'fyrqo-src/router/index.ts'
import type { Hooks } from 'fyrqo-src/server/index.ts'

export interface BoundaryFile {
  file: string
  layouts: string[]
}
export interface RouteFile {
  id: string
  pattern: string
  page?: string
  endpoint?: string
  layouts: string[]
  error?: BoundaryFile
  notFound?: BoundaryFile
  loading?: string
}
export interface FallbackFile {
  pattern: string
  error?: BoundaryFile
  notFound?: BoundaryFile
}

const ROUTES = 'src/routes/'
const FILE = /(^|\/)\+(page|layout|server|404|error|loading)\.(tsx|ts|jsx|js)$/
const urlPattern = (dir: string): string =>
  `/${(dir ? dir.split('/') : []).filter((p) => !/^\(.*\)$/.test(p)).join('/')}`

export function scanRouteFiles(all: string[]): {
  routes: RouteFile[]
  fallbacks: FallbackFile[]
  /** Each `+loading` page with the URL of its folder, deepest first (the client router shows them). */
  loading: { pattern: string; file: string }[]
} {
  const files = all
    .filter((f) => f.startsWith(ROUTES))
    .map((f) => f.slice(ROUTES.length))
    .filter((f) => FILE.test(f))
    .sort()
  const layouts = new Map<string, string>()
  const errors = new Map<string, string>()
  const missing = new Map<string, string>()
  const loading = new Map<string, string>()
  const dirs = new Set<string>([''])
  const pages = new Map<string, { page?: string; endpoint?: string }>()
  for (const f of files) {
    const kind = FILE.exec(f)?.[2]
    const dir = f.slice(0, f.lastIndexOf('/') + 1).replace(/\/$/, '')
    const file = ROUTES + f
    dirs.add(dir)
    if (kind === 'layout') layouts.set(dir, file)
    else if (kind === 'error') errors.set(dir, file)
    else if (kind === 'loading') loading.set(dir, file)
    else if (kind === '404') missing.set(dir, file)
    else {
      const entry = pages.get(dir) ?? {}
      if (kind === 'page') entry.page = file
      else entry.endpoint = file
      pages.set(dir, entry)
    }
  }
  const chain = (dir: string): string[] => {
    const parts = dir ? dir.split('/') : []
    const found: string[] = []
    for (let i = 0; i <= parts.length; i++) {
      const layout = layouts.get(parts.slice(0, i).join('/'))
      if (layout) found.push(layout)
    }
    return found
  }
  const nearest = (map: Map<string, string>, dir: string): BoundaryFile | undefined => {
    const parts = dir ? dir.split('/') : []
    for (let i = parts.length; i >= 0; i--) {
      const at = parts.slice(0, i).join('/')
      const file = map.get(at)
      if (file) return { file, layouts: chain(at) }
    }
    return undefined
  }
  const bounded = <T extends object>(target: T, dir: string): T => {
    const error = nearest(errors, dir)
    const notFound = nearest(missing, dir)
    return { ...target, ...(error ? { error } : {}), ...(notFound ? { notFound } : {}) }
  }
  const routes: RouteFile[] = [...pages].map(([dir, entry]) => {
    const near = nearest(loading, dir)
    return bounded<RouteFile>(
      {
        id: dir || '/',
        pattern: urlPattern(dir),
        ...entry,
        layouts: entry.page ? chain(dir) : [],
        ...(near && entry.page ? { loading: near.file } : {}),
      },
      dir,
    )
  })
  const depth = (p: string) => p.split('/').filter(Boolean).length
  const fallbacks = [...dirs]
    .map((dir) => bounded<FallbackFile>({ pattern: urlPattern(dir) }, dir))
    .filter((f) => f.error || f.notFound)
    .sort((a, b) => depth(b.pattern) - depth(a.pattern) || a.pattern.localeCompare(b.pattern))
  const loadingFiles = [...loading]
    .map(([dir, file]) => ({ pattern: urlPattern(dir), file }))
    .sort((a, b) => depth(b.pattern) - depth(a.pattern) || a.pattern.localeCompare(b.pattern))
  return { routes, fallbacks, loading: loadingFiles }
}

// ---- What a module must look like to be one (checked when it is loaded) ----

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const fnOrAbsent = (v: unknown) => v === undefined || typeof v === 'function'

/** A page, layout, error or loading module: a component as its default export. */
export const isPageModule = (v: unknown): v is PageModule =>
  isObject(v) && typeof v.default === 'function' && fnOrAbsent(v.loader) && fnOrAbsent(v.action)
export const isLayoutModule = (v: unknown): v is LayoutModule =>
  isObject(v) && typeof v.default === 'function' && fnOrAbsent(v.loader)
export const isErrorModule = (v: unknown): v is ErrorModule =>
  isObject(v) && typeof v.default === 'function'
export const isLoadingModule = (v: unknown): v is LoadingModule =>
  isObject(v) && typeof v.default === 'function'
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const
export const isEndpointModule = (v: unknown): v is EndpointModule =>
  isObject(v) &&
  METHODS.some((m) => typeof v[m] === 'function') &&
  METHODS.every((m) => fnOrAbsent(v[m]))
export const isHooks = (v: unknown): v is Hooks => isObject(v) && fnOrAbsent(v.handle)
