/**
 * Why did a page stop drawing? `whyNoFrames` asks the browser at that moment: do the page's scripts still run,
 * what does Chrome's scheduler of its frames wait for, and does another page draw. Chrome's own
 * record of that moment is kept in e2e/.traces, for ui.perfetto.dev (CI uploads it).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Browser, Page } from 'playwright-core'

const TRACES = join(import.meta.dir, '.traces')
/** Set in the page while the record runs: it tells which process of the record is the page's. */
const MARK = 'e2e: no frames'

/** `value`, or `late` when it does not come in `ms`. A page that is stuck may never answer. */
function within<T, L>(value: Promise<T>, ms: number, late: L): Promise<T | L> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<L>((done) => {
    timer = setTimeout(() => done(late), ms)
  })
  return Promise.race([value, limit]).finally(() => clearTimeout(timer))
}

/** The same for a step that may also fail, because the page is closed or broken: no value then. */
const quiet = <T>(value: Promise<T>, ms: number): Promise<T | undefined> =>
  within(
    value.catch(() => undefined),
    ms,
    undefined,
  )

const failed = new WeakMap<Page, string[]>()

/** Remembers the requests of `page` that fail: an element whose script does not arrive is never there. */
export function watchRequests(page: Page): void {
  const list: string[] = []
  failed.set(page, list)
  page.on('requestfailed', (r) => list.push(`${r.url()} (${r.failure()?.errorText})`))
}

interface Pulse {
  ticks: number
  frames: number
  visible: string
  transition: boolean
}

/** One second of the page: how often a timer ran and how many frames came. Undefined when no script runs. */
function pulse(page: Page): Promise<Pulse | undefined> {
  const seen = page.evaluate(
    (mark) =>
      new Promise<Pulse>((done) => {
        performance.mark(mark)
        let ticks = 0
        let frames = 0
        const ticking = setInterval(() => ticks++, 20)
        const frame = () => {
          frames++
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
        setTimeout(() => {
          clearInterval(ticking)
          const transition =
            'activeViewTransition' in document && document.activeViewTransition !== null
          done({ ticks, frames, visible: document.visibilityState, transition })
        }, 1000)
      }),
    MARK,
  )
  return quiet(seen, 5000)
}

const say = (p: Pulse | undefined) =>
  p
    ? `${p.ticks} timer ticks and ${p.frames} frames in 1 s, ${p.visible}${p.transition ? ', in a view transition' : ''}`
    : 'no answer in 5 s, so its scripts do not run (one does not end, or the page waits)'

/** Chrome's record of its frames while `during` runs, as the text of a trace file. */
async function record(browser: Browser, during: () => Promise<unknown>): Promise<string> {
  const cdp = await browser.newBrowserCDPSession()
  await cdp.send('Tracing.start', {
    transferMode: 'ReturnAsStream',
    traceConfig: {
      includedCategories: [
        'cc',
        'viz',
        'toplevel',
        'blink.user_timing',
        'disabled-by-default-cc.debug.scheduler',
      ],
    },
  })
  await during()
  const complete = new Promise<string | undefined>((done) =>
    cdp.once('Tracing.tracingComplete', ({ stream }) => done(stream)),
  )
  await cdp.send('Tracing.end')
  const handle = await complete
  const parts: Buffer[] = []
  for (let more = handle !== undefined; more && handle; ) {
    const part = await cdp.send('IO.read', { handle })
    parts.push(Buffer.from(part.data, part.base64Encoded ? 'base64' : 'utf8'))
    more = !part.eof
  }
  await cdp.detach()
  return Buffer.concat(parts).toString()
}

const field = (from: unknown, ...path: string[]): unknown =>
  path.reduce<unknown>(
    (at, key) => (typeof at === 'object' && at !== null ? Reflect.get(at, key) : undefined),
    from,
  )

/** What the scheduler of the page's frames waits for, from Chrome's record. */
export function waitsFor(trace: string): string {
  const events = field(JSON.parse(trace), 'traceEvents')
  if (!Array.isArray(events)) return 'unknown (an empty record)'
  const pid = field(
    events.find((e: unknown) => field(e, 'name') === MARK),
    'pid',
  )
  const last = events
    .filter((e: unknown) => field(e, 'name') === 'SchedulerStateMachine' && field(e, 'pid') === pid)
    .at(-1)
  if (pid === undefined) return "unknown (the record does not have the page's process)"
  if (!last)
    return 'nothing: its scheduler had no work, so it asked for no frame or got no signal for one'
  const state = field(last, 'args', 'cc_scheduler_state', 'state_machine')
  const minor = (key: string) => field(state, 'minor_state', key)
  if (minor('visible') === false) return 'the page to be shown: Chrome takes it for hidden'
  if (minor('defer_begin_main_frame') === true)
    return 'the page itself: its drawing is put off, as for a stylesheet that is not here yet'
  if (minor('has_pending_tree') === true && minor('pending_tree_is_ready_for_activation') === false)
    return "Chrome's own raster work for the last frame, which was given out and never reported as done"
  if (field(state, 'major_state', 'begin_main_frame_state') === 'BEGIN_MAIN_FRAME_SENT')
    return "the page's own scripts, style or layout: a frame has begun and does not end"
  return `nothing known here: ${JSON.stringify(state)}`
}

/** Asks the browser why `page` gets no frame or waits for an element, and says it in a few lines. */
export async function whyNoFrames(page: Page): Promise<string> {
  const told: string[] = []
  const browser = page.context().browser()
  let now: Pulse | undefined
  const look = async () => {
    now = await pulse(page)
  }
  const trace = browser ? await quiet(record(browser, look), 20_000) : undefined
  told.push(`the page: ${say(now)}`)
  if (now?.transition) told.push('its next frame waits for: the view transition to begin')
  else if (now?.frames === 0 && trace) told.push(`its next frame waits for: ${waitsFor(trace)}`)
  const lost = failed.get(page) ?? []
  if (lost.length) told.push(`requests that failed: ${lost.slice(0, 5).join(', ')}`)
  if (trace) {
    mkdirSync(TRACES, { recursive: true })
    const name = new URL(page.url()).pathname.replaceAll('/', '_')
    const file = join(TRACES, `${name}-${Date.now()}.json`)
    writeFileSync(file, trace)
    told.push(`Chrome's record of it: ${file}`)
  }
  const other = await quiet(page.context().newPage(), 5000)
  told.push(`another page of this browser: ${other ? say(await pulse(other)) : 'does not open'}`)
  if (other) await quiet(other.close(), 5000)
  told.push(`the page after that: ${say(await pulse(page))}`)
  return told.map((line) => `  ${line}`).join('\n')
}
