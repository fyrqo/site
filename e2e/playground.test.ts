/**
 * End-to-end for the playground: a full-screen app that compiles and serves its example apps in the browser. Every
 * example is checked twice: what its preview renders against the same files built by `fyrqo build` and answered by
 * the built handler (the download the playground offers, so the zip builds too), and in the browser, its key content
 * and one interaction.
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Browser, BrowserContext, Frame, Page } from 'playwright-core'
import { devices } from 'playwright-core'
import { readExamples } from '../scripts/playground-examples.ts'
import { docs } from '../src/generated/docs.ts'
import { FYRQO_VERSION } from '../src/generated/version.ts'
import { PLAYGROUND_PREVIEW_ORIGIN, SITE } from '../src/lib/site.ts'
import { encodeShared, projectFiles } from '../src/playground/project.ts'
import { HOST, isHostPath, RUNTIME } from '../src/playground/protocol.ts'
import {
  appFrame,
  browser as chrome,
  open,
  origin,
  preview,
  setup,
  shows,
  site,
  teardown,
  until,
} from './harness.ts'

let browser: Browser

beforeAll(async () => {
  await setup()
  browser = chrome()
}, 120_000)

afterAll(teardown)

/** An entry of the playground's file tree, by its path in the project. */
const fileItem = (page: Page, path: string) =>
  page.locator(`#pg-tree pm-tree-item[value="${path}"]`)
/** The row of a tree entry (a folder's box holds its children too: its own row is at the top). */
const row = { x: 48, y: 12 }
/** The paths the file tree shows. */
const treePaths = (page: Page) =>
  page
    .locator('#pg-tree pm-tree-item')
    .evaluateAll((items) => items.map((i) => i.getAttribute('value') ?? ''))
/** The entries the file menu shows now. */
const menuEntries = (page: Page) =>
  page
    .locator('#pg-file-menu [role="menuitem"]:visible')
    .evaluateAll((items) =>
      items.map((i) => (i instanceof HTMLElement ? (i.dataset.action ?? '') : '')),
    )
/**
 * The errors an example's run should not have: not the failed loads the browser logs for the error statuses it was
 * asked for, nor the cross-document view transition Chrome skips (the examples opt in with @view-transition) and
 * reports as one.
 */
const unexpected = (errors: string[], statuses: RegExp = /$^/) =>
  errors.filter((e) => !statuses.test(e) && !e.includes('ViewTransition'))
/** The preview's first heading. */
const previewH1 = async (page: Page) =>
  (await preview(page)).evaluate(() => document.querySelector('h1')?.textContent ?? '')
/** The preview's address bar. */
const address = (page: Page) => page.inputValue('#pg-url')
/** Opens an example on a wide screen and waits for its first page. */
async function example(id: string, text: string) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const opened = await open(ctx, `/playground?example=${id}`)
  await shows(opened.page, text)
  return { ctx, ...opened, frame: await preview(opened.page) }
}

test("playground: a full-screen app with the site's pages a choice away, and the way back", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page, errors } = await open(ctx, '/playground?example=counter')
  await shows(page, 'Static HTML, one island')
  // No site header or footer; the page never scrolls, its regions do.
  expect(await page.locator('.pm-site-header, .pm-site-footer').count()).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
  const pane = await page.locator('#pg').boundingBox()
  expect(pane?.height).toBe(900)
  // Opened directly, the way back is home.
  expect(await page.getAttribute('#pg-exit', 'href')).toBe('/')
  // The "go to" lists the header's pages and every docs page by section; typing narrows it.
  const field = page.locator('[data-test="route-menu"] input')
  expect(await field.inputValue()).toBe('Playground')
  await field.click()
  const groups = await page
    .locator('[data-test="route-menu"] .pm-listbox-group')
    .evaluateAll((els) => els.map((e) => e.textContent?.trim() ?? ''))
  expect(groups[0]).toBe('Fyrqo')
  expect(groups).toContain('Docs · Getting started')
  await field.fill('signals')
  await page.keyboard.press('Enter')
  await page.waitForURL(`${origin}/docs/signals`)
  // Client navigation: the site's header is back.
  await page.locator('.pm-site-header').waitFor()
  expect(errors).toEqual([])
  await ctx.close()
})

test('playground: the terminal shows requests and server logs in order, filters them and runs commands', async () => {
  const { ctx, page, errors } = await example('middleware', 'Hello, guest')
  const lines = (source: string) =>
    page.locator(`#pg-term li[data-source="${source}"]`).allTextContents()
  // The server's console (the hook's log) and the request it answered, with status and time.
  await page.locator('#pg-term li[data-source="request"]').first().waitFor()
  expect((await lines('server')).join()).toContain('GET / → 200')
  expect((await lines('request')).join()).toMatch(/GET \/200\d+ ms/)
  expect((await lines('compiler')).join()).toContain('Compiled 2 files')
  // The filter keeps what matches.
  await page.selectOption('#pg-term-source', 'request')
  expect(await page.locator('#pg-term li:visible').count()).toBe(
    await page.locator('#pg-term li[data-source="request"]').count(),
  )
  await page.selectOption('#pg-term-source', 'all')
  // curl asks the app through the preview, as its pages do: the hook's header is in the answer.
  await page.fill('#pg-term-input', 'curl -I /')
  await page.press('#pg-term-input', 'Enter')
  await page.locator('#pg-term li', { hasText: 'x-handled-by: src/hooks.ts' }).waitFor()
  await page.fill('#pg-term-input', 'routes')
  await page.press('#pg-term-input', 'Enter')
  await page.locator('#pg-term li', { hasText: /^[\d:.]+\/$/ }).waitFor()
  // Clear empties it; folding it keeps the size for the next visit.
  await page.click('#pg-term-clear')
  expect(await page.locator('#pg-term li').count()).toBe(0)
  await page.click('#pg-term-close')
  expect(await page.getAttribute('#pg-term-split', 'collapse')).toBe('end')
  await page.reload()
  await shows(page, 'Hello, guest')
  expect(await page.getAttribute('#pg-term-split', 'collapse')).toBe('end')
  await page.click('#pg-term-toggle')
  expect(await page.getAttribute('#pg-term-split', 'collapse')).toBeNull()
  expect(errors).toEqual([])
  await ctx.close()
})

