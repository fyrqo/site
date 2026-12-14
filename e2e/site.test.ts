/**
 * End-to-end for www.fyrqo.com: global stores, persistence, cross-tab sync, docs and search,
 * in a real browser against the production build.
 */
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { Browser, BrowserContext, Page } from 'playwright-core'
import { chromium, devices } from 'playwright-core'
import { lighthouse } from '../src/generated/lighthouse.ts'
import { showcase } from '../src/generated/showcase.ts'
import { FYRQO_VERSION } from '../src/generated/version.ts'
import { FEATURES } from '../src/lib/showcase.ts'

/** The banner on a page of older docs. */
const OLDER_DOCS = '.pm-docs-main > .pm-alert'
/** The link to a page's source, only on the latest docs. */
const EDIT_LINK = 'a[href*="/edit/main/docs/guide/"]'

const site = join(import.meta.dir, '..')
// A port the OS has free (its ephemeral range): a random one in 4900-5199 sometimes hit 5060 or 5061, which Chrome
// refuses (ERR_UNSAFE_PORT), or one in use.
const port = (() => {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const free = probe.port
  probe.stop(true)
  return free
})()
const origin = `http://localhost:${port}`
let server: ReturnType<typeof Bun.spawn>
let browser: Browser

beforeAll(async () => {
  const build = Bun.spawnSync(['bun', 'run', 'build'], {
    cwd: site,
    stdout: 'pipe',
    stderr: 'pipe',
  })
  if (build.exitCode !== 0) throw new Error(build.stderr.toString() + build.stdout.toString())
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
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  })
}, 60_000)

afterAll(async () => {
  await browser?.close()
  server?.kill()
})

/** Opens a page and records console errors and uncaught exceptions. */
async function open(ctx: BrowserContext, path: string): Promise<{ page: Page; errors: string[] }> {
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(origin + path)
  return { page, errors }
}

test('every page renders without console errors', async () => {
  const ctx = await browser.newContext()
  for (const path of ['/', '/docs', '/docs/state-management', '/showcase', '/brand']) {
    const { page, errors } = await open(ctx, path)
    await page.waitForLoadState('networkidle')
    expect(await page.locator('h1').count()).toBeGreaterThan(0)
    expect(errors).toEqual([])
    await page.close()
  }
  const missing = await fetch(`${origin}/nope`)
  expect(missing.status).toBe(404)
  await ctx.close()
})

test('colour mode is the Prismora theme switch, saved and applied before first paint', async () => {
  const ctx = await browser.newContext({ colorScheme: 'light' })
  const { page, errors } = await open(ctx, '/')
  // <pm-theme-switch>: its radios are in its shadow root, once the Elements island has defined it.
  await page.click('[data-test="site-header"] pm-theme-switch input[value="dark"]')
  await page.waitForFunction(() => document.documentElement.dataset.mode === 'dark')
  // A second tab reads it before first paint (Prismora's no-flash script), and follows changes (ThemeController).
  const other = await open(ctx, '/docs')
  expect(await other.page.evaluate(() => document.documentElement.dataset.mode)).toBe('dark')
  // Reload: the inline head script applies it before any island loads.
  await page.reload({ waitUntil: 'commit' })
  await page.waitForSelector('h1')
  expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe('dark')
  await page.click('[data-test="site-header"] pm-theme-switch input[value="system"]')
  await other.page.waitForFunction(() => document.documentElement.dataset.mode === undefined)
  expect(errors).toEqual([])
  await ctx.close()
})

test('a colour mode and surface saved before Prismora are kept, applied before first paint', async () => {
  const ctx = await browser.newContext({ colorScheme: 'light' })
  // What the site's own store saved before it used Prismora's theme controller.
  await ctx.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem(
        'fyrqo:prefs',
        JSON.stringify({ v: 1, d: { mode: 'dark', surface: 'glass' } }),
      )
    }
  })
  const { page, errors } = await open(ctx, '/docs')
  await page.waitForSelector('h1')
  const root = () =>
    page.evaluate(() => ({
      mode: document.documentElement.dataset.mode,
      surface: document.documentElement.dataset.surface,
    }))
  expect(await root()).toEqual({ mode: 'dark', surface: 'glass' })
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('pm-theme'))) ?? '{}')).toEqual(
    {
      mode: 'dark',
      surface: 'glass',
    },
  )
  // A choice made since wins over the old one: it is carried over once.
  await page.click('[data-test="site-header"] pm-theme-switch input[value="light"]')
  await page.waitForFunction(() => document.documentElement.dataset.mode === 'light')
  await page.reload()
  await page.waitForSelector('h1')
  expect((await root()).mode).toBe('light')
  expect(errors).toEqual([])
  await ctx.close()
})

