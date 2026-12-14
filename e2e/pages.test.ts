/**
 * Every page of the built site, in a real browser: it answers 200 with a heading and no console error, it fits a
 * phone's width, its controls are big enough to tap, the header, footer and phone menu lead where they say, and the
 * style census (census.ts) finds no component drawn a new way (e2e/census.json may only shrink).
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Browser, BrowserContext, Page } from 'playwright-core'
import { devices } from 'playwright-core'
import { SITE } from '../src/lib/site.ts'
import { type Census, fold, measure, values } from './census.ts'
import { browser as chrome, open, origin, setup, site, teardown } from './harness.ts'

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

/** Scrolls through the page, so what reveals or loads on view has done so. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 800) {
      scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 30))
    }
    scrollTo(0, 0)
  })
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

describe('every page', () => {
  test('answers 200 with a heading, and logs no error', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const failures: string[] = []
    for (const path of pages()) {
      const { page, errors } = await open(ctx, path)
      await page.waitForLoadState('networkidle')
      if ((await page.locator('h1').count()) === 0) failures.push(`${path}: no h1`)
      for (const e of errors) failures.push(`${path}: ${e}`)
      await page.close()
    }
    expect(failures).toEqual([])
    expect((await fetch(`${origin}/no-such-page`)).status).toBe(404)
    await ctx.close()
  }, 180_000)

  test('on a phone: no sideways scrolling, and every control is big enough to tap', async () => {
    const ctx = await browser.newContext({ ...devices['Pixel 7'] })
    const failures: string[] = []
    for (const path of pages()) {
      const { page } = await open(ctx, path)
      await page.waitForLoadState('networkidle')
      await settle(page)
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      if (wide > 0) failures.push(`${path}: ${wide}px wider than the screen`)
      for (const t of await smallTargets(page)) failures.push(`${path}: ${t}`)
      await page.close()
    }
    expect(failures).toEqual([])
    await ctx.close()
  }, 180_000)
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

const CENSUS_FILE = join(site, 'e2e', 'census.json')

test('the style census: no component is drawn a new way (census.json may only shrink)', async () => {
  const folded: Record<string, Record<string, string>> = {}
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ])
    for (const colorScheme of ['light', 'dark'] as const) {
      const ctx = await browser.newContext({ viewport, colorScheme, reducedMotion: 'reduce' })
      for (const path of pages()) {
        const { page } = await open(ctx, path)
        await page.waitForLoadState('networkidle')
        await settle(page)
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