test('playground: an example compiles and runs in the browser, its island hydrates, an edit shows at once', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page, errors } = await open(ctx, '/playground?example=counter')
  await shows(page, 'Static HTML, one island')
  const frame = await preview(page)
  // The counter is an island: its click handler came from the compiled module, served from the page's own workers.
  await frame.getByText('+', { exact: true }).click()
  await shows(page, 'doubled: 4')
  expect(await frame.locator('fyrqo-island').first().getAttribute('data-fyrqo-state')).toBeNull()
  const code = page.locator('#pg-editor .cm-content')
  expect(await code.getAttribute('aria-description')).toContain('Escape')
  expect(
    await page.locator('#pg-editor .cm-editor').evaluate((el) => getComputedStyle(el).display),
  ).toBe('flex')
  // Edit the page: the preview follows without a reload of the playground.
  await fileItem(page, 'src/routes/+page.tsx').click()
  await page
    .locator('#pg-editor .cm-line', { hasText: 'Static HTML, one island' })
    .getByText('one island')
    .click()
  await page.keyboard.press('End')
  for (let i = 0; i < '</h1>'.length; i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.type(', edited')
  await shows(page, 'one island, edited')
  // A syntax error shows over the preview and in the terminal, pointing at its file and line; the preview keeps its
  // last good page until the file compiles again.
  await page.keyboard.type(' <b>')
  await page.waitForSelector('#pg-overlay:not([hidden])')
  expect(await page.locator('#pg-overlay-place').textContent()).toStartWith('src/routes/+page.tsx:')
  const error = page.locator('#pg-term li[data-source="compiler"][data-level="error"]').last()
  await error.waitFor()
  expect(await error.locator('button').textContent()).toStartWith('src/routes/+page.tsx:')
  expect(await page.locator('#pg-term-errors').textContent()).toBe('1')
  await shows(page, 'one island, edited')
  // Its place opens the line in the editor.
  await page.click('#pg-editor .cm-content')
  await page.keyboard.press('Control+Home')
  await error.locator('button').click()
  await page.waitForFunction(() =>
    document
      .querySelector('#pg-editor')
      ?.shadowRoot?.querySelector('.cm-activeLine')
      ?.textContent?.includes('<b>'),
  )
  await page.keyboard.press('End')
  for (let i = 0; i < '</h1>'.length; i++) await page.keyboard.press('ArrowLeft')
  for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace')
  await page.waitForSelector('#pg-overlay', { state: 'hidden' })
  // The Compiled view shows the compiler's output for the open file; Islands lists what became one.
  await page.locator('#pg-views pm-segment[value="compiled"]').click()
  await page.waitForFunction(() =>
    document.querySelector('#pg-compiled')?.shadowRoot?.textContent?.includes('@fyrqo/dom'),
  )
  await page.locator('#pg-views pm-segment[value="islands"]').click()
  expect(await page.locator('#pg-islands th').allTextContents()).toEqual(['Counter'])
  expect(errors).toEqual([])
  await ctx.close()
})

test('playground: the form example posts to its action, which validates and redirects', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page, errors } = await open(ctx, '/playground?example=forms')
  await shows(page, 'Subscribe')
  let frame = await preview(page)
  await frame.fill('input[name="email"]', 'not an email')
  await frame.click('button[type="submit"]')
  await shows(page, 'Enter an email like you@example.com')
  frame = await preview(page)
  // The action kept what was typed.
  expect(await frame.inputValue('input[name="email"]')).toBe('not an email')
  await frame.fill('input[name="email"]', 'ada@example.com')
  await frame.click('button[type="submit"]')
  await shows(page, "We'll write to ada@example.com.")
  expect(await page.inputValue('#pg-url')).toBe('/thanks?email=ada%40example.com')
  expect(errors).toEqual([])
  await ctx.close()
})

test('playground: versioned entries are immutable and fixed URLs retain the page policy', async () => {
  expect(RUNTIME).toMatch(/^\/playground\/rt\/[a-f0-9]{16}$/)
  for (const entry of [
    'playground.js',
    'host.js',
    'compiler.js',
    'server/server-worker.js',
    'shared/fyrqo.js',
    'client/router.js',
  ]) {
    const response = await fetch(`${origin}${RUNTIME}/${entry}`, { method: 'HEAD' })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('immutable')
    expect(response.headers.has('content-security-policy')).toBe(false)
  }
  for (const path of ['/playground', HOST, '/playground/sw.js']) {
    const response = await fetch(`${origin}${path}`, { method: 'HEAD' })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control') ?? '').not.toContain('immutable')
    // The host is framed by the site from another origin; every other page only by its own.
    const policy = response.headers.get('content-security-policy')
    if (path === HOST) {
      expect(policy).toContain(`frame-ancestors 'self' ${SITE}`)
      expect(response.headers.has('x-frame-options')).toBe(false)
    } else {
      expect(policy).toContain('script-src')
      expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN')
    }
  }
})

test('playground: a shared example handles the first click while the router loads', async () => {
  const counter = examples.find((example) => example.id === 'counter')
  if (!counter) throw new Error('Missing counter example')
  const config = `import { defineConfig } from 'fyrqo/config'
export default defineConfig({ app: { navigation: 'client', islands: { lifecycle: true } } })`
  const code = await encodeShared({
    example: counter.id,
    files: { ...counter.files, 'fyrqo.config.ts': config },
    open: 'fyrqo.config.ts',
  })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const resume = Promise.withResolvers<void>()
  try {
    const { page, errors } = await open(ctx, `/playground#example=${counter.id}&${code}`)
    let pending = false
    await ctx.route(`**${RUNTIME}/client/router.js`, async (route) => {
      pending = true
      await resume.promise
      await route.continue()
    })
    await page.locator('#pg-shared-run').click()
    const frame = await preview(page)
    await until(page, async () => pending, 'the router request')
    await frame.getByText('+', { exact: true }).click()
    await shows(page, 'doubled: 4')
    expect(await frame.locator('script[src$="/client/router.js"]').count()).toBe(1)
    const island = frame.locator('fyrqo-island').first()
    expect(await island.getAttribute('data-fyrqo-state')).toBe('ready')
    resume.resolve()
    await frame.waitForLoadState('load')
    expect(await island.textContent()).toContain('doubled: 4')
    expect(unexpected(errors)).toEqual([])
  } finally {
    resume.resolve()
    await ctx.close()
  }
})