test('the cart syncs across tabs and survives a reload (IndexedDB)', async () => {
  const ctx = await browser.newContext()
  const a = await open(ctx, '/showcase')
  const b = await open(ctx, '/showcase')
  const badge = (p: Page) => p.locator('[data-test="cart-badge"] .pm-badge').textContent()
  await a.page.locator('#stores').scrollIntoViewIfNeeded()
  await b.page.locator('#stores').scrollIntoViewIfNeeded()
  await a.page.waitForFunction(
    () => !document.querySelector('[data-test="cart"]')?.textContent?.includes('Opening IndexedDB'),
  )
  await b.page.waitForFunction(
    () => !document.querySelector('[data-test="cart"]')?.textContent?.includes('Opening IndexedDB'),
  )
  await a.page.locator('[data-test="product"]', { hasText: 'Ember tee' }).locator('button').click()
  await a.page.locator('[data-test="product"]', { hasText: 'Spark mug' }).locator('button').click()
  await a.page.waitForFunction(
    () => document.querySelector('[data-test="cart-badge"] .pm-badge')?.textContent?.trim() === '2',
  )
  // Tab B was already open: it updates live.
  await b.page.waitForFunction(
    () => document.querySelector('[data-test="cart-badge"] .pm-badge')?.textContent?.trim() === '2',
  )
  expect((await b.page.locator('[data-test="cart"]').textContent())?.includes('Spark mug')).toBe(
    true,
  )
  // Reload B: the cart comes back from IndexedDB.
  await b.page.reload()
  await b.page.evaluate(() => document.querySelector('#stores')?.scrollIntoView())
  await b.page.waitForFunction(
    () => document.querySelector('[data-test="cart-badge"] .pm-badge')?.textContent?.trim() === '2',
  )
  expect((await badge(b.page))?.trim()).toBe('2')
  expect(
    await b.page.evaluate(() => document.querySelector('[data-test="cart"] footer')?.textContent),
  ).toContain('€38.00')
  expect([...a.errors, ...b.errors]).toEqual([])
  await ctx.close()
})

test('the showcase has every feature: live demos run, server answers come from the build', async () => {
  const ctx = await browser.newContext()
  const { page, errors } = await open(ctx, '/showcase')
  // Every feature of the catalogue is a card, or a line in its group's next-release list.
  const cards = await page.locator('[data-test="showcase-card"]').count()
  const next = await page.locator('[data-test="showcase-next"] li').count()
  expect(cards + next).toBe(FEATURES.length)
  // A recording is what the demo app's real handler answered when the site was built.
  const action = (await page.locator('#actions pm-code-block').first().textContent()) ?? ''
  expect(action).toContain('HTTP/1.1 303 See Other')
  expect(action).toContain('location: /posts/hello')
  // A live demo: a signal and a computed list in their own island.
  await page.locator('#signals').scrollIntoViewIfNeeded()
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((e) => e.name.includes('/Signals-')),
  )
  await page.waitForLoadState('networkidle')
  await page.fill('[data-test="signals-demo"] input', 'rust')
  await page.waitForFunction(() =>
    document.querySelector('[data-test="signals-demo"]')?.textContent?.includes('1 of 10 targets'),
  )
  expect(errors).toEqual([])
  await ctx.close()
})

