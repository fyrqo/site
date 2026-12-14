/**
 * Runs first in every page of the preview (the runner puts it at the top of `<head>`): the page's console and its
 * uncaught errors go to the playground's Console tab too. The playground is the frame's parent, on the same origin.
 */
type Level = 'log' | 'info' | 'warn' | 'error' | 'debug'
/** Where in a module an error happened: its URL, line and column. */
type At = { url: string; line: number; column: number }

const send = (level: Level, text: string, at?: At) => {
  try {
    parent.postMessage({ type: 'preview-log', level, text, ...at }, location.origin)
  } catch {
    // The page is not in the playground's frame.
  }
}
const show = (v: unknown): string => {
  if (v instanceof Error) return v.stack ?? `${v.name}: ${v.message}`
  if (typeof v === 'string') return v
  try {
    return JSON.stringify(v)
  } catch {
    return String(v)
  }
}
/** The first frame of a stack that is one of the example's modules. */
const frame = (stack: string | undefined): At | undefined => {
  const m = /(https?:\/\/[^\s)]+\/_app\/[^\s)]+?):(\d+):(\d+)/.exec(stack ?? '')
  return m ? { url: m[1] ?? '', line: Number(m[2]), column: Number(m[3]) } : undefined
}
if (parent !== window) {
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    const original = console[level].bind(console)
    console[level] = (...args: unknown[]) => {
      original(...args)
      const error = args.find((a): a is Error => a instanceof Error)
      send(level, args.map(show).join(' '), frame(error?.stack))
    }
  }
  addEventListener('error', (e) => {
    if (!(e instanceof ErrorEvent)) return
    const error: unknown = e.error
    const at = frame(error instanceof Error ? error.stack : undefined)
    send(
      'error',
      error instanceof Error ? show(error) : e.message,
      at ?? { url: e.filename, line: e.lineno, column: e.colno },
    )
  })
  addEventListener('unhandledrejection', (e) => {
    if (!(e instanceof PromiseRejectionEvent)) return
    const reason: unknown = e.reason
    // The browser skips a page's view transition when its viewport changes size mid-way, as the preview's does when
    // the playground shows another pane, and rejects the transition's promise. The page is fine: a warning, not an error.
    if (
      reason instanceof DOMException &&
      reason.name === 'InvalidStateError' &&
      /transition/i.test(reason.message)
    ) {
      send('warn', `A view transition was skipped: ${reason.message}`)
      return
    }
    send(
      'error',
      `Unhandled rejection: ${show(reason)}`,
      frame(reason instanceof Error ? reason.stack : undefined),
    )
  })
  // Where the preview is, for the address bar (client navigation changes it without loading a page).
  const tell = () =>
    parent.postMessage({ type: 'preview-location', href: location.href }, location.origin)
  addEventListener('DOMContentLoaded', tell)
  addEventListener('popstate', tell)
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = history[method].bind(history)
    history[method] = (...args: Parameters<History['pushState']>) => {
      original(...args)
      tell()
    }
  }
}