test('playground: a shared link opens the same files, in another tab', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
  const { page, errors } = await open(ctx, '/playground?example=counter')
  await shows(page, 'Static HTML, one island')
  await fileItem(page, 'src/routes/+page.tsx').click()
  await page
    .locator('#pg-editor .cm-line', { hasText: 'Static HTML, one island' })
    .getByText('one island')
    .click()
  await page.keyboard.press('End')
  for (let i = 0; i < '</h1>'.length; i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.type(', shared')
  await shows(page, 'one island, shared')
  await page.click('#pg-share')
  await page.waitForFunction(() => location.hash.startsWith('#example=counter&code='))
  const other = await open(
    ctx,
    new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash,
  )
  // Shared code is shown, not run: the files are there, read-only, until the reader runs them.
  await other.page.locator('#pg-shared:not([hidden])').waitFor()
  await other.page.locator('#pg-editor .cm-line', { hasText: 'one island, shared' }).waitFor()
  const code = await other.page.locator('#pg-editor .cm-content').textContent()
  await other.page.click('#pg-editor .cm-content')
  await other.page.keyboard.type('zz')
  expect(await other.page.locator('#pg-editor .cm-content').textContent()).toBe(code)
  expect(appFrame(other.page)).toBeUndefined()
  await other.page.click('#pg-shared-run')
  await shows(other.page, 'one island, shared')
  // Reset puts the example back as it was, after asking.
  await other.page.click('#pg-reset')
  await other.page.click('dialog.pm-dialog[open] button[value="confirm"]')
  await until(
    other.page,
    async () => (await previewH1(other.page)) === 'Static HTML, one island',
    'the example as it was',
  )
  expect([...errors, ...other.errors]).toEqual([])
  await ctx.close()
})

test('playground: client navigation in the preview, with its loading page and a guard that can cancel', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page, errors } = await open(ctx, '/playground?example=navigation')
  await shows(page, 'Navigation: idle')
  const frame = await preview(page)
  // The draft's island has loaded (its module came from the preview's /_app/), so its guard is in place.
  await frame.waitForFunction(() =>
    performance
      .getEntriesByType('resource')
      .some((e) => e.name.includes('/_app/src/components/Draft.tsx')),
  )
  await frame.fill('input', 'keep me')
  // The guard asks; dismissed, the router does not start: no loading page, the address stays, the input keeps its text.
  let asked = 0
  page.once('dialog', (d) => {
    asked++
    void d.dismiss()
  })
  await frame.click('a[href$="/slow"]')
  await until(page, async () => asked === 1, 'the guard to ask')
  expect(await frame.evaluate(() => document.documentElement.dataset.nav ?? '')).toBe('')
  expect(await page.inputValue('#pg-url')).toBe('/')
  expect(await frame.inputValue('input')).toBe('keep me')
  page.once('dialog', (d) => {
    asked++
    void d.accept()
  })
  await frame.click('a[href$="/slow"]')
  // The +loading page stands in while the slow loader runs, as the built app's router shows it.
  await shows(page, 'Loading the next page')
  await shows(page, 'Loaded at')
  // One document: the preview's router replaced the page in place.
  expect(await frame.evaluate(() => performance.getEntriesByType('navigation').length)).toBe(1)
  expect(await page.inputValue('#pg-url')).toBe('/slow')
  expect(errors).toEqual([])
  await ctx.close()
})

