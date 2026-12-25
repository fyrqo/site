/**
 * Every page of the built site, in a real browser: it answers 200 with a heading and no console error, it fits a
 * phone's width, its controls are big enough to tap, the header, footer and phone menu lead where they say, and the
 * style census (census.ts) finds no component drawn a new way (e2e/census.json may only shrink).
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Browser, BrowserContext, Page } from 'playwright-core'
import { devices } from 'playwright-core'
import { DEFINITIONS } from '../src/lib/elements.ts'
import { SITE } from '../src/lib/site.ts'
import { type Census, fold, measure, values } from './census.ts'
import { browser as chrome, open, origin, setup, site, teardown } from './harness.ts'
import { waitsFor, whyNoFrames } from './stall.ts'

let browser: Browser

beforeAll(async () => {
  await setup()
  browser = chrome()
}, 180_000)

afterAll(teardown)

/** The pages of the sitemap the build wrote, and the playground (not indexed, still a page). */
function pages(): string[] {
  const xml = readFileSync(join(site, 'dist', 'static', 'sitemap.xml'), 'utf8')
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (m) => (m[1] ?? '').slice(SITE.length) || '/',
  )
  return [...new Set([...paths, '/playground'])]
}

/** Longest wait for one page to settle. A page takes well under a second, also on a slow CI machine. */
const SETTLE_LIMIT = 30_000

/**
 * Wait for actual viewport upgrades, fonts and layout instead of a quiet half second per page. A page that does not
 * get there fails with its address, what it waited for and what held it up (stall.ts), not as a test that ran out of
 * time.
 */
const settle = (page: Page, scroll = true, limit = SETTLE_LIMIT) =>
  orWhy(page, settled(page, scroll, limit), limit)

/** `work` in the page, or a failure that says what held the page up. */
async function orWhy(page: Page, work: Promise<void>, limit = SETTLE_LIMIT) {
  let timer: ReturnType<typeof setTimeout> | undefined
  // The page's own limit does not come when a script of the page never ends: then this one does.
  const stuck = new Promise<never>((_, fail) => {
    timer = setTimeout(
      () => fail(new Error(`${page.url()} did not answer in ${limit + 5000} ms.`)),
      limit + 5000,
    )
  })
  try {
    await Promise.race([work, stuck])
  } catch (error) {
    const said = error instanceof Error ? error.message : String(error)
    throw new Error(`${said}\n${await whyNoFrames(page)}`, { cause: error })
  } finally {
    clearTimeout(timer)
  }
}

function settled(page: Page, scroll: boolean, limit: number): Promise<void> {
  return page.evaluate(
    async ({ scroll, selector, limit }) => {
      let waiting = 'a frame'
      const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()))
      const work = async () => {
        const tags = new Set<string>()
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight) {
          if (scroll) scrollTo({ top: y, behavior: 'instant' })
          await frame()
          for (const el of document.querySelectorAll(selector)) {
            if (customElements.get(el.localName)) continue
            const box = el.getBoundingClientRect()
            if (box.height && box.bottom > 0 && box.top < innerHeight) tags.add(el.localName)
          }
          if (!scroll) break
        }
        // One that is gone or hidden by now is not waited for.
        const missing = () =>
          [...tags]
            .filter((tag) => !customElements.get(tag))
            .flatMap(
              (tag) =>
                [...document.querySelectorAll(tag)].find(
                  (el) => el.getBoundingClientRect().height,
                ) ?? [],
            )
        for (let [first, ...more] = missing(); first; [first, ...more] = missing()) {
          waiting = `the elements ${[first, ...more].map((el) => el.localName).join(', ')}`
          // An element loads when it is seen, and one that moved while the page went by may not have been.
          if (scroll) first.scrollIntoView({ behavior: 'instant', block: 'center' })
          await frame()
        }
        if (scroll) scrollTo({ top: 0, behavior: 'instant' })
        waiting = 'the fonts'
        await document.fonts.ready
        waiting = 'a frame after the fonts'
        await frame()
        await frame()
      }
      let timer = 0
      const late = new Promise<never>((_, fail) => {
        timer = window.setTimeout(() => {
          const drawn = Math.round(Number(document.timeline.currentTime))
          const now = Math.round(performance.now())
          fail(
            new Error(
              `${location.pathname} did not settle in ${limit} ms. It waits for ${waiting} at y ${Math.round(scrollY)}; the last frame was at ${drawn} of ${now} ms, the page is ${document.visibilityState}.`,
            ),
          )
        }, limit)
      })
      await Promise.race([work(), late])
      clearTimeout(timer)
    },
    { scroll, selector: Object.keys(DEFINITIONS).join(','), limit },
  )
}

