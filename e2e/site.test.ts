/**
 * End-to-end for www.fyrqo.com: docs and search, colour modes, the home page and client navigation, in a real
 * browser against the production build. The playground has its own file (playground.test.ts).
 */
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Browser } from 'playwright-core'
import { devices } from 'playwright-core'
import { lighthouse } from '../src/generated/lighthouse.ts'
import { FYRQO_VERSION } from '../src/generated/version.ts'
import { DEFAULT_HOST } from '../src/lib/hosts.ts'
import { SITE } from '../src/lib/site.ts'
import { browser as chrome, open, origin, setup, shows, site, teardown } from './harness.ts'

/** The banner on a page of older docs. */
const OLDER_DOCS = '.pm-docs-main > [data-older-docs] > .pm-alert'
/** The link to a page's source, only on the latest docs. */
const EDIT_LINK = 'a[href*="/edit/main/docs/guide/"]'

let browser: Browser

beforeAll(async () => {
  await setup()
  browser = chrome()
}, 120_000)

afterAll(teardown)

test('an unknown URL answers 404', async () => {
  // Every page answering 200, without errors, is pages.test.ts.
  expect((await fetch(`${origin}/nope`)).status).toBe(404)
})

test('production limits inline styling to attributes and disables unused hardware access', () => {
  const headers = readFileSync(join(site, 'dist/static/_headers'), 'utf8')
  const style = /(?:^|; )style-src ([^;\n]+)/m.exec(headers)?.[1]
  expect(style).toContain("'self'")
  expect(style).not.toContain("'unsafe-inline'")
  expect(headers).toContain("style-src-attr 'unsafe-inline'")
  for (const name of ['camera', 'microphone', 'geolocation'])
    expect(headers).toMatch(new RegExp(`Permissions-Policy: .*${name}=\\(\\)`, 'i'))
})

test('the API index links to small searchable pages and old signature fragments still resolve', async () => {
  const ctx = await browser.newContext()
  const { page, errors } = await open(ctx, '/docs/api')
  expect(await page.locator('pm-code-block').count()).toBe(0)
  expect(await page.locator('[data-api-index] #batch').getAttribute('href')).toBe(
    '/docs/api/fyrqo#batch',
  )
  await page.locator('[data-api-index] #fyrqostore').click()
  await page.waitForURL(`${origin}/docs/api/fyrqo/store`)
  // A view transition publishes its URL before the browser swaps the document.
  await page.getByRole('heading', { name: 'fyrqo/store', exact: true, level: 1 }).waitFor()
  expect(await page.locator('h1').textContent()).toBe('fyrqo/store')
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe(
    `${SITE}/docs/api/fyrqo/store`,
  )
  expect(await page.locator('h3#batch').count()).toBe(0)
  expect(await page.locator('.pm-docs-nav a[aria-current="page"]').getAttribute('href')).toBe(
    '/docs/api',
  )
  const markdown = '/docs/api/fyrqo/store.md'
  expect(await page.locator('link[type="text/markdown"]').getAttribute('href')).toBe(markdown)
  expect(await (await fetch(origin + markdown)).text()).toContain('defineStore')
  expect(await (await fetch(`${origin}/llms.txt`)).text()).toContain(markdown)
  const index: unknown = await (await fetch(`${origin}/search.json`)).json()
  expect(index).toContainEqual(
    expect.objectContaining({
      url: '/docs/api/fyrqo/store',
      headings: expect.arrayContaining(['defineStore']),
    }),
  )
  await page.goto(`${origin}/docs/api#batch`, { waitUntil: 'commit' })
  await page.waitForURL(`${origin}/docs/api/fyrqo#batch`)
  await page.locator('h3#batch').waitFor()
  expect(errors).toEqual([])
  await ctx.close()
})

test('on a phone the docs menu leaves the article clear and wide code and tables scroll by key', async () => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 720 } })
  const { page, errors } = await open(ctx, '/docs/config')
  const menu = page.locator('.pm-docs-open')
  await menu.click()
  await page.locator('#docs-menu:popover-open').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('#docs-menu:popover-open').waitFor({ state: 'hidden' })
  for (const selector of ['pm-code-block > pre:visible', '.pm-table']) {
    const scroll = page.locator(selector).first()
    await scroll.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
    await scroll.focus()
    expect(await scroll.getAttribute('tabindex')).toBe('0')
    expect(await scroll.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => (document.activeElement?.scrollLeft ?? 0) > 0)
    expect(await menu.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0)
  }
  expect(errors).toEqual([])
  await ctx.close()
})