test('playground: the file tree adds, renames, duplicates and deletes, and share and zip keep it', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
  const { page, errors } = await open(ctx, '/playground?example=routing')
  await shows(page, 'All posts')
  // The example's files are a tree under its entry: src/ is its top, folders first.
  expect((await treePaths(page)).slice(0, 3)).toEqual(['src/lib', 'src/lib/posts.ts', 'src/routes'])
  expect(await page.locator('#pg-crumbs').textContent()).toBe('routes › posts › [slug] › +page.tsx')

  // A right-click on a folder: its menu; New file, named in place, with a wrong name refused first.
  await fileItem(page, 'src/routes').click({ button: 'right', position: row })
  expect(await menuEntries(page)).toEqual(['new-file', 'new-folder', 'rename', 'delete'])
  await page.click('#pg-file-menu [data-action="new-file"]')
  const field = page.locator('#pg-tree input')
  await field.waitFor()
  await field.fill('+page.tsx')
  await field.press('Enter')
  expect(await field.getAttribute('aria-invalid')).toBe('true')
  await field.fill('notes.ts')
  // Creation and deletion each trigger a debounced reload. Wait for the first one so it
  // cannot satisfy the deletion wait while the next document is still being compiled.
  const frame = await preview(page)
  const afterReload = (action: () => Promise<void>) =>
    Promise.all([page.waitForEvent('framenavigated', (next) => next === frame), action()])
  await afterReload(() => field.press('Enter'))
  await fileItem(page, 'src/routes/notes.ts').waitFor()
  expect(await page.locator('#pg-crumbs').textContent()).toBe('routes › notes.ts')
  // New and changed files carry a dot, in the tree and beside the path.
  expect(await fileItem(page, 'src/routes/notes.ts').locator('[data-changed]').count()).toBe(1)
  expect(await page.locator('#pg-crumbs + [data-changed]').count()).toBe(1)

  // The keyboard: Delete asks first, in Prismora's dialog; Cancel keeps the file, Delete takes it away and the
  // focus goes to the entry in its place.
  await fileItem(page, 'src/routes/notes.ts').focus()
  await page.keyboard.press('Delete')
  await page.click('dialog.pm-dialog[open] button[value="cancel"]')
  await page.locator('dialog.pm-dialog[open]').waitFor({ state: 'detached' })
  expect(await treePaths(page)).toContain('src/routes/notes.ts')
  await fileItem(page, 'src/routes/notes.ts').focus()
  await page.keyboard.press('Delete')
  await afterReload(() => page.click('dialog.pm-dialog[open] button[value="confirm"]'))
  await page.waitForFunction(
    () => !document.querySelector('#pg-tree pm-tree-item[value="src/routes/notes.ts"]'),
  )
  await page.waitForFunction(() => document.activeElement?.closest('pm-tree-item') !== null)

  // F2 renames a route folder in place; the preview, on a page inside it, follows to the new URL.
  await frame.click('a[href$="/posts/hello"]')
  await page.waitForFunction(
    () => (document.querySelector('#pg-url') as HTMLInputElement).value === '/posts/hello',
  )
  await fileItem(page, 'src/routes/posts').focus()
  await page.keyboard.press('F2')
  await field.waitFor()
  await field.fill('articles')
  await field.press('Enter')
  await fileItem(page, 'src/routes/articles/[slug]/+page.tsx').waitFor()
  await page.waitForFunction(
    () => (document.querySelector('#pg-url') as HTMLInputElement).value === '/articles/hello',
  )
  await shows(page, 'Hello, Fyrqo')

  // The "…" button opens the same menu, with a file's entries; Duplicate makes a copy beside it.
  await fileItem(page, 'src/app.css').hover()
  await fileItem(page, 'src/app.css').locator('button[data-more]').click()
  expect(await menuEntries(page)).toEqual(['rename', 'duplicate', 'delete'])
  await page.click('#pg-file-menu [data-action="duplicate"]')
  await fileItem(page, 'src/app-copy.css').waitFor()

  // A right-click on the example itself: a new folder at the top, kept though it holds no file.
  await page.locator('a[data-example="routing"]').click({ button: 'right' })
  expect(await menuEntries(page)).toEqual(['new-file', 'new-folder'])
  await page.click('#pg-file-menu [data-action="new-folder"]')
  await field.waitFor()
  await field.fill('drafts')
  await field.press('Enter')
  await fileItem(page, 'src/drafts').waitFor()

  // The zip holds the renamed route, the copy and the empty folder.
  const download = page.waitForEvent('download')
  await page.click('#pg-zip')
  const zipPath = await (await download).path()
  const zip = new TextDecoder().decode(await Bun.file(zipPath).arrayBuffer())
  for (const entry of [
    'fyrqo-routing/src/routes/articles/[slug]/+page.tsx',
    'fyrqo-routing/src/app-copy.css',
    'fyrqo-routing/src/drafts/',
  ])
    expect(zip).toContain(entry)
  expect(zip).not.toContain('src/routes/posts/')

  // A shared link opens the same tree.
  await page.click('#pg-share')
  await page.waitForFunction(() => location.hash.startsWith('#example=routing&code='))
  const url = new URL(page.url())
  const other = await open(ctx, url.pathname + url.search + url.hash)
  await other.page.locator('#pg-tree pm-tree-item[value="src/drafts"]').waitFor()
  const shared = await treePaths(other.page)
  expect(shared).toContain('src/routes/articles/[slug]/+page.tsx')
  expect(shared).toContain('src/app-copy.css')
  expect([...errors, ...other.errors]).toEqual([])
  await ctx.close()
})

test('playground: an outgoing frame can finish its imports after switching examples', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  try {
    const { page, errors } = await open(ctx, '/playground#example=cart')
    await shows(page, 'Cart: 0 item(s)')
    const cart = await preview(page)
    const module = await cart.waitForFunction(
      () =>
        performance
          .getEntriesByType('resource')
          .find((e) => e.name.includes('/_app/src/components/CartBadge.tsx'))?.name,
    )
    const url = await module.jsonValue()
    if (!url) throw new Error('Missing cart island URL')
    expect(new URL(url).search).toMatch(/^\?build=\d+$/)
    await page.click('a[data-example="counter"]')
    await shows(page, 'Static HTML, one island')
    const counter = await preview(page)
    const response = await counter.evaluate(async (url) => {
      const res = await fetch(url)
      return { status: res.status, body: await res.text() }
    }, url)
    expect(response.status).toBe(200)
    expect(response.body).toContain(`/_app/src/stores/cart.ts${new URL(url).search}`)
    expect(errors).toEqual([])
  } finally {
    await ctx.close()
  }
})

test('playground: Back and Forward between examples keep the playground running, and ask before losing edits', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page, errors } = await open(ctx, '/playground#example=counter')
  await shows(page, 'Static HTML, one island')
  await page.evaluate(() => Reflect.set(window, 'pgRoot', document.getElementById('pg')))
  const same = () =>
    page.evaluate(() => Reflect.get(window, 'pgRoot') === document.getElementById('pg'))
  await page.click('a[data-example="cart"]')
  await shows(page, 'Cart: 0 item(s)')
  expect(page.url()).toEndWith('/playground#example=cart')
  await page.goBack()
  await shows(page, 'Static HTML, one island')
  await page.goForward()
  await shows(page, 'Cart: 0 item(s)')
  // The site's router never re-rendered the page: the same playground, its workers and editor, all along.
  expect(await same()).toBe(true)
  // With an edit, Back asks; staying keeps the edit and the example.
  await fileItem(page, 'src/stores/cart.ts').click()
  await page.locator('#pg-editor .cm-content').click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type('\n// kept')
  await page.goBack()
  await page.click('dialog.pm-dialog[open] button[value="cancel"]')
  await page.waitForFunction(() => location.hash === '#example=cart')
  expect(await page.locator('#pg-editor .cm-content').textContent()).toContain('// kept')
  expect(await same()).toBe(true)
  expect(errors).toEqual([])
  await ctx.close()
})

test("playground: the app's cookies stay in the preview, apart from the site's", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.addCookies([{ name: 'site-only', value: '1', url: origin }])
  const { page, errors } = await open(ctx, '/playground#example=preferences')
  await shows(page, 'Reading settings')
  const frame = await preview(page)
  // The site's cookie never reaches the app, in its pages or its server.
  expect(await frame.evaluate(() => document.cookie)).toBe('')
  await frame.getByText('Larger text').click()
  await frame.waitForFunction(() => document.cookie.includes('fyrqo-prefs'))
  // The app's cookie never lands on the site.
  expect((await ctx.cookies(origin)).map((c) => c.name)).toEqual(['site-only'])
  // Reset forgets it: the preference is back to its default.
  // The files are the example's: Reset does not ask.
  await page.click('#pg-reset')
  await shows(page, 'Reading settings')
  await (await preview(page)).waitForFunction(
    () => document.documentElement.dataset.textSize === 'normal',
  )
  expect(errors).toEqual([])
  await ctx.close()
})