test('todo filter lives in the URL; todos persist to localStorage', async () => {
  const ctx = await browser.newContext()
  const { page, errors } = await open(ctx, '/showcase')
  await page.evaluate(() => document.querySelector('[data-test="todo-demo"]')?.scrollIntoView())
  // Wait until the island's code has loaded and replaced the server HTML.
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((e) => e.name.includes('/Todos-')),
  )
  await page.waitForLoadState('networkidle')
  await page.fill('[data-test="todo-input"]', 'Write e2e tests')
  await page.press('[data-test="todo-input"]', 'Enter')
  await page.waitForFunction(() =>
    document.querySelector('[data-test="todo-list"]')?.textContent?.includes('Write e2e tests'),
  )
  await page.click('[data-test="todo-footer"] button:text-is("Done")')
  await page.waitForFunction(() => location.search === '?filter=done')
  expect(await page.locator('[data-test="todo-list"] li').count()).toBe(1)
  await page.reload()
  await page.evaluate(() => document.querySelector('[data-test="todo-demo"]')?.scrollIntoView())
  await page.waitForFunction(
    () =>
      document.querySelector('[data-test="todo-footer"] [aria-checked="true"]')?.textContent ===
      'Done',
  )
  await page.click('[data-test="todo-footer"] button:text-is("All")')
  await page.waitForFunction(() =>
    document.querySelector('[data-test="todo-list"]')?.textContent?.includes('Write e2e tests'),
  )
  expect(errors).toEqual([])
  await ctx.close()
})

test('docs render with a table of contents, and ⌘K search finds pages', async () => {
  const ctx = await browser.newContext()
  const { page, errors } = await open(ctx, '/docs/state-management')
  expect(await page.textContent('h1')).toBe('State management')
  expect(await page.locator('.pm-toc a').count()).toBeGreaterThan(1)
  // The contents follow the reading: the section scrolled to is the current one.
  await page.waitForFunction(() => !!customElements.get('pm-toc'))
  const second = page.locator('.pm-docs-toc .pm-toc a').nth(1)
  const id = ((await second.getAttribute('href')) ?? '').slice(1)
  await page.evaluate((id) => document.getElementById(id)?.scrollIntoView(), id)
  await page.waitForFunction(
    (id) =>
      document.querySelector(`.pm-docs-toc a[href="#${id}"]`)?.getAttribute('aria-current') ===
      'location',
    id,
  )
  await page.evaluate(() => scrollTo(0, 0))
  // The page list narrows as you type in its filter ("/" focuses it), and says how many are left.
  await page.waitForFunction(() => !!customElements.get('pm-nav-filter'))
  await page.locator('h1').click()
  await page.keyboard.press('/')
  await page.keyboard.type('persist')
  const visible = await page
    .locator('.pm-docs-nav .pm-nav a')
    .evaluateAll((as) => as.filter((a) => a.checkVisibility()).map((a) => a.textContent))
  expect(visible).toEqual(['Persistence & sync'])
  expect(await page.locator('.pm-docs-nav pm-nav-filter [part="status"]').textContent()).toMatch(
    /^1 of \d+ pages$/,
  )
  await page.keyboard.press('Escape')
  expect(await page.locator('.pm-docs-nav a[aria-current="page"]').textContent()).toBe(
    'State management',
  )
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((e) => e.name.includes('Search')),
  )
  await page.waitForTimeout(100)
  await page.keyboard.press('Control+k')
  // Prismora's command palette, loaded with the index on first open.
  await page.waitForSelector('pm-command dialog[open]')
  await page.keyboard.type('persist')
  const hit = page.locator('pm-command .pm-option[data-active]', { hasText: 'Persistence & sync' })
  await hit.waitFor()
  // A result reads like the old site's: section, title, description, with an icon at each end.
  expect(await hit.locator('.pm-command-group').textContent()).toBe('State')
  expect((await hit.locator('.pm-command-description').textContent())?.length).toBeGreaterThan(20)
  expect(await hit.locator('svg').count()).toBe(2)
  await page.keyboard.press('Enter')
  await page.waitForURL(`${origin}/docs/persistence`)
  await page.waitForFunction(
    () => document.querySelector('h1')?.textContent === 'Persistence & sync',
  )
  // The router took it: one document, no reload.
  expect(await page.evaluate(() => performance.getEntriesByType('navigation').length)).toBe(1)
  const index = (await (await fetch(`${origin}/search.json`)).json()) as { slug: string }[]
  expect(index.length).toBeGreaterThan(15)
  expect(errors).toEqual([])
  await ctx.close()
})

