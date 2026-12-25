/**
 * What the end-to-end files share: the production build (made once per run), the preview server on a free port and
 * a Chrome, each file starting and stopping its own server and browser, and the helpers that open pages and read the
 * playground's preview.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Browser, BrowserContext, Frame, Page } from 'playwright-core'
import { chromium } from 'playwright-core'
import { watchRequests } from './stall.ts'

export const site = join(import.meta.dir, '..')
/**
 * A port the OS has free (its ephemeral range), new for each file's server, so one never meets the last one's dying
 * process. A random one in 4900-5199 sometimes hit 5060 or 5061, which Chrome refuses (ERR_UNSAFE_PORT).
 */
function freePort(): number {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const free = probe.port
  probe.stop(true)
  if (free === undefined) throw new Error('e2e: no free port')
  return free
}
/** The running file's server (set by `setup`). */
export let port = 0
export let origin = ''

/**
 * Without a graphics processor (CI) Chrome draws in software and leaves the parts of a page below the screen to a
 * worker of the lowest priority. In Chrome 159 that worker can stop without handing over a piece the next frame needs
 * (CategorizedWorkerPoolJob::Run, cc/raster/categorized_worker_pool.cc), and the page never gets a frame again: about
 * 1 load in 150 on two processors. Without work of that priority each part is drawn when it is needed, by the workers
 * that draw the screen. A visitor's Chrome that draws with a graphics processor does not use the worker either.
 */
const CHROME_ARGS = ['--disable-best-effort-tasks']

let built = false
let server: Bun.Subprocess<'ignore', 'ignore', 'pipe'> | undefined
/** What the server wrote to stderr, read as it comes (an unread pipe fills and stalls the server). */
let serverErrors = ''
let chrome: Browser | undefined

/** The browser of the running file (set by `setup`). */
export function browser(): Browser {
  if (!chrome) throw new Error('e2e: setup() has not run')
  return chrome
}

/** Builds the site (once per run), starts its preview server and a browser. */
export async function setup(): Promise<void> {
  // E2E_BUILT=1: CI built the site in a step of its own (with its own time and log); use that build.
  if (!built && process.env.E2E_BUILT === '1') {
    if (!existsSync(join(site, 'dist', 'static', 'index.html')))
      throw new Error('e2e: E2E_BUILT=1 but dist/static has no build; run bun run build first')
    built = true
  }
  if (!built) {
    const build = Bun.spawnSync(['bun', 'run', 'build'], {
      cwd: site,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    if (build.exitCode !== 0) throw new Error(build.stderr.toString() + build.stdout.toString())
    built = true
  }
  port = freePort()
  origin = `http://localhost:${port}`
  serverErrors = ''
  const started = Bun.spawn(['bun', 'run', 'preview', '--port', String(port)], {
    cwd: site,
    stdin: 'ignore',
    stdout: 'ignore',
    stderr: 'pipe',
  })
  server = started
  void (async () => {
    for await (const chunk of started.stderr.pipeThrough(new TextDecoderStream()))
      serverErrors = (serverErrors + chunk).slice(-8000)
  })()
  let ready = false
  for (let i = 0; i < 100 && !ready; i++) {
    if (started.exitCode !== null) break
    try {
      ready = (await fetch(origin)).ok
    } catch {
      await Bun.sleep(100)
    }
  }
  if (!ready)
    throw new Error(
      `e2e: the preview server did not start on ${origin} (exit ${started.exitCode}):\n${serverErrors}`,
    )
  chrome = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
    args: CHROME_ARGS,
  })
}

/** Stops what `setup` started. */
export async function teardown(): Promise<void> {
  await chrome?.close()
  chrome = undefined
  server?.kill()
  await server?.exited
  server = undefined
}

/**
 * Opens a page and records console errors and uncaught exceptions. The page must answer `status` (200 unless said),
 * so a missing page that renders the 404 page is not taken for the page.
 */
export async function open(
  ctx: BrowserContext,
  path: string,
  status = 200,
): Promise<{ page: Page; errors: string[] }> {
  const page = await ctx.newPage()
  const errors: string[] = []
  watchRequests(page)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  const response = await page.goto(origin + path)
  if (response && response.status() !== status)
    throw new Error(`e2e: ${path} answered ${response.status()}, not ${status}`)
  return { page, errors }
}

/** The app's frame of the playground's preview (inside the host's frame, on the preview's origin). */
export const appFrame = (page: Page): Frame | undefined =>
  page.frames().find((f) => f.url().includes('/playground/preview/'))

/** The text of the preview's page, or '' while there is none. */
async function previewText(page: Page): Promise<string> {
  const f = appFrame(page)
  if (!f) return ''
  return f.evaluate(() => document.body?.textContent ?? '').catch(() => '')
}

/** Polls `ok` until it holds, or fails after `ms` with `what`. */
export async function until(page: Page, ok: () => Promise<boolean>, what: string, ms = 30_000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await ok()) return
    await page.waitForTimeout(100)
  }
  throw new Error(`timed out waiting for ${what}`)
}

/** The preview frame of the playground page, once it shows a page of the example. */
export async function preview(page: Page): Promise<Frame> {
  await until(page, async () => (await previewText(page)).trim() !== '', 'the preview')
  const frame = appFrame(page)
  if (!frame) throw new Error('no preview frame')
  return frame
}

/** Waits until the preview's text contains `text`. */
export const shows = (page: Page, text: string) =>
  until(page, async () => (await previewText(page)).includes(text), `the preview to show "${text}"`)