/**
 * The site as its own address serves it, on this machine: the page's preview runs on the origin the site sets apart.
 * That one is a second name of the same server: Chrome takes every *.localhost name for this machine, over IPv4 and
 * IPv6 alike (the preview listens on `localhost`, which a CI runner may serve on IPv6 only, so 127.0.0.1 is refused
 * there). The headers are the build's (fyrqo.config.ts), with the two addresses in place of the real ones.
 */
async function siteWithOriginApart(ctx: BrowserContext): Promise<string> {
  const apart = origin.replace('localhost', 'preview.localhost')
  const here = (text: string) =>
    text.replaceAll(PLAYGROUND_PREVIEW_ORIGIN, apart).replaceAll(SITE, origin)
  const local = (headers: Record<string, string>) =>
    Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, here(v)]))
  await ctx.route(
    (url) => url.origin === origin && url.pathname === '/playground',
    async (route) => {
      const response = await route.fetch()
      const body = (await response.text()).replace(
        `data-preview-origin="${PLAYGROUND_PREVIEW_ORIGIN}"`,
        `data-preview-origin="${apart}"`,
      )
      await route.fulfill({ response, body, headers: local(response.headers()) })
    },
  )
  await ctx.route(
    (url) => url.origin === apart && isHostPath(url.pathname),
    async (route) => {
      // Fetched by the test, not the browser: through the address the server answers on.
      const response = await route.fetch({ url: route.request().url().replace(apart, origin) })
      await route.fulfill({ response, headers: local(response.headers()) })
    },
  )
  return apart
}

test("playground: on a preview origin of its own, the frame is sandboxed and the app can't reach the site", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const apart = await siteWithOriginApart(ctx)
  const { page, errors } = await open(ctx, '/playground#example=counter')
  await shows(page, 'Static HTML, one island')
  expect(await page.getAttribute('#pg-frame', 'sandbox')).toContain('allow-scripts')
  const frame = await preview(page)
  expect(frame.url()).toStartWith(`${apart}/playground/preview/`)
  expect(
    await frame.evaluate(() => {
      try {
        return String(window.top?.document.title)
      } catch (e) {
        return e instanceof DOMException ? e.name : String(e)
      }
    }),
  ).toBe('SecurityError')
  // It still runs for real: the island hydrates, and an edit shows.
  await frame.getByText('+', { exact: true }).click()
  await shows(page, 'doubled: 4')
  // The browser keeps the worker that serves the app to the site's frame, so a tab of its own has no page to show.
  expect(await page.locator('#pg-open').isVisible()).toBe(false)
  expect(errors).toEqual([])
  await ctx.close()
})

test("playground: with the preview's own origin blocked, the examples run on the site's and shared code does not run", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const apart = await siteWithOriginApart(ctx)
  await ctx.route(
    (url) => url.origin === apart,
    (route) => route.abort('blockedbyclient'),
  )
  const { page } = await open(ctx, '/playground#example=counter')
  await shows(page, 'Static HTML, one island')
  expect((await preview(page)).url()).toStartWith(`${origin}/playground/preview/`)
  expect(await page.getAttribute('#pg-frame', 'sandbox')).toBeNull()
  // Code from a link never gets there, on the button either.
  const counter = readExamples(docs).find((ex) => ex.id === 'counter')
  if (!counter) throw new Error('Missing counter example')
  const path = 'src/routes/+page.tsx'
  const code = await encodeShared({
    example: counter.id,
    files: { ...counter.files, [path]: 'export default () => <h1>From a link</h1>' },
    open: path,
  })
  await page.goto('about:blank')
  await page.goto(`${origin}/playground#example=${counter.id}&${code}`)
  await page.locator('#pg-shared:not([hidden])').waitFor()
  await until(
    page,
    async () => (await page.locator('#pg-overlay-title').textContent()) !== '',
    'the reason the preview does not run',
  )
  await page.click('#pg-shared-run')
  expect(await page.locator('#pg-overlay-title').textContent()).toBe('This code can’t run here')
  expect(await page.locator('#pg-frame').isVisible()).toBe(false)
  expect(appFrame(page)).toBeUndefined()
  // An example picked next runs, on the site's origin.
  await page.click('a[data-example="cart"]')
  await shows(page, 'Cart: 0 item(s)')
  await ctx.close()
})

test('playground: a page that streams is on screen before its last part arrives', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page, errors } = await open(ctx, '/playground#example=streaming')
  await page.locator('#pg-frame').waitFor({ state: 'visible' })
  const frame = await preview(page)
  // The document is still loading: the page is shown while the deferred value is on its way.
  expect(await frame.evaluate(() => document.readyState)).toBe('loading')
  await frame.waitForLoadState('load')
  expect(errors).toEqual([])
  await ctx.close()
})

test("playground: the app follows the site's colour mode, also when the system is in the other one", async () => {
  for (const [mode, system] of [
    ['dark', 'light'],
    ['light', 'dark'],
  ] as const) {
    const ctx = await browser.newContext({ colorScheme: system })
    await ctx.addInitScript((m) => {
      if (window.top === window) localStorage.setItem('pm-theme', JSON.stringify({ mode: m }))
    }, mode)
    const { page, errors } = await open(ctx, '/playground#example=counter')
    // Until the app is there: a stand-in in the site's colours, not an empty frame in the browser's.
    expect(await page.locator('#pg-wait, #pg-frame').filter({ visible: true }).count()).toBe(1)
    await shows(page, 'Static HTML, one island')
    await page.locator('#pg-frame').waitFor({ state: 'visible' })
    expect(await page.locator('#pg-wait').isVisible()).toBe(false)
    const frame = await preview(page)
    const canvas = () =>
      frame.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
    await until(page, async () => (await canvas()) === mode, `a ${mode} app`)
    // The switch reaches an app that is already on screen.
    await page.evaluate((m) => document.documentElement.setAttribute('data-mode', m), system)
    await until(page, async () => (await canvas()) === system, `a ${system} app after the switch`)
    expect(errors).toEqual([])
    await ctx.close()
  }
})