test('the search name includes the visible shortcut and its mobile icon retains the label', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page } = await open(ctx, '/docs')
  const key = await page.locator('.pm-search-trigger kbd span:visible').innerText()
  expect(
    await page.getByRole('button', { name: `Search docs ${key}`, exact: true }).isVisible(),
  ).toBe(true)
  await page.setViewportSize({ width: 320, height: 720 })
  expect(await page.getByRole('button', { name: 'Search docs', exact: true }).isVisible()).toBe(
    true,
  )
  await ctx.close()
})

test('colour mode is the Prismora theme switch, saved and applied before first paint', async () => {
  const ctx = await browser.newContext({ colorScheme: 'light' })
  const { page, errors } = await open(ctx, '/')
  // <pm-theme-switch>: its radios are in its shadow root, once Fyrqo has defined it.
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

test("home: the hosts show the chosen one's config line and command, with no script", async () => {
  const ctx = await browser.newContext({ javaScriptEnabled: false })
  const { page } = await open(ctx, '/')
  const shown = () => page.locator('fieldset.pm-choice-grid > div:visible')
  expect(await shown().count()).toBe(1)
  expect(await shown().textContent()).toContain(`adapter: ${DEFAULT_HOST}Adapter()`)
  await page.locator('fieldset.pm-choice-grid input[value="node"]').check()
  expect(await shown().count()).toBe(1)
  expect(await shown().textContent()).toContain('adapter: nodeAdapter()')
  expect((await shown().locator('pm-code-block[prompt]').textContent())?.trim()).toBe(
    'fyrqo build && node dist/node/index.js',
  )
  await ctx.close()
})

test('the page for AI is in the menu, and every address on it answers', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const { page, errors } = await open(ctx, '/')
  await page.click('.pm-site-nav a[href="/ai"]')
  await page.waitForFunction(() => location.pathname === '/ai')
  expect(await page.locator('.pm-site-nav [aria-current="page"]').textContent()).toBe('For AI')
  const own = await page
    .locator('main .pm-card-link')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''))
  expect(own.length).toBeGreaterThan(3)
  for (const href of own.filter((h) => h.startsWith('/')))
    expect({
      href,
      status: (await page.request.get(new URL(href, page.url()).href)).status(),
    }).toEqual({ href, status: 200 })
  // The setting to copy is the one that a new app has, and its block names the file.
  const code = page.locator('pm-code-block[language="json"]')
  await code.scrollIntoViewIfNeeded()
  await page.waitForFunction(() =>
    document
      .querySelector('pm-code-block[language="json"]')
      ?.shadowRoot?.textContent?.includes('.mcp.json'),
  )
  expect(JSON.parse((await code.textContent()) ?? '').mcpServers.fyrqo.command).toBe('bunx')
  expect(errors).toEqual([])
  await ctx.close()
})

test('scrolling partway into a section keeps text and controls opaque', async () => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'no-preference',
  })
  try {
    for (const [path, targets] of Object.entries({
      '/': ['pm-tabs', 'article.pm-feature', '.pm-score', '.spark-demo'],
      '/brand': ['li:has(.brand-swatch)', 'li:has(a[download])'],
    })) {
      const { page, errors } = await open(ctx, path)
      for (const target of targets) {
        const opacity = await page
          .locator(target)
          .first()
          .evaluate(async (card) => {
            // A scroll timeline can stay on an intermediate frame indefinitely.
            const box = card.getBoundingClientRect()
            scrollBy({ top: box.top - innerHeight + box.height / 5, behavior: 'instant' })
            await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
            return getComputedStyle(card).opacity
          })
        expect({ target, opacity }).toEqual({ target, opacity: '1' })
      }
      expect(errors).toEqual([])
      await page.close()
    }
  } finally {
    await ctx.close()
  }
})

test('home illustrations pause off screen and respect reduced motion on return', async () => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'no-preference',
  })
  try {
    const { page, errors } = await open(ctx, '/')
    const heroState = (state: AnimationPlayState) =>
      page.waitForFunction((expected) => {
        const motion = document.querySelector('.hero-art')?.getAnimations({ subtree: true })
        return motion?.length && motion.every((a) => a.playState === expected)
      }, state)
    await heroState('running')
    const diagram = page.locator('.islands-diagram')
    // Compare layout height independently of any transform on the artwork.
    const height = () => diagram.evaluate((e) => Number.parseFloat(getComputedStyle(e).height))
    const before = await height()
    expect(before).toBeGreaterThan(0)
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
    await heroState('paused')
    expect(await diagram.evaluate((e) => getComputedStyle(e).contentVisibility)).toBe('auto')
    await diagram.scrollIntoViewIfNeeded()
    expect(await height()).toBeCloseTo(before, 1)
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await heroState('running')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForFunction(
      () => !document.querySelector('.hero-art')?.getAnimations({ subtree: true }).length,
    )
    expect(errors).toEqual([])
  } finally {
    await ctx.close()
  }
})