test('Prismora elements load only where a page has them, and keep working across client navigation', async () => {
  const ctx = await browser.newContext()
  const { page, errors } = await open(ctx, '/docs/signals')
  await page.waitForLoadState('networkidle')
  // A docs page has no tabs: their chunk is not loaded.
  expect(await page.evaluate(() => customElements.get('pm-tabs') === undefined)).toBe(true)
  /** Clicks a link to `path` and resolves once the router has finished rendering it. */
  const go = (path: string) =>
    page.evaluate(
      (p) =>
        new Promise<void>((resolve) => {
          document.addEventListener('fyrqo:navigate-end', () => resolve(), { once: true })
          const a = document.createElement('a')
          a.href = p
          document.body.append(a)
          a.click()
        }),
      path,
    )
  const tabs = page.locator('main pm-tabs')
  /** The home page's code tabs: tab `n` shows its panel, and only that one. */
  const switchTabs = async (n: number) => {
    await tabs.scrollIntoViewIfNeeded()
    await page.waitForFunction(() => customElements.get('pm-tabs') !== undefined)
    await tabs.locator('pm-tab').nth(n).click()
    // Its panels are hidden="until-found" (find-in-page still reaches them), so the attribute says which shows.
    await page.waitForFunction((n) => {
      const panels = [...document.querySelectorAll('main pm-tabs > pm-tab-panel')]
      return panels.length === 4 && panels.every((p, i) => p.hasAttribute('hidden') === (i !== n))
    }, n)
  }
  await go('/')
  await switchTabs(1)
  // The same page again, then away and back: the element the router keeps or brings back still works.
  await go('/')
  await switchTabs(2)
  await switchTabs(0)
  await go('/docs')
  await go('/')
  await switchTabs(3)
  expect(await page.evaluate(() => performance.getEntriesByType('navigation').length)).toBe(1)
  expect(errors).toEqual([])
  await ctx.close()
})

test('home: its facts come from their sources, the rendering visual stays beside its text, a card has one link', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page, errors } = await open(ctx, '/')
  // The announcement is the installed release, linked to its notes.
  const announce = page.locator('.pm-announce')
  expect((await announce.textContent())?.trim()).toStartWith(FYRQO_VERSION)
  expect(await announce.getAttribute('href')).toEndWith(`/releases/tag/fyrqo%40${FYRQO_VERSION}`)
  // One Lighthouse ring per category CI asserts, at the minimum it asserts.
  expect(await page.locator('.pm-score-value').allTextContents()).toEqual(
    lighthouse.categories.map((c) => String(c.min)),
  )
  // Every feature listed as on main links to a card of the showcase that says so.
  const next = await page
    .locator('[data-test="home-next"] a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))
  expect(next.length).toBe(FEATURES.filter((f) => showcase[f.id]?.released === false).length)
  // A visual is never wider than half the content, and sits beside its text.
  const box = await page.evaluate(() => {
    const r = (s: string) => document.querySelector(s)?.getBoundingClientRect()
    const split = r('.pm-site-split')
    const visual = r('.pm-site-split-visual')
    const copy = r('.pm-site-split-copy')
    return split && visual && copy
      ? { half: visual.width <= split.width / 2 + 1, beside: visual.left > copy.right }
      : null
  })
  expect(box).toEqual({ half: true, beside: true })
  // Runtime and host cards: one link each, their title.
  const links = await page.evaluate(() =>
    [...document.querySelectorAll('.pm-card:has(.pm-card-link)')].map(
      (c) => c.querySelectorAll('a').length,
    ),
  )
  expect(links.length).toBeGreaterThan(0)
  expect(links.every((n) => n === 1)).toBe(true)
  expect(errors).toEqual([])
  await ctx.close()
})