test('playground: a colour mode chosen while the preview starts reaches it, and nothing is sent to the page before it', async () => {
  const ctx = await browser.newContext({ colorScheme: 'light' })
  await ctx.addInitScript(() => {
    if (window !== top) return
    new MutationObserver((_, seen) => {
      if (!document.querySelector('#pg-frame[src]')) return
      seen.disconnect()
      document.documentElement.setAttribute('data-mode', 'dark')
    }).observe(document, { subtree: true, childList: true, attributeFilter: ['src'] })
  })
  const { page, errors } = await open(ctx, '/playground#example=counter')
  await shows(page, 'Static HTML, one island')
  const frame = await preview(page)
  const scheme = () => frame.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
  await until(page, async () => (await scheme()) === 'dark', 'a dark app')
  expect(errors).toEqual([])
  await ctx.close()
})

test('playground: before its scripts arrive, every region is where it stays, on a phone and on a computer', async () => {
  const places = (page: Page) =>
    page.evaluate(() =>
      ['pg-tabs', 'pg-side', 'pg-description', 'pg-code', 'pg-out', 'pg-terminal'].map((id) => {
        const r = document.getElementById(id)?.getBoundingClientRect()
        return {
          id,
          box: r?.height ? [r.left, r.top, r.width, r.height].map(Math.round) : 'hidden',
        }
      }),
    )
  for (const device of [devices['Pixel 7'], { viewport: { width: 1440, height: 900 } }]) {
    const ctx = await browser.newContext(device)
    const waiting = await ctx.newPage()
    await waiting.route(/\.js(\?|$)/, (route) => route.abort())
    await waiting.goto(`${origin}/playground`)
    const first = await places(waiting)
    const { page, errors } = await open(ctx, '/playground')
    await shows(page, 'Static HTML, one island')
    const last = await places(page)
    for (const [i, { id, box }] of last.entries()) {
      const was = first[i]?.box
      const same =
        typeof box === 'string' || !Array.isArray(was)
          ? box === was
          : box.every((n, side) => Math.abs(n - (was[side] ?? Number.NaN)) <= 1)
      expect(same ? '' : `${id}: ${was} before, ${box} after`).toBe('')
    }
    expect(errors).toEqual([])
    await ctx.close()
  }
})

test('playground: on a phone the regions are tabs of one column, at full height', async () => {
  const ctx = await browser.newContext({ ...devices['Pixel 7'] })
  const { page, errors } = await open(ctx, '/playground')
  const tab = (name: string) => page.locator(`#pg-tabs pm-segment[value="${name}"]`)
  // It opens on the preview of the first example.
  await shows(page, 'Static HTML, one island')
  await tab('files').click()
  await page.click('a[data-example="cart"]')
  await shows(page, 'Cart: 0 item(s)')
  const visible = (id: string) => page.locator(`#${id}`).isVisible()
  expect(await visible('pg-frame')).toBe(true)
  expect(await visible('pg-editor')).toBe(false)
  // The page itself never scrolls: each region does.
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
  await (await preview(page)).getByText('Add Ember tee').click()
  await shows(page, 'Cart: 1 item(s)')
  await tab('code').click()
  await page.waitForFunction(() => document.querySelector('#pg-editor')?.checkVisibility())
  expect(await visible('pg-frame')).toBe(false)
  // Back to the preview: the frame kept its page and its island's state (it was not reloaded).
  await tab('preview').click()
  expect(await visible('pg-frame')).toBe(true)
  await shows(page, 'Cart: 1 item(s)')
  // The terminal is a tab too, with the request the preview made.
  await tab('terminal').click()
  await page.locator('#pg-term li[data-source="request"]').first().waitFor()
  expect(await visible('pg-frame')).toBe(false)
  // The files are in the Files tab, under the example; choosing one opens it in the code tab.
  await tab('files').click()
  await fileItem(page, 'src/stores/cart.ts').click()
  await page.waitForFunction(() => document.querySelector('#pg-editor')?.checkVisibility())
  expect(await page.locator('#pg-crumbs').textContent()).toBe('stores › cart.ts')
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
  expect(errors).toEqual([])
  await ctx.close()
})

// ---- Every example, in the browser: its key content and one interaction ----