/**
 * Controls a finger can miss (WCAG 2.5.8, target size minimum): smaller than 24 × 24 CSS px, unless a 24 px circle
 * on each keeps clear of the other targets (the spacing exception) or the control is a link in a line of text (the
 * inline exception). A checkbox or radio counts as its label, which takes the tap too.
 */
function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const SIZE = 24
    const boxes: { el: HTMLElement; r: DOMRect }[] = []
    for (const el of document.querySelectorAll<HTMLElement>(
      'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]',
    )) {
      // A labelled checkbox or radio: its label is the target.
      const label =
        el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')
          ? el.labels?.[0]
          : undefined
      const target = label ?? el
      const r = target.getBoundingClientRect()
      // Not on screen, or visually hidden until focused (a skip link).
      if (r.width <= 1 || r.height <= 1 || !el.checkVisibility()) continue
      // A link in running text: the line's height is the sentence's, not the control's.
      if (
        el.tagName === 'A' &&
        getComputedStyle(el).display === 'inline' &&
        el.closest('p, li, td, dd, blockquote')
      )
        continue
      boxes.push({ el: target, r })
    }
    const centre = (r: DOMRect) => [r.x + r.width / 2, r.y + r.height / 2] as const
    /** The distance from a point to a box (0 inside it). */
    const distance = ([x, y]: readonly [number, number], r: DOMRect) =>
      Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
    const small = boxes.filter(({ r }) => r.width < SIZE || r.height < SIZE)
    const out: string[] = []
    for (const { el, r } of small) {
      const c = centre(r)
      const crowded =
        boxes.some(
          (o) =>
            o.el !== el && !o.el.contains(el) && !el.contains(o.el) && distance(c, o.r) < SIZE / 2,
        ) ||
        small.some((o) => {
          if (o.el === el) return false
          const [x, y] = centre(o.r)
          return Math.hypot(x - c[0], y - c[1]) < SIZE
        })
      if (!crowded) continue
      const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)
      out.push(
        `${el.tagName.toLowerCase()} "${name}" ${Math.round(r.width)}×${Math.round(r.height)}`,
      )
    }
    return out
  })
}

/**
 * What sticks out sideways: past the screen, or past a container that clips it (cut off). Content inside a container
 * that scrolls sideways is reachable, so it does not count; nor do decorations (aria-hidden, SVG, no pointer events).
 * The page scrolling sideways is checked apart. A `main` that clips (overflow-x: clip) would hide everything inside
 * it from that check alone, which is why this one exists.
 */
async function sticksOut(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    // The layout width: innerWidth grows when a phone zooms out to fit a wide page, which would hide it.
    const vw = document.documentElement.clientWidth
    const out: string[] = []
    const name = (e: Element) =>
      e.tagName.toLowerCase() +
      (e.id ? `#${e.id}` : '') +
      (typeof e.className === 'string' && e.className.trim()
        ? `.${e.className.trim().split(/\s+/).slice(0, 2).join('.')}`
        : '')
    const container = (e: Element): { el: Element; scrolls: boolean } | undefined => {
      for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) {
        const o = getComputedStyle(x).overflowX
        // A marquee's row moves through it by design (and with reduced motion the reader scrolls it).
        if (o === 'auto' || o === 'scroll' || x.classList.contains('pm-marquee'))
          return { el: x, scrolls: true }
        if (o === 'hidden' || o === 'clip') return { el: x, scrolls: false }
      }
      return undefined
    }
    for (const e of document.body.querySelectorAll('*')) {
      const r = e.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const cs = getComputedStyle(e)
      if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.pointerEvents === 'none')
        continue
      if (e.closest('[aria-hidden="true"], svg, canvas')) continue
      const c = container(e)
      if (c?.scrolls) continue
      const box = c ? c.el.getBoundingClientRect() : { left: 0, right: vw }
      if (r.right > Math.min(box.right, vw) + 1 || r.left < Math.max(box.left, 0) - 1)
        out.push(`${name(e)} ${c ? `cut off by ${name(c.el)}` : 'past the screen'}`)
    }
    return [...new Set(out)]
  })
}