test('the header controls share one height, and the home code tabs are centred', async () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const ctx = await browser.newContext({ viewport })
    const { page, errors } = await open(ctx, '/')
    // On a wide screen the theme switch is in the header, defined by the Elements island (its radios are in its shadow
    // root); on a phone it waits in the closed menu, and the header holds only search and the menu button.
    if (viewport.width > 1000) {
      await page
        .locator('[data-test="site-header"] pm-theme-switch input')
        .first()
        .waitFor({ state: 'attached' })
    }
    const heights = await page.evaluate(() =>
      [
        '.pm-search-trigger',
        '[data-test="site-header"] pm-theme-switch.pm-site-wide',
        '[data-test="site-header"] .pm-site-actions > .pm-button.pm-site-wide',
        '[data-test="site-header"] .pm-site-menu',
      ]
        .map((sel) => document.querySelector<HTMLElement>(sel))
        .filter((el) => el !== null && el.getBoundingClientRect().width > 0)
        .map((el) => Math.round(el?.getBoundingClientRect().height ?? 0)),
    )
    expect(heights.length).toBeGreaterThan(0)
    expect(new Set(heights).size).toBe(1)
    if (viewport.width > 1000) {
      const tabs = page.locator('main pm-tabs')
      await tabs.scrollIntoViewIfNeeded()
      await page.waitForFunction(() => customElements.get('pm-tabs') !== undefined)
      const offset = await tabs.evaluate((t) => {
        const list = t.shadowRoot?.querySelector('[role="tablist"]')
        const tab = t.getBoundingClientRect()
        const row = [...t.querySelectorAll('pm-tab')].map((x) => x.getBoundingClientRect())
        const first = row[0]
        const last = row[row.length - 1]
        if (!list || !first || !last) return Number.NaN
        return Math.abs(first.left - tab.left - (tab.right - last.right))
      })
      expect(offset).toBeLessThan(4)
    }
    expect(errors).toEqual([])
    await ctx.close()
  }
})

test('code blocks switch between TSX and JSX, site-wide and before first paint', async () => {
  const ctx = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] })
  const { page, errors } = await open(ctx, '/docs/error-handling')
  await page.waitForLoadState('networkidle')
  await page.waitForFunction(() => customElements.get('pm-code-block') !== undefined)
  const block = page.locator('pm-code-block[sync="code-lang"]').first()
  const pressed = () =>
    block.evaluate((b) =>
      [...(b.shadowRoot?.querySelectorAll('[part="switch"] button') ?? [])].map(
        (x) => `${x.textContent}:${x.getAttribute('aria-pressed')}`,
      ),
    )
  expect(await pressed()).toEqual(['TSX:true', 'JSX:false'])
  await block.locator('[part="switch"] button:text-is("JSX")').click()
  expect(await pressed()).toEqual(['TSX:false', 'JSX:true'])
  // Every block on the page follows, and the choice is saved for the next pages.
  await page.waitForFunction(() =>
    [...document.querySelectorAll('pm-code-block[sync="code-lang"]')].every(
      (b) => b.getAttribute('variant') === 'js',
    ),
  )
  expect(
    JSON.parse((await page.evaluate(() => localStorage.getItem('pm-code-variants'))) ?? '{}'),
  ).toEqual({ 'code-lang': 'js' })
  await block.locator('[part="copy"]').click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('function ErrorPage({ status, message, stack })')
  expect(copied).not.toContain('ErrorProps')
  // Another page: the head script shows the JSX before any element is defined.
  await page.route(/\.js$/, (route) =>
    route.request().resourceType() === 'script' ? route.abort() : route.continue(),
  )
  await page.goto(`${origin}/docs/islands`)
  await page.waitForSelector('pm-code-block[sync="code-lang"]', { state: 'attached' })
  expect(await page.evaluate(() => document.getElementById('pm-code-variants') !== null)).toBe(true)
  const shown = await page.evaluate(() => {
    const b = document.querySelector('pm-code-block[sync="code-lang"]')
    return [...(b?.querySelectorAll(':scope > pre') ?? [])]
      .filter((p) => getComputedStyle(p).display !== 'none')
      .map((p) => p.getAttribute('data-variant'))
  })
  expect(shown).toEqual(['js'])
  expect(errors.filter((e) => !e.includes('ERR_FAILED'))).toEqual([])
  await ctx.close()
})