test('home: the demo islands share the store, and the wire beats on each change', async () => {
  const ctx = await browser.newContext()
  const { page, errors } = await open(ctx, '/#demo')
  const count = page.locator('.spark-demo output')
  // Zero is already in the server HTML. Only a changed count proves the meter has hydrated.
  const press = async (name: 'Ignite' | 'Reset', expected: string) => {
    await page.getByRole('button', { name }).click()
    await page.waitForFunction(
      (value) => document.querySelector('.spark-demo output')?.textContent === value,
      expected,
    )
    return count.getAttribute('data-beat')
  }
  const first = await press('Ignite', '1')
  expect(first).toMatch(/^[01]$/)
  const reset = await press('Reset', '0')
  expect(reset).toBe(first === '1' ? '0' : '1')
  expect(await press('Ignite', '1')).toBe(first)
  // Another tab sees the same store.
  const other = await open(ctx, '/#demo')
  await other.page.waitForFunction(
    () => document.querySelector('.spark-demo output')?.textContent === '1',
  )
  expect([...errors, ...other.errors]).toEqual([])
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
  // The page list narrows as you type in its filter, and says how many are left ("/" is the site's search, so the
  // filter has no shortcut of its own).
  await page.waitForFunction(() => !!customElements.get('pm-nav-filter'))
  await page.locator('.pm-docs-nav pm-nav-filter').locator('input').click()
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
  const search = page.locator('pm-command dialog[open] input')
  for (const [query, title] of [
    ['css.split', 'Styling'],
    ['server.reserve', 'Containers & Kubernetes'],
    ['MCP', 'Coding assistants'],
    ['named apps', 'APIs and services'],
    ['i18n', 'Translation (i18n)'],
    ['island lifecycle', 'Islands'],
    ['compression', 'Caching & compression'],
  ] as const) {
    await search.fill(query)
    await page.locator('pm-command .pm-option[data-active]', { hasText: title }).waitFor()
  }
  await search.fill('persist')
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
  // Track live registrations. The observer outlives an offscreen element when the reader leaves a long page.
  await ctx.addInitScript(() => {
    const watching = new Set<Set<Element>>()
    window.IntersectionObserver = class extends IntersectionObserver {
      readonly tags = new Set<Element>()
      override observe(el: Element) {
        if (el.localName.startsWith('pm-')) {
          this.tags.add(el)
          watching.add(this.tags)
        }
        super.observe(el)
      }
      override unobserve(el: Element) {
        this.tags.delete(el)
        super.unobserve(el)
      }
      override disconnect() {
        this.tags.clear()
        watching.delete(this.tags)
        super.disconnect()
      }
    }
    Object.defineProperty(window, 'detachedTags', {
      get: () =>
        [...watching].flatMap((tags) =>
          [...tags].filter((el) => !el.isConnected).map((el) => el.localName),
        ),
    })
  })
  const { page, errors } = await open(ctx, '/docs/signals')
  await page.waitForLoadState('networkidle')
  // Neither the home tabs nor the playground file controls belong on a docs page.
  expect(
    await page.evaluate(() =>
      ['pm-tabs', 'pm-tree', 'pm-context-menu', 'pm-menu'].filter((tag) => customElements.get(tag)),
    ),
  ).toEqual([])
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
  expect(await page.evaluate(() => 'detachedTags' in window && window.detachedTags)).toEqual([])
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
  expect((await announce.textContent())?.trim()).toStartWith(`v${FYRQO_VERSION}`)
  expect(await announce.getAttribute('href')).toEndWith(`/releases/tag/fyrqo%40${FYRQO_VERSION}`)
  // One Lighthouse ring per category, at what CI asks of this page.
  expect(await page.locator('.pm-score-value').allTextContents()).toEqual(
    lighthouse.home.map((c) => String(c.min)),
  )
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

test('the header keeps the menu until the brand, navigation and actions fit', async () => {
  for (const hasTouch of [false, true]) {
    const ctx = await browser.newContext({ hasTouch, viewport: { width: 768, height: 950 } })
    const { page, errors } = await open(ctx, '/')
    try {
      await page.evaluate(() => document.fonts.ready)
      const header = page.locator('[data-test="site-header"]')
      for (const width of [768, 780, 840, 895, 896, 920, 959, 960, 1024, 1200]) {
        await page.setViewportSize({ width, height: 950 })
        const fits = await header.evaluate((el) => {
          // A flex item can shrink while the version badge still paints over Docs.
          const items = [
            ...el.querySelectorAll('.pm-brand .pm-badge, .pm-site-nav a, .pm-site-actions'),
          ]
            .map((child) => child.getBoundingClientRect())
            .filter((box) => box.width)
          return (
            el.scrollWidth <= el.clientWidth &&
            items.every((box, i) => (items[i - 1]?.right ?? 0) <= box.left + 0.5)
          )
        })
        expect(fits, String(width)).toBe(true)
        expect(await header.locator('nav').isVisible()).toBe(
          !(await header.locator('.pm-site-menu').isVisible()),
        )
      }
      await page.setViewportSize({ width: 840, height: 950 })
      const menu = header.locator('.pm-site-menu')
      if (hasTouch) await menu.tap()
      else {
        await menu.focus()
        await page.keyboard.press('Enter')
      }
      await page.locator('#site-menu nav').waitFor()
      await page.keyboard.press('Escape')
      expect(errors).toEqual([])
    } finally {
      await ctx.close()
    }
  }
})

test('the search shortcut and theme controls paint in place before islands load', async () => {
  for (const platform of ['MacIntel', 'Linux x86_64']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 850 } })
    const scripts = Promise.withResolvers<void>()
    try {
      await ctx.addInitScript((name) => {
        Object.defineProperty(navigator, 'platform', { value: name })
        localStorage.setItem('pm-theme', JSON.stringify({ mode: 'dark' }))
      }, platform)
      const page = await ctx.newPage()
      await page.route('**/*', async (route) => {
        if (route.request().resourceType() === 'script') await scripts.promise
        await route.continue()
      })
      await page.goto(origin, { waitUntil: 'commit' })
      const header = page.locator('[data-test="site-header"]')
      const controls = header.locator('.pm-site-nav, .pm-search-trigger, pm-theme-switch')
      const snapshot = () =>
        controls.evaluateAll((elements) =>
          elements.flatMap((element) => {
            const { left, top, width, height } = element.getBoundingClientRect()
            return [left, top, width, height]
          }),
        )
      await header.waitFor()
      await page.evaluate(() => document.fonts.ready.then(() => {}))
      const shortcut = header.locator('kbd')
      const key = platform === 'MacIntel' ? '⌘K' : 'Ctrl K'
      expect(await shortcut.locator('span:visible').textContent()).toBe(key)
      const theme = header.locator('pm-theme-switch')
      expect(await theme.locator('svg:visible').count()).toBe(3)
      const original = await shortcut.elementHandle()
      const before = await snapshot()
      scripts.resolve()
      await theme.locator('input[value="dark"]:checked').waitFor({ state: 'attached' })
      expect(await original.evaluate((node) => node.isConnected)).toBe(true)
      expect(await shortcut.locator('span:visible').textContent()).toBe(key)
      const after = await snapshot()
      expect(after.length).toBe(before.length)
      for (const [index, value] of before.entries())
        expect(Math.abs(value - (after[index] ?? NaN))).toBeLessThan(0.6)
    } finally {
      scripts.resolve()
      await ctx.close()
    }
  }
})