describe('every page', () => {
  test('answers 200 with a heading, and logs no error', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const failures: string[] = []
    for (const path of pages()) {
      const { page, errors } = await open(ctx, path)
      await settle(page, false)
      if ((await page.locator('h1').count()) === 0) failures.push(`${path}: no h1`)
      for (const e of errors) failures.push(`${path}: ${e}`)
      await page.close()
    }
    expect(failures).toEqual([])
    expect((await fetch(`${origin}/no-such-page`)).status).toBe(404)
    await ctx.close()
  }, 180_000)

  test('on a phone: no sideways scrolling, nothing cut off, and every control is big enough to tap', async () => {
    const failures: string[] = []
    // The narrowest phones in use, and a common one.
    for (const device of [
      { ...devices['Pixel 7'], viewport: { width: 320, height: 720 } },
      devices['Pixel 7'],
    ]) {
      const ctx = await browser.newContext(device)
      for (const path of pages()) {
        const { page } = await open(ctx, path)
        await settle(page)
        const w = device.viewport.width
        const wide = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        if (wide > 0) failures.push(`${w}px ${path}: ${wide}px wider than the screen`)
        for (const t of await sticksOut(page)) failures.push(`${w}px ${path}: ${t}`)
        for (const t of await smallTargets(page)) failures.push(`${w}px ${path}: ${t}`)
        await page.close()
      }
      await ctx.close()
    }
    expect(failures).toEqual([])
  }, 360_000)

  test('the check above sees what it is for: a wide element in main is reported', async () => {
    const ctx = await browser.newContext({ ...devices['Pixel 7'] })
    const { page } = await open(ctx, '/docs')
    await page.evaluate(() => {
      const wide = document.createElement('div')
      wide.id = 'too-wide'
      wide.style.inlineSize = '2000px'
      wide.style.blockSize = '4px'
      document.querySelector('main')?.append(wide)
    })
    expect((await sticksOut(page)).some((t) => t.startsWith('div#too-wide'))).toBe(true)
    await ctx.close()
  })
})

/** The links of a part of the page that stay on the site, by their text. */
async function siteLinks(page: Page, selector: string): Promise<[string, string][]> {
  const links = await page
    .locator(`${selector} a[href^="/"]`)
    .evaluateAll((as) => as.map((a) => [a.textContent?.trim() ?? '', a.getAttribute('href') ?? '']))
  return links.filter((l): l is [string, string] => l.length === 2 && Boolean(l[1]))
}

/** Clicks each link of `selector` on the home page in turn: the router lands on its page, which has a heading. */
async function clickThrough(
  ctx: BrowserContext,
  selector: string,
  before?: (page: Page) => Promise<void>,
) {
  const { page, errors } = await open(ctx, '/')
  const links = await siteLinks(page, selector)
  expect(links.length).toBeGreaterThan(2)
  for (const [text, href] of links) {
    await page.goto(`${origin}/`)
    await before?.(page)
    await page.locator(`${selector} a[href="${href}"]`).first().click()
    await page.waitForURL((url) => url.pathname + url.hash === href || url.pathname === href)
    await page.waitForLoadState('networkidle')
    expect(`${text} → ${await page.locator('h1').count()}`).not.toBe(`${text} → 0`)
  }
  expect(errors).toEqual([])
}