test('docs versions: the picker opens the same page in an older version, which says so and links back', async () => {
  const ctx = await browser.newContext()
  const { page, errors } = await open(ctx, '/docs/signals')
  await page.waitForLoadState('networkidle')
  const picker = page.locator('.pm-docs-nav [data-test="docs-version"]')
  // Prismora's combobox over one link per version: the current one is its value, typing narrows the list.
  await page.waitForFunction(() => !!customElements.get('pm-combobox'))
  const field = picker.locator('input')
  expect(await field.inputValue()).toMatch(/^Fyrqo \d+\.\d+$/)
  const older = picker.locator(':scope > a:not([aria-current])').first()
  const href = (await older.getAttribute('href')) ?? ''
  const minor = (await older.textContent())?.replace('Fyrqo ', '') ?? ''
  expect(href).toMatch(/^\/docs\/v\d+\.\d+\/signals$/)
  await field.click()
  await field.fill(minor)
  await picker.locator('[role="option"]', { hasText: `Fyrqo ${minor}` }).click()
  await page.waitForURL(origin + href)
  await page.waitForSelector(OLDER_DOCS)
  expect(await page.textContent('h1')).toBe('Signals')
  expect(await page.locator(OLDER_DOCS).textContent()).toContain('These are the docs for Fyrqo')
  expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex')
  // The sidebar and previous / next stay inside the version.
  const prefix = href.replace(/signals$/, '')
  const links = await page
    .locator('.pm-docs-nav .pm-nav a, .pm-pager a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))
  expect(links.length).toBeGreaterThan(10)
  expect(links.filter((l) => !l.startsWith(prefix))).toEqual([])
  expect(await page.locator(EDIT_LINK).count()).toBe(0)
  // The banner leads back to the same page in the latest docs.
  await page.click(`${OLDER_DOCS} a`)
  await page.waitForURL(`${origin}/docs/signals`)
  // The edit link is on the latest docs only (the +loading skeleton has neither it nor the banner).
  await page.waitForSelector(EDIT_LINK)
  expect(await page.locator(OLDER_DOCS).count()).toBe(0)
  expect(await page.locator('meta[name="robots"]').count()).toBe(0)
  expect(errors).toEqual([])
  await ctx.close()
})

/* ------------------------------------------------------------ client navigation */

const islandLoaded = (page: Page, name: string) =>
  page.waitForFunction(
    (n) => performance.getEntriesByType('resource').some((e) => e.name.includes(`/${n}-`)),
    name,
  )

test('client navigation updates the page in place, keeping islands, stores and layout state', async () => {
  const ctx = await browser.newContext()
  const { page, errors } = await open(ctx, '/docs')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => {
    ;(window as unknown as { marker: number }).marker = 1
    const s = document.querySelector('.pm-docs-nav') as HTMLElement & { tag?: string }
    s.scrollTop = 120
    s.tag = 'same node'
  })
  await page.click('.pm-docs-nav a[href="/docs/signals"]')
  await page.waitForFunction(() => document.title.startsWith('Signals'))
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1)
  const sidebar = await page.evaluate(() => {
    const s = document.querySelector('.pm-docs-nav') as HTMLElement & { tag?: string }
    return [s.tag, s.scrollTop]
  })
  expect(sidebar).toEqual(['same node', 120])
  expect(await page.locator('.pm-docs-nav [aria-current="page"]').textContent()).toBe('Signals')
  expect(await page.locator('meta[name="description"]').getAttribute('content')).toContain('signal')
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('H1')
  // A store-backed island elsewhere on the site keeps working after client navigation.
  await page.click('header a[href="/showcase"]')
  await page.waitForFunction(() => location.pathname === '/showcase')
  await page.locator('#stores').scrollIntoViewIfNeeded()
  await page.waitForFunction(
    () => !document.querySelector('[data-test="cart"]')?.textContent?.includes('Opening'),
  )
  await page.locator('[data-test="product"] button').first().click()
  await page.waitForFunction(
    () => document.querySelector('[data-test="cart-badge"] .pm-badge')?.textContent?.trim() === '1',
  )
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1)
  // Unknown URLs render the 404 page in place.
  await page.evaluate(() => {
    const a = document.createElement('a')
    a.href = '/no-such-page'
    a.textContent = 'missing'
    document.querySelector('main')?.append(a)
    a.click()
  })
  await page.waitForFunction(
    () => document.querySelector('h1')?.textContent === 'This spark went out.',
  )
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1)
  // The browser logs the 404 response itself; nothing else may fail.
  expect(errors.filter((e) => !e.includes('status of 404'))).toEqual([])
  await ctx.close()
})