test('the header controls share one height, and the home code tabs are centred', async () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const ctx = await browser.newContext({ viewport })
    const { page, errors } = await open(ctx, '/')
    // On a wide screen the theme switch is in the header, defined by Fyrqo (its radios are in its shadow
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
  // Every block on the page follows (one far below when a reader comes near it and it is drawn), and the choice is
  // saved for the next pages.
  const followers = await page.locator('pm-code-block[sync="code-lang"]').all()
  expect(followers.length).toBeGreaterThan(1)
  for (const follower of followers) {
    await follower.scrollIntoViewIfNeeded()
    await page.waitForFunction(
      (b) =>
        b?.getAttribute('variant') === 'js' &&
        [...b.querySelectorAll(':scope > pre')].every(
          (pre) => pre.checkVisibility() === (pre.getAttribute('data-variant') === 'js'),
        ),
      await follower.elementHandle(),
    )
  }
  expect(
    JSON.parse((await page.evaluate(() => localStorage.getItem('pm-code-variants'))) ?? '{}'),
  ).toEqual({ 'code-lang': 'js' })
  await block.locator('[part="copy"]').click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('export default function ErrorPage({ status, message, stack')
  expect(copied).not.toContain('ErrorProps')
  expect(errors).toEqual([])
  // Only the saved preference should follow us. A PWA worker can serve a cached module past a request route.
  const cold = await browser.newContext({
    storageState: await ctx.storageState(),
    serviceWorkers: 'block',
  })
  await ctx.close()
  const denied = new Set<string>()
  await cold.route('**/*', (route) => {
    if (route.request().resourceType() !== 'script') return route.continue()
    denied.add(route.request().url())
    return route.abort()
  })
  const { page: firstPaint, errors: blocked } = await open(cold, '/docs/islands')
  await firstPaint.waitForSelector('pm-code-block[sync="code-lang"]', { state: 'attached' })
  expect(await firstPaint.evaluate(() => customElements.get('pm-code-block') === undefined)).toBe(
    true,
  )
  const shown = await firstPaint.evaluate(() => {
    const b = document.querySelector('pm-code-block[sync="code-lang"]')
    return [...(b?.querySelectorAll(':scope > pre') ?? [])]
      .filter((p) => getComputedStyle(p).display !== 'none')
      .map((p) => p.getAttribute('data-variant'))
  })
  expect(shown).toEqual(['js'])
  const expected = (message: string) => {
    const prefix = 'TypeError: Failed to fetch dynamically imported module: '
    return (
      message.includes('ERR_FAILED') ||
      (message.startsWith(prefix) && denied.has(message.slice(prefix.length)))
    )
  }
  expect(denied.size).toBeGreaterThan(0)
  expect(blocked.filter((message) => !expected(message))).toEqual([])
  await cold.close()
})