describe('playground examples', () => {
  test('cart: two islands share one store', async () => {
    const { ctx, page, frame, errors } = await example('cart', 'Cart: 0 item(s)')
    await frame.getByText('Add Spark mug').click()
    await shows(page, 'Cart: 1 item(s)')
    expect(errors).toEqual([])
    await ctx.close()
  })

  test('todos: a store saved to localStorage, its filter in the URL', async () => {
    const { ctx, page, frame, errors } = await example('todos', 'Todos')
    await frame.fill('input', 'Write the tests')
    await frame.getByText('Add', { exact: true }).click()
    await shows(page, 'Write the tests')
    await frame.getByText('done', { exact: true }).click()
    await page.waitForFunction(() => {
      const url = document.querySelector('#pg-url')
      return url instanceof HTMLInputElement && url.value.includes('filter=done')
    })
    expect(errors).toEqual([])
    await ctx.close()
  })

  test('async-data: resource() fetches from an endpoint of the app, and refetches', async () => {
    const { ctx, page, frame, errors } = await example('async-data', 'Quote of the moment')
    await shows(page, '(answer #1)')
    await frame.getByText('Another one').click()
    await shows(page, '(answer #2)')
    await frame.getByText('Another one').click()
    await shows(page, '(answer #3)')
    // The fourth answer is a 503: the error state shows, not an empty quote.
    await frame.getByText('Another one').click()
    await shows(page, "Couldn't load: Error: the server answered 503")
    expect(unexpected(errors, /503/)).toEqual([])
    await ctx.close()
  })

  test('preferences: the server renders the saved preference into the first HTML', async () => {
    const { ctx, page, frame, errors } = await example('preferences', 'Reading settings')
    expect(await frame.getAttribute('html', 'data-text-size')).toBe('normal')
    const size = () => frame.evaluate(() => getComputedStyle(document.body).fontSize)
    expect(await size()).toBe('16px')
    await frame.getByText('Larger text').click()
    await frame.waitForFunction(() => document.documentElement.dataset.textSize === 'large')
    // The text itself grows, not only the spacing.
    expect(await size()).toBe('20.8px')
    // Reloaded: the cookie reaches the app's server code, which renders the page large before any script runs.
    await page.click('#pg-reload')
    await shows(page, 'Reading settings')
    const html = await (await preview(page)).evaluate(async () =>
      (await fetch(location.href)).text(),
    )
    expect(html).toContain('data-text-size="large"')
    expect(html).toContain('aria-pressed="true"')
    expect(errors).toEqual([])
    await ctx.close()
  })

  test('routing: a param page from its loader, its title in the head, notFound() for the rest', async () => {
    const { ctx, page, frame, errors } = await example('routing', 'All posts')
    await frame.click('a[href$="/posts/hello"]')
    await shows(page, 'Rendered on the server from a loader.')
    expect(await address(page)).toBe('/posts/hello')
    expect(await (await preview(page)).title()).toBe('Hello, Fyrqo')
    await (await preview(page)).click('a[href$="/posts/nope"]')
    await page.waitForFunction(() => {
      const url = document.querySelector('#pg-url')
      return url instanceof HTMLInputElement && url.value === '/posts/nope'
    })
    await page.locator('#pg-term li[data-source="request"]', { hasText: '/posts/nope' }).waitFor()
    expect(
      await page
        .locator('#pg-term li[data-source="request"]', { hasText: '/posts/nope' })
        .last()
        .textContent(),
    ).toContain('404')
    expect(unexpected(errors, /404/)).toEqual([])
    await ctx.close()
  })

  test('api: the endpoint answers JSON, and problems as RFC 9457', async () => {
    // The example opens on its endpoint: the browser shows the JSON as it shows any.
    const { ctx, page, errors } = await example('api', '"text":"Ship the playground"')
    expect(await address(page)).toBe('/api/notes/1')
    await page.fill('#pg-url', '/')
    await page.press('#pg-url', 'Enter')
    await shows(page, 'Notes API')
    await (await preview(page)).click('a[href$="/api/notes/9"]')
    await shows(page, 'No note 9')
    expect(await address(page)).toBe('/api/notes/9')
    await page.fill('#pg-term-input', 'curl /api/notes/abc')
    await page.press('#pg-term-input', 'Enter')
    await page.locator('#pg-term li', { hasText: 'HTTP 400' }).waitFor()
    await page
      .locator('#pg-term li', { hasText: 'content-type: application/problem+json' })
      .waitFor()
    expect(unexpected(errors, /40\d/)).toEqual([])
    await ctx.close()
  })

  test('streaming: the page comes at once, the deferred value streams into its place', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const { page, errors } = await open(ctx, '/playground?example=streaming')
    await shows(page, 'Loading stats…')
    expect(await (await preview(page)).evaluate(() => document.body.textContent ?? '')).toContain(
      'Release stats',
    )
    await shows(page, '1200 downloads')
    expect(errors).toEqual([])
    await ctx.close()
  })

  test('errors: a thrown error renders +error with its status, a missing page +404', async () => {
    const { ctx, page, frame, errors } = await example('errors', 'Home')
    await frame.click('a[href$="/broken"]')
    await shows(page, 'The database is taking a nap')
    await page.locator('#pg-term li[data-source="request"]', { hasText: '/broken' }).waitFor()
    expect(
      await page
        .locator('#pg-term li[data-source="request"]', { hasText: '/broken' })
        .last()
        .textContent(),
    ).toContain('503')
    await page.fill('#pg-url', '/missing')
    await page.press('#pg-url', 'Enter')
    await shows(page, 'Nothing here')
    await page.locator('#pg-term li[data-source="request"]', { hasText: '/missing' }).waitFor()
    expect(
      await page
        .locator('#pg-term li[data-source="request"]', { hasText: '/missing' })
        .last()
        .textContent(),
    ).toContain('404')
    expect(unexpected(errors, /40\d|50\d/)).toEqual([])
    await ctx.close()
  })
})

// ---- Every example against `fyrqo build`: the same HTML, statuses and headers ----

/** What each example is asked: its pages, a form post, endpoints, a cookie. */
interface Ask {
  path: string
  method?: string
  body?: string
  cookie?: string
  /** The answer changes from one request to the next (a counter): only its status and type are compared. */
  varies?: boolean
}
const ASK: Record<string, Ask[]> = {
  counter: [{ path: '/' }],
  cart: [{ path: '/' }],
  todos: [{ path: '/' }, { path: '/?filter=done' }],
  'async-data': [{ path: '/' }, { path: '/api/quote', varies: true }],
  preferences: [{ path: '/' }, { path: '/', cookie: 'fyrqo-prefs=textSize%3Dlarge' }],
  routing: [{ path: '/' }, { path: '/posts/hello' }, { path: '/posts/nope' }],
  forms: [
    { path: '/' },
    { path: '/', method: 'POST', body: 'email=bad' },
    { path: '/', method: 'POST', body: 'email=a%40b.co' },
    { path: '/thanks?email=a%40b.co' },
  ],
  api: [
    { path: '/' },
    { path: '/api/notes/1' },
    { path: '/api/notes/9' },
    { path: '/api/notes/abc' },
  ],
  streaming: [{ path: '/' }],
  errors: [{ path: '/' }, { path: '/broken' }, { path: '/missing' }],
  middleware: [{ path: '/' }],
  navigation: [{ path: '/' }, { path: '/slow' }],
}
const ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
/**
 * Headers that differ by design: caching validators, dates, lengths, timings, and the one that drops the pages a
 * browser made ahead (the preview is a development server, which has none made).
 */
const UNCOMPARED = new Set(['etag', 'date', 'content-length', 'server-timing', 'clear-site-data'])
const BRIDGE = new RegExp(
  `<script src="${RUNTIME}/client/console-bridge\\.js" data-base="" data-cookies="[^"]*"></script>`,
)

interface Answer {
  status: number
  headers: Record<string, string>
  body: string
  /** Where a redirect went. */
  location?: string
}

/**
 * The parts a build makes differently on purpose, made equal: chunk names and the router's address, the CSS inlined
 * or linked, prerender hints, the build id, the clock a page shows, and the preview's own prefix and console bridge.
 */