test('navigation state: slow guard shows the overlay, a dismissed guard cancels', async () => {
  // No service worker: once it controls the page, requests go through it and the slow network emulated below
  // (on the page's target only) no longer applies, so the docs skeleton would sometimes never show.
  const ctx = await browser.newContext({ serviceWorkers: 'block' })
  const { page, errors } = await open(ctx, '/showcase')
  await page.locator('#navigation').scrollIntoViewIfNeeded()
  await islandLoaded(page, 'NavLab')
  await page.waitForTimeout(200)
  await page.check('[data-test="nav-check"] input')
  await page.click('[data-test="nav-lab-links"] a[href="/docs/navigation"]')
  await page.waitForFunction(() => document.documentElement.dataset.nav === 'loading')
  expect(await page.textContent('[data-test="nav-state"]')).toBe('loading')
  expect(await page.locator('[data-test="nav-readout"] dd').nth(1).textContent()).toBe(
    '/docs/navigation',
  )
  await page.waitForFunction(
    () => location.pathname === '/docs/navigation' && !document.documentElement.dataset.nav,
  )
  // The lab left the page: its guards went with it.
  expect(
    await page.evaluate(
      () =>
        (globalThis as unknown as Record<symbol, { before: Set<unknown> }>)[
          Symbol.for('fyrqo.navigation')
        ]?.before.size,
    ),
  ).toBe(0)
  // Within docs, the +loading skeleton stands in while the next article loads.
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 800,
    downloadThroughput: 500_000,
    uploadThroughput: 500_000,
  })
  await page.click('.pm-docs-nav a[href="/docs/islands"]')
  await page.waitForSelector('fyrqo-outlet[data-loading] [data-test="docs-skeleton"]')
  await page.waitForFunction(
    () =>
      location.pathname === '/docs/islands' &&
      !document.querySelector('[data-test="docs-skeleton"]'),
  )
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  })
  // Unsaved draft: dismissing the confirm keeps the page and the text.
  await page.click('header a[href="/showcase"]')
  await page.waitForFunction(() => location.pathname === '/showcase')
  await page.locator('#navigation').scrollIntoViewIfNeeded()
  await islandLoaded(page, 'NavLab')
  await page.waitForTimeout(200)
  await page.fill('#nav-draft', 'keep me')
  page.once('dialog', (d) => d.dismiss())
  await page.click('[data-test="nav-lab-links"] a[href="/brand"]')
  await page.waitForFunction(
    () => document.querySelector('[data-test="nav-state"]')?.textContent === 'idle',
  )
  expect(new URL(page.url()).pathname).toBe('/showcase')
  expect(await page.inputValue('#nav-draft')).toBe('keep me')
  expect(errors).toEqual([])
  await ctx.close()
})

for (const device of ['Pixel 7', 'iPhone 15'] as const) {
  test(`mobile (${device}): back walks through pages and closes the menu first`, async () => {
    const ctx = await browser.newContext({ ...devices[device] })
    const { page, errors } = await open(ctx, '/')
    page.setDefaultTimeout(8000)
    await page.waitForLoadState('networkidle')
    /** Clicks a link to `path` and resolves once the router has finished rendering it. */
    const go = (path: string) =>
      page.evaluate(
        (p) =>
          new Promise<void>((resolve) => {
            document.addEventListener('fyrqo:navigate-end', () => resolve(), { once: true })
            const a = document.createElement('a')
            a.href = p
            document.body.append(a)
            a.click()
          }),
        path,
      )
    await go('/docs')
    await go('/docs/signals')
    await page.evaluate(() => scrollTo({ top: 700, behavior: 'instant' }))
    await go('/showcase')
    // Open the mobile menu, then press back: the menu closes, the page stays.
    await page.click('[popovertarget="site-menu"]')
    await page.waitForFunction(
      () => (history.state as { fyrqoLayer?: number } | null)?.fyrqoLayer === 1,
    )
    await page.goBack()
    await page.waitForFunction(
      () => !document.querySelector('#site-menu')?.matches(':popover-open'),
    )
    expect(new URL(page.url()).pathname).toBe('/showcase')
    // Back again: the previous page, at the scroll position it had.
    await page.goBack()
    await page.waitForFunction(
      () => location.pathname === '/docs/signals' && document.title.startsWith('Signals'),
    )
    // …at the scroll position it had.
    await page.waitForFunction(() => scrollY > 500)
    await page.goBack()
    await page.waitForFunction(
      () => location.pathname === '/docs' && document.title.startsWith('Introduction'),
    )
    await page.goBack()
    await page.waitForFunction(() => location.pathname === '/')
    // Forward works too, and it's all one document: no reloads happened.
    await page.goForward()
    await page.waitForFunction(() => location.pathname === '/docs')
    expect(await page.evaluate(() => performance.getEntriesByType('navigation').length)).toBe(1)
    expect(errors).toEqual([])
    await ctx.close()
  })
}