test('docs versions: the picker opens the same page in an older version, which says so and links back', async () => {
  const ctx = await browser.newContext()
  const { page, errors } = await open(ctx, '/docs/signals')
  await page.waitForLoadState('networkidle')
  const picker = page.locator('.pm-docs-nav [data-test="docs-version"]')
  // Prismora's combobox over one link per version: the current one is its value, typing narrows the list.
  await page.waitForFunction(() => !!customElements.get('pm-combobox'))
  const field = picker.locator('input')
  expect(await field.inputValue()).toMatch(/^v\d+\.\d+$/)
  const older = picker.locator(':scope > a:not([aria-current])').first()
  const href = (await older.getAttribute('href')) ?? ''
  const label = (await older.textContent())?.trim() ?? ''
  expect(href).toMatch(/^\/docs\/v\d+\.\d+\/signals$/)
  await field.click()
  await field.fill(label)
  await picker.locator('[role="option"]', { hasText: label }).click()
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
  // The edit link is on the latest docs only (an older one has a banner instead).
  await page.waitForSelector(EDIT_LINK)
  expect(await page.locator(OLDER_DOCS).count()).toBe(0)
  expect(await page.locator('meta[name="robots"]').count()).toBe(0)
  expect(errors).toEqual([])
  await ctx.close()
})

/* ------------------------------------------------------------ client navigation */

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
  // An island that starts on arrival works after client navigation: the playground runs its first example.
  await page.click('header a[href="/playground"]')
  await page.waitForFunction(() => location.pathname === '/playground')
  await shows(page, 'Static HTML, one island')
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1)
  // The playground is a full-screen app: no site header, and its way back is the page the reader came from.
  expect(await page.locator('.pm-site-header').count()).toBe(0)
  expect(await page.getAttribute('#pg-exit', 'href')).toBe('/docs/signals')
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