function same(html: string, base = ''): string {
  return (
    html
      .replaceAll(base, '')
      .replace(BRIDGE, '')
      .replace(/data-c="[^"]*"/g, 'data-c=""')
      .replace(/<style>@view-transition[^<]*<\/style>/, '')
      .replace(/<link rel="stylesheet" href="\/_app\/app\.css\?build=\d+">/, '')
      .replace(/<script type="speculationrules">[^<]*<\/script>/, '')
      .replace(/<script type="module" src="[^"]*router[^"]*"><\/script>/, '<router>')
      .replace(/&quot;build&quot;:&quot;[^&]*&quot;/, '&quot;build&quot;')
      .replace(/&quot;loading&quot;:&quot;[^&]*&quot;/, '&quot;loading&quot;')
      // A build's own number, by which its pages know their copies in the browser's storage: the preview has no build.
      .replace(/self\[Symbol\.for\("fyrqo\.build"\)\]=\d+;/, '')
      .replace(/\d{1,2}:\d{2}:\d{2}(\s?[AP]M)?/g, '<time>')
  )
}

/** The examples as their folders hold them now (the build the preview runs has just read the same). */
const examples = readExamples(docs)

const builds: string[] = []

/** The example's download, built with `fyrqo build` in a folder of its own; its handler answers each request. */
async function built(id: string): Promise<(ask: Ask) => Promise<Answer>> {
  const ex = examples.find((e) => e.id === id)
  if (!ex) throw new Error(`no example ${id}`)
  const dir = mkdtempSync(join(tmpdir(), `fyrqo-${id}-`))
  builds.push(dir)
  for (const [file, text] of Object.entries(projectFiles(`fyrqo-${id}`, ex.files, FYRQO_VERSION))) {
    const path = join(dir, file)
    await Bun.write(path, text)
  }
  symlinkSync(join(site, 'node_modules'), join(dir, 'node_modules'))
  const build = Bun.spawnSync(['bun', join(site, 'node_modules/fyrqo/bin/fyrqo.ts'), 'build'], {
    cwd: dir,
    stdout: 'pipe',
    stderr: 'pipe',
  })
  if (build.exitCode !== 0)
    throw new Error(`${id}: fyrqo build failed\n${build.stderr}${build.stdout}`)
  const app: unknown = await import(join(dir, 'dist/server/entry.js'))
  const handler = typeof app === 'object' && app !== null ? Reflect.get(app, 'handler') : undefined
  if (typeof handler !== 'function') throw new Error(`${id}: no handler`)
  return async (ask) => {
    const res: unknown = await handler(
      new Request(`http://localhost${ask.path}`, {
        method: ask.method ?? 'GET',
        headers: {
          accept: ACCEPT,
          ...(ask.cookie ? { cookie: ask.cookie } : {}),
          ...(ask.body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
        },
        ...(ask.body ? { body: ask.body } : {}),
      }),
    )
    if (!(res instanceof Response)) throw new Error(`${id}: the handler answered no Response`)
    const location = res.headers.get('location') ?? undefined
    return {
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body: await res.text(),
      ...(location ? { location } : {}),
    }
  }
}

/** Sets a cookie from the preview's page, and waits until the app's server has it (it travels by message). */
async function setCookie(frame: Frame, cookie: string) {
  await frame.evaluate((c) => {
    // biome-ignore lint/suspicious/noDocumentCookie: an app's page sets its cookies this way; the preview's copy is tested
    document.cookie = c
  }, cookie)
  await frame.waitForTimeout(300)
}

/** The same requests, made by the preview's page: through its service worker to the example's app in the browser. */
async function previewed(frame: Frame, base: string, ask: Ask): Promise<Answer> {
  return frame.evaluate(
    async ({ ask, base, accept }) => {
      const res = await fetch(base + ask.path, {
        method: ask.method ?? 'GET',
        headers: {
          accept,
          ...(ask.body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
        },
        ...(ask.body ? { body: ask.body } : {}),
      })
      const headers: Record<string, string> = {}
      for (const [k, v] of res.headers) headers[k] = v
      // A redirect is followed (a page cannot see one): where it went is the redirect's location.
      const to = new URL(res.url)
      return {
        status: res.redirected ? 303 : res.status,
        headers,
        body: await res.text(),
        ...(res.redirected ? { location: to.pathname.slice(base.length) + to.search } : {}),
      }
    },
    { ask, base, accept: ACCEPT },
  )
}

describe('playground examples render what fyrqo build renders', () => {
  // A failed comparison must also release its browser workers and temporary build.
  afterEach(async () => {
    for (const dir of builds.splice(0)) rmSync(dir, { recursive: true, force: true })
    for (const context of browser.contexts()) await context.close()
  })

  for (const ex of examples)
    test(ex.id, async () => {
      const real = await built(ex.id)
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const { page, errors } = await open(ctx, `/playground?example=${ex.id}`)
      const frame = await preview(page)
      const base = new URL(frame.url()).pathname.split('/').slice(0, 4).join('/')
      for (const ask of ASK[ex.id] ?? []) {
        const want = await real(ask)
        // A cookie the app's page sets reaches the app's server, as a browser sends it (the session's jar).
        const name = (ask.cookie ?? '').split('=')[0] ?? ''
        if (ask.cookie) await setCookie(frame, `${ask.cookie}; path=/`)
        const got = await previewed(frame, base, ask)
        if (ask.cookie) await setCookie(frame, `${name}=; max-age=0; path=/`)
        const label = `${ex.id} ${ask.method ?? 'GET'} ${ask.path}`
        expect(`${label} ${got.status}`).toBe(`${label} ${want.status}`)
        if (want.location !== undefined) {
          expect(got.location).toBe(want.location)
          continue
        }
        for (const [k, v] of Object.entries(want.headers))
          if (!UNCOMPARED.has(k))
            expect(`${label} ${k}: ${got.headers[k]}`).toBe(`${label} ${k}: ${v}`)
        // Nor does the preview add headers of its own.
        expect(
          Object.keys(got.headers).filter((k) => !UNCOMPARED.has(k) && !(k in want.headers)),
        ).toEqual([])
        if (!ask.varies) expect(same(got.body, base)).toBe(same(want.body))
      }
      expect(unexpected(errors, /40\d|50\d/)).toEqual([])
    }, 60_000)

  test('every example is asked, and only examples are', () => {
    expect(Object.keys(ASK).sort()).toEqual(examples.map((e) => e.id).sort())
  })
})
