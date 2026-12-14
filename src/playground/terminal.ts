/**
 * The playground's terminal: one list of what the compiler, the preview's server (its request log and its console)
 * and the preview's pages (their console) say, in the order it happened. Each line has its time, its source and a
 * colour for its level; one that names a place in the example's files opens it. The list follows new lines until
 * the reader scrolls up, and shows a button to catch up when more arrive. A filter narrows it by source and text, and
 * a prompt runs a few commands.
 */
import { listen } from './dom.ts'
import { LOG_SOURCES, type LogLine, type Place } from './protocol.ts'

/** Lines kept: the oldest go first. */
const MAX_LINES = 1000
/** How near the end the list must be (px) to keep following new lines. */
const NEAR_END = 24

export interface TerminalElements {
  list: HTMLOListElement
  scroll: HTMLElement
  source: HTMLSelectElement
  filter: HTMLInputElement
  clear: HTMLButtonElement
  follow: HTMLButtonElement
  prompt: HTMLFormElement
  input: HTMLInputElement
}

export interface TerminalHost {
  /** Opens a place of the example's files (the editor, or the compiled code). */
  goTo(place: Place): void
  /** Runs a command the terminal does not know itself; returns false when no one knows it. */
  command(name: string, arg: string): Promise<boolean>
  /** The error and warning counts changed. */
  counted(errors: number, warnings: number): void
}

export interface Terminal {
  log(line: LogLine): void
  /** A line of the terminal's own (a command's answer): plain text, no source. */
  say(text: string, level?: LogLine['level']): void
  /** A block of text as one line (a response's body): it takes one place in the history, not one per line. */
  block(text: string): void
  clear(): void
  destroy(): void
}

const isSource = (v: string): v is LogLine['source'] => LOG_SOURCES.some((s) => s === v)
/** `12:03:04.512`: a time to read the order of things by. */
const clock = (d: Date) =>
  `${d.toLocaleTimeString('en-GB', { hour12: false })}.${String(d.getMilliseconds()).padStart(3, '0')}`

export const HELP = [
  'help              this list',
  'routes            the pages of the example',
  'curl <path>       request a path of the app and show the response (curl -I: headers only)',
  'open <path>       show a path in the preview',
  'clear             empty the terminal',
]

/** Starts the terminal in its elements; `host` is the playground. */
export function createTerminal(page: Document, el: TerminalElements, host: TerminalHost): Terminal {
  let errors = 0
  let warnings = 0
  let following = true
  const stop = new AbortController()
  const on = (target: EventTarget, type: string, fn: (e: Event) => void) =>
    listen(stop.signal, target, type, fn)

  /** Whether a line passes the filter: its source (or problems only) and the text typed. */
  const shown = (li: HTMLElement): boolean => {
    const source = el.source.value
    const level = li.dataset.level ?? ''
    if (source === 'problems' && level !== 'error' && level !== 'warn') return false
    if (isSource(source) && li.dataset.source !== source) return false
    const text = el.filter.value.trim().toLowerCase()
    return !text || (li.textContent ?? '').toLowerCase().includes(text)
  }
  const refilter = () => {
    for (const li of el.list.children) if (li instanceof HTMLElement) li.hidden = !shown(li)
    toEnd()
  }

  const atEnd = () =>
    el.scroll.scrollHeight - el.scroll.scrollTop - el.scroll.clientHeight < NEAR_END
  function toEnd() {
    el.scroll.scrollTop = el.scroll.scrollHeight
    following = true
    el.follow.hidden = true
  }
  on(el.scroll, 'scroll', () => {
    following = atEnd()
    if (following) el.follow.hidden = true
  })
  on(el.follow, 'click', toEnd)

  function append(line: LogLine | undefined, text: string, level: LogLine['level'], block = false) {
    const li = page.createElement('li')
    li.className = 'pm-cluster pm-gap-2'
    li.dataset.level = level
    if (line) li.dataset.source = line.source
    const time = page.createElement('time')
    time.className = 'pm-muted'
    const now = new Date()
    time.dateTime = now.toISOString()
    time.textContent = clock(now)
    li.append(time)
    if (line) {
      const badge = page.createElement('span')
      badge.className = 'pm-badge'
      badge.dataset.variant = 'outline'
      badge.textContent = line.source
      li.append(badge)
    }
    const body = page.createElement('span')
    // The text takes the row; a request's status and time follow its path instead.
    body.className =
      `${line?.status === undefined ? 'pm-grow' : ''}${level === 'error' ? ' pm-text-danger' : level === 'warn' ? ' pm-text-warning' : level === 'debug' ? ' pm-muted' : ''}`.trim()
    if (block) {
      const pre = page.createElement('pre')
      pre.className = 'pm-grow'
      pre.textContent = text
      body.append(pre)
    } else body.textContent = text
    li.append(body)
    if (line?.status !== undefined) {
      const status = page.createElement('span')
      status.className =
        line.status >= 500
          ? 'pm-text-danger'
          : line.status >= 400
            ? 'pm-text-warning'
            : 'pm-text-success'
      status.textContent = String(line.status)
      const ms = page.createElement('span')
      ms.className = 'pm-muted'
      ms.textContent = `${line.ms ?? 0} ms`
      li.append(status, ms)
    }
    if (line?.place) {
      const place = line.place
      const go = page.createElement('button')
      go.type = 'button'
      go.className = 'pm-button'
      go.dataset.variant = 'link'
      go.dataset.size = 'sm'
      go.textContent = `${place.file}:${place.line}:${place.column}`
      go.addEventListener('click', () => host.goTo(place))
      li.append(go)
    }
    const follow = following
    li.hidden = !shown(li)
    el.list.append(li)
    // The oldest lines go; the problems they held stop being counted.
    while (el.list.children.length > MAX_LINES) {
      const old = el.list.firstElementChild
      if (!(old instanceof HTMLElement)) break
      old.remove()
      if (old.dataset.level === 'error' || old.dataset.level === 'warn')
        count(old.dataset.level, -1)
    }
    if (follow) toEnd()
    else if (!li.hidden) el.follow.hidden = false
  }

  const count = (level: LogLine['level'], by: number) => {
    if (level === 'error') errors += by
    else if (level === 'warn') warnings += by
    else return
    host.counted(errors, warnings)
  }
  const terminal: Terminal = {
    log(line) {
      append(line, line.text, line.level)
      count(line.level, 1)
    },
    say(text, level = 'log') {
      for (const row of text.split('\n')) append(undefined, row, level)
      count(level, text.split('\n').length)
    },
    block(text) {
      append(undefined, text, 'log', true)
    },
    clear() {
      el.list.replaceChildren()
      errors = 0
      warnings = 0
      host.counted(0, 0)
      toEnd()
    },
    destroy() {
      stop.abort()
    },
  }

  on(el.source, 'change', refilter)
  on(el.filter, 'input', refilter)
  on(el.clear, 'click', () => terminal.clear())
  on(el.prompt, 'submit', async (e) => {
    e.preventDefault()
    const typed = el.input.value.trim()
    el.input.value = ''
    if (!typed) return
    terminal.say(`› ${typed}`, 'debug')
    const [name = '', ...rest] = typed.split(/\s+/)
    const arg = rest.join(' ')
    if (name === 'clear') terminal.clear()
    else if (name === 'help') terminal.say(HELP.join('\n'))
    else if (!(await host.command(name, arg)))
      terminal.say(`${name}: no such command. Type help for the list.`, 'warn')
  })
  return terminal
}