test('a page change is one step: the old page stays until the next one is here, and the shell is never drawn again', async () => {
  // No service worker: once it controls the page, requests go through it and the slow network emulated below
  // (on the page's target only) no longer applies.
  const ctx = await browser.newContext({ serviceWorkers: 'block' })
  const { page, errors } = await open(ctx, '/docs/navigation')
  await page.waitForLoadState('networkidle')
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 800,
    downloadThroughput: 500_000,
    uploadThroughput: 500_000,
  })
  // What a visitor would see as a flicker: a placeholder, a fade of the whole page, or a header or side list made anew.
  await page.evaluate(() => {
    const shell = '.pm-site-header, .pm-docs-nav'
    const seen: string[] = []
    const kept = [...document.querySelectorAll(shell)]
    new MutationObserver((changes) => {
      for (const { target, addedNodes, removedNodes } of changes)
        if (
          target instanceof Element &&
          target.closest(shell) &&
          addedNodes.length + removedNodes.length
        )
          seen.push(
            `changed in ${target.closest(shell)?.className}: ${target.outerHTML.slice(0, 80)}`,
          )
      if (document.querySelector('fyrqo-outlet[data-loading]')) seen.push('a placeholder')
    }).observe(document.body, { subtree: true, childList: true, attributes: true })
    const look = (): void => {
      const main = document.querySelector('main')
      if (main && getComputedStyle(main).opacity !== '1') seen.push('the page is dimmed')
      if (!main?.querySelector('h1')) seen.push('an empty page')
      for (const { effect } of document.getAnimations())
        if (
          effect instanceof KeyframeEffect &&
          effect.pseudoElement?.startsWith('::view-transition')
        )
          seen.push(`an animation of ${effect.pseudoElement}`)
      if (!document.documentElement.dataset.done) requestAnimationFrame(look)
    }
    look()
    Object.assign(window, {
      flicker: () => {
        document.documentElement.dataset.done = ''
        const now = [...document.querySelectorAll(shell)]
        if (kept.some((el, i) => now[i] !== el)) seen.push('another header or side list')
        return [...new Set(seen)]
      },
    })
  })
  for (const path of ['/docs/islands', '/docs/routing']) {
    const before = await page.textContent('h1')
    await page.click(`.pm-docs-nav a[href="${path}"]`)
    await page.waitForFunction(() => document.documentElement.dataset.nav === 'loading')
    expect(await page.textContent('h1')).toBe(before)
    await page.waitForFunction(
      (to) => location.pathname === to && !document.documentElement.dataset.nav,
      path,
    )
    expect(await page.textContent('h1')).not.toBe(before)
  }
  expect(
    await page.evaluate(() => (window as unknown as { flicker(): string[] }).flicker()),
  ).toEqual([])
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
    // Where the reader is, once the page has settled: content laid out as it comes into view may move the page
    // (the browser keeps what is on screen in place), so the number is read back, not assumed.
    const left = await page.evaluate(
      () =>
        new Promise<number>((done) => {
          scrollTo({ top: 700, behavior: 'instant' })
          requestAnimationFrame(() => requestAnimationFrame(() => done(scrollY)))
        }),
    )
    expect(left).toBeGreaterThan(200)
    await go('/brand')
    // Open the mobile menu, then press back: the menu closes, the page stays.
    await page.click('[popovertarget="site-menu"]')
    await page.waitForFunction(
      () => (history.state as { fyrqoLayer?: number } | null)?.fyrqoLayer === 1,
    )
    await page.goBack()
    await page.waitForFunction(
      () => !document.querySelector('#site-menu')?.matches(':popover-open'),
    )
    expect(new URL(page.url()).pathname).toBe('/brand')
    // Back again: the previous page, at the scroll position it had.
    await page.goBack()
    await page.waitForFunction(
      () => location.pathname === '/docs/signals' && document.title.startsWith('Signals'),
    )
    // …at the scroll position it had.
    await page.waitForFunction((y) => Math.abs(scrollY - y) <= 1, left)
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

test('a failed search index has a usable fallback while the command module is still loading', async () => {
  const ctx = await browser.newContext({ serviceWorkers: 'block' })
  const pending = Promise.withResolvers<void>()
  try {
    const { page, errors } = await open(ctx, '/')
    await page.waitForLoadState('networkidle')
    await page.route('**/*.js', async (route) => {
      await pending.promise
      await route.continue()
    })
    // A deploy can return HTML for a missing index before the lazy module has even arrived.
    await page.route('**/search.json', (route) => route.fulfill({ body: '<!doctype html>' }), {
      times: 1,
    })
    const trigger = page.getByRole('button', { name: 'Search docs' })
    await trigger.click()
    const fallback = page.getByRole('alert').filter({ hasText: 'Search unavailable' })
    await fallback.waitFor({ timeout: 4000 })
    expect(await fallback.locator('a').getAttribute('href')).toBe('/docs')
    expect(errors).toEqual([])
    pending.resolve()
    await page.keyboard.press('Escape')
    await trigger.click()
    await page.locator('pm-command dialog[open] input').waitFor()
    expect(errors).toEqual([])
  } finally {
    pending.resolve()
    await ctx.close()
  }
})