describe('a page that does not settle says why', () => {
  /** The message of the failure to settle, after `hold` did its work in the page. `lost`: requests that fail. */
  async function failure(hold: () => void, lost?: string): Promise<string> {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    if (lost) await ctx.route(lost, (route) => route.abort())
    const { page } = await open(ctx, '/docs')
    await page.evaluate(hold)
    const message = await settle(page, true, 1500).then(
      () => 'it settled',
      (error: Error) => error.message,
    )
    await ctx.close()
    // Only the record of a page that was not meant to stop is kept.
    const record = message.match(/Chrome's record of it: (.+)/)?.[1]
    expect(record).toBeDefined()
    if (record) rmSync(record)
    return message
  }

  test('a view transition that waits', async () => {
    // Chrome gives up on it after four seconds: until then the page is not drawn.
    const message = await failure(() => {
      document.startViewTransition(() => new Promise(() => {}))
    })
    expect(message).toContain('/docs did not settle in 1500 ms. It waits for a frame at y')
    expect(message).toContain('its next frame waits for: the view transition to begin')
    expect(message).toMatch(/another page of this browser: \d+ timer ticks and [1-9]/)
  }, 60_000)

  test('a script that never ends', async () => {
    const message = await failure(() => {
      setTimeout(() => {
        for (;;);
      }, 50)
    })
    expect(message).toContain('/docs did not answer in 6500 ms')
    expect(message).toContain('the page: no answer in 5 s, so its scripts do not run')
    expect(message).toMatch(/another page of this browser: \d+ timer ticks and [1-9]/)
  }, 60_000)

  test('a script that does not arrive', async () => {
    const message = await failure(() => {}, '**/_fyrqo/c-*.js')
    expect(message).toContain('It waits for the elements pm-')
    expect(message).toMatch(/requests that failed: \S+\/_fyrqo\/c-\S+\.js \(net::ERR_FAILED\)/)
  }, 60_000)

  test('Chrome that lost a piece of the frame before', () => {
    // It cannot be made to happen, so this is what a record of it holds.
    const state = {
      major_state: { begin_main_frame_state: 'BEGIN_MAIN_FRAME_READY_TO_COMMIT' },
      minor_state: {
        defer_begin_main_frame: false,
        has_pending_tree: true,
        pending_tree_is_ready_for_activation: false,
        visible: true,
      },
    }
    const traceEvents = [
      { name: 'e2e: no frames', pid: 7 },
      {
        name: 'SchedulerStateMachine',
        pid: 7,
        args: { cc_scheduler_state: { state_machine: state } },
      },
      { name: 'SchedulerStateMachine', pid: 8, args: {} },
    ]
    expect(waitsFor(JSON.stringify({ traceEvents }))).toStartWith("Chrome's own raster work")
  })
})

describe('the ways around the site lead where they say', () => {
  test('header and footer', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await clickThrough(ctx, '.pm-site-header')
    await clickThrough(ctx, '.pm-site-footer')
    await ctx.close()
  }, 120_000)

  test('the phone menu', async () => {
    const ctx = await browser.newContext({ ...devices['Pixel 7'] })
    await clickThrough(ctx, '#site-menu', async (page) => {
      await page.click('[popovertarget="site-menu"]')
      await page.locator('#site-menu:popover-open').waitFor()
    })
    await ctx.close()
  }, 120_000)
})

/**
 * Ends the transitions a change of the colours starts, in shadow roots too, so that no colour on the way is measured.
 * One that ends can start the next (a colour that is inherited), so until a frame starts none.
 */
function rest(page: Page): Promise<void> {
  return page.evaluate(async () => {
    const roots = (at: Document | ShadowRoot): (Document | ShadowRoot)[] => [
      at,
      ...[...at.querySelectorAll('*')].flatMap((el) => (el.shadowRoot ? roots(el.shadowRoot) : [])),
    ]
    const all = roots(document)
    for (let frames = 0; frames < 100; frames++) {
      await new Promise((done) => requestAnimationFrame(done))
      const moving = all
        .flatMap((root) => root.getAnimations())
        .filter((a) => a instanceof CSSTransition && a.playState !== 'finished')
      if (frames > 0 && moving.length === 0) return
      for (const transition of moving) transition.finish()
    }
    throw new Error(`${location.href}: its transitions do not end`)
  })
}

const CENSUS_FILE = join(site, 'e2e', 'census.json')

test('the style census: no component is drawn a new way (census.json may only shrink)', async () => {
  const folded: Record<string, Record<string, string>> = {}
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const ctx = await browser.newContext({
      viewport,
      colorScheme: 'light',
      reducedMotion: 'reduce',
    })
    for (const path of pages()) {
      const { page } = await open(ctx, path)
      await settle(page)
      fold(folded, await measure(page))
      // The same page in the other colours: loading and scrolling it again would measure nothing more.
      await page.emulateMedia({ colorScheme: 'dark' })
      await orWhy(page, rest(page))
      fold(folded, await measure(page))
      await page.close()
    }
    await ctx.close()
  }
  const now = values(folded)
  if (process.env.E2E_CENSUS_WRITE === '1')
    writeFileSync(CENSUS_FILE, `${JSON.stringify(now, null, 2)}\n`)
  const recorded: Census = JSON.parse(readFileSync(CENSUS_FILE, 'utf8'))
  const added: string[] = []
  const gone: string[] = []
  for (const [key, list] of Object.entries(now))
    for (const v of list)
      if (!recorded[key]?.includes(v)) added.push(`${key}: ${v} (on ${folded[key]?.[v]})`)
  for (const [key, list] of Object.entries(recorded))
    for (const v of list) if (!now[key]?.includes(v)) gone.push(`${key}: ${v}`)
  // A new value is a component drawn a way it was not: use Prismora's recipe instead.
  expect(added).toEqual([])
  // One fewer is progress: record it (E2E_CENSUS_WRITE=1), so it can't come back.
  expect(gone).toEqual([])
}, 600_000)
