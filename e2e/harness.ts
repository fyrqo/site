/**
 * What the end-to-end files share: the production build (made once per run), the preview server on a free port and
 * a Chrome, each file starting and stopping its own server and browser, and the helpers that open pages and read the
 * playground's preview.
 */
import { join } from 'node:path'
import type { Browser, BrowserContext, Frame, Page } from 'playwright-core'
import { chromium } from 'playwright-core'

export const site = join(import.meta.dir, '..')
// A port the OS has free (its ephemeral range): a random one in 4900-5199 sometimes hit 5060 or 5061, which Chrome
// refuses (ERR_UNSAFE_PORT), or one in use.
export const port = (() => {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const free = probe.port
  probe.stop(true)
  return free
})()
export const origin = `http://localhost:${port}`

let built = false
let server: ReturnType<typeof Bun.spawn> | undefined
let chrome: Browser | undefined

/** The browser of the running file (set by `setup`). */
export function browser(): Browser {
  if (!chrome) throw new Error('e2e: setup() has not run')
  return chrome
}

/** Builds the site (once per run), starts its preview server and a browser. */
export async function setup(): Promise<void> {
  if (!built) {
    const build = Bun.spawnSync(['bun', 'run', 'build'], {
      cwd: site,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    if (build.exitCode !== 0) throw new Error(build.stderr.toString() + build.stdout.toString())
    built = true
  }
  server = Bun.spawn(['bun', 'run', 'preview', '--port', String(port)], {
    cwd: site,
    stdout: 'pipe',
    stderr: 'pipe',
  })
  for (let i = 0; i < 80; i++) {
    try {
      await fetch(origin)
      break
    } catch {
      await Bun.sleep(100)
    }
  }
  chrome = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  })
}

/** Stops what `setup` started. */
export async function teardown(): Promise<void> {
  await chrome?.close()
  chrome = undefined
  server?.kill()
  server = undefined
}

/** Opens a page and records console errors and uncaught exceptions. */
export async function open(
  ctx: BrowserContext,
  path: string,
): Promise<{ page: Page; errors: string[] }> {
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(origin + path)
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
