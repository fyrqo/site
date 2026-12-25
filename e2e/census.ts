/**
 * The style census: what the reader sees, measured from computed styles, whatever stylesheet set it. Each rendered
 * element of a page is put in a role (a button of a size, a card, a code block, inline code, a heading in prose or on a
 * page, body text, a field, a section) and its radius, type size, padding and height are recorded in units of the
 * root size, so the same design reads the same at every screen width. A role with more than one value for a property
 * is a component the pages draw in more than one way. Colours that are not one of the theme's colour tokens are
 * recorded too. Art (SVG, canvas, the hero's field) is left out: it draws, it is not a component.
 */
import type { Page } from 'playwright-core'

/** Every distinct value seen, by role and property: `button:md › height` → `['2.5', …]`. */
export type Census = Record<string, string[]>

/** What one page gives: values by `role › property`, each with an example element. */
export type PageCensus = Record<string, Record<string, string>>

/** Measures the page as it is shown. Runs in the page; returns values keyed `role › property`. */
export function measure(page: Page): Promise<PageCensus> {
  return page.evaluate(() => {
    const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    /** A length in root units, to two places: the same design at 16 and at 16.5 px reads the same. */
    const rem = (v: string) =>
      v
        .split(' ')
        .map((p) => {
          const n = Number.parseFloat(p)
          return Number.isNaN(n) ? p : `${Math.round((n / root) * 100) / 100}`
        })
        .join(' ')
    const out: Record<string, Record<string, string>> = {}
    const put = (role: string, prop: string, value: string, el: Element) => {
      const key = `${role} › ${prop}`
      const bucket = out[key] ?? {}
      out[key] = bucket
      if (!(value in bucket)) {
        const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30)
        bucket[value] = `${location.pathname} ${el.localName}${el.id ? `#${el.id}` : ''} "${text}"`
      }
    }
    const art = (el: Element) => !!el.closest('svg, canvas, .hero-field, .cm-editor')
    const shown = (el: Element) => {
      if (!(el instanceof HTMLElement) || art(el)) return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && el.checkVisibility()
    }
    // A corner at least half the box's short side draws a pill, whatever its number (100px or 9999px): one shape.
    const radius = (cs: CSSStyleDeclaration, el: Element) => {
      const r = el.getBoundingClientRect()
      return Number.parseFloat(cs.borderTopLeftRadius) >= Math.min(r.width, r.height) / 2
        ? 'pill'
        : rem(cs.borderTopLeftRadius)
    }
    const pad = (cs: CSSStyleDeclaration) =>
      rem(`${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`)

    // Every element, shadow roots included.
    const all: Element[] = []
    const walk = (node: Document | ShadowRoot) => {
      for (const el of node.querySelectorAll('*')) {
        all.push(el)
        if (el.shadowRoot) walk(el.shadowRoot)
      }
    }
    walk(document)

    for (const el of all) {
      if (!shown(el) || !(el instanceof HTMLElement)) continue
      const cs = getComputedStyle(el)
      const size = rem(cs.fontSize)
      const cls = el.classList
      const tag = el.localName

      // Controls: a button's size is its role (data-size or the element's size attribute), its look the rest.
      const button =
        cls.contains('pm-button') ||
        cls.contains('pm-search-trigger') ||
        cls.contains('pm-code-btn') ||
        tag === 'pm-copy-button'
      if (button) {
        const role = `button:${el.dataset.size ?? el.getAttribute('size') ?? 'md'}${cls.contains('pm-fab') ? ':fab' : ''}${el.hasAttribute('data-icon') ? ':icon' : ''}`
        put(role, 'height', rem(`${el.getBoundingClientRect().height}px`), el)
        put(role, 'font-size', size, el)
        put('button', 'radius', radius(cs, el), el)
      }
      if (
        (tag === 'input' &&
          !['radio', 'checkbox', 'hidden', 'range'].includes(el.getAttribute('type') ?? '')) ||
        tag === 'select' ||
        tag === 'textarea'
      ) {
        put('field', 'height', rem(`${el.getBoundingClientRect().height}px`), el)
        put('field', 'radius', radius(cs, el), el)
        put('field', 'font-size', size, el)
      }
      if (cls.contains('pm-card')) {
        put(`card${el.dataset.size ? `:${el.dataset.size}` : ''}`, 'padding', pad(cs), el)
        put('card', 'radius', radius(cs, el), el)
        put('card', 'border', cs.borderTopWidth, el)
      }
      // Code: the block (its frame) and its text; inline code relative to the text around it.
      if (cls.contains('pm-code')) put('code block', 'radius', radius(cs, el), el)
      if (tag === 'pre') put('code block', 'font-size', size, el)
      if (tag === 'code' && !el.closest('pre') && el.parentElement) {
        const around = Number.parseFloat(getComputedStyle(el.parentElement).fontSize)
        const ratio = Math.round((Number.parseFloat(cs.fontSize) / around) * 100) / 100
        put('inline code', 'size to its text', `${ratio}`, el)
        put('inline code', 'padding', pad(cs), el)
        put('inline code', 'radius', radius(cs, el), el)
      }
      if (/^h[1-4]$/.test(tag)) {
        const where = el.closest('.pm-prose') ? 'in prose' : 'on a page'
        put(`${tag} ${where}`, 'font-size', size, el)
        const lh =
          Math.round((Number.parseFloat(cs.lineHeight) / Number.parseFloat(cs.fontSize)) * 100) /
          100
        put(`${tag} ${where}`, 'line-height', `${lh}`, el)
      }
      if (tag === 'p' && el.closest('main')) {
        put('text', 'font-size', size, el)
        const lh =
          Math.round((Number.parseFloat(cs.lineHeight) / Number.parseFloat(cs.fontSize)) * 100) /
          100
        put('text', 'line-height', `${lh}`, el)
      }
      if (cls.contains('pm-site-section'))
        put('section', 'padding', rem(`${cs.paddingTop} ${cs.paddingBottom}`), el)
    }

    // The space between one section's content and the next one's.
    const sections = [...document.querySelectorAll('main .pm-site-section, main > .pm-hero')]
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1]
      const b = sections[i]
      if (!a || !b) continue
      const last = [...a.children].filter(shown).at(-1)
      const first = [...b.children].filter(shown)[0]
      if (!last || !first) continue
      // Room that a box has for shadows and takes back with a negative margin is not seen.
      const room =
        Math.min(0, Number.parseFloat(getComputedStyle(last).marginBottom) || 0) +
        Math.min(0, Number.parseFloat(getComputedStyle(first).marginTop) || 0)
      const gap = first.getBoundingClientRect().top - last.getBoundingClientRect().bottom - room
      put('section', 'space between', `${Math.round((gap / root) * 4) / 4}`, b)
    }

    // Colours that are not one of the theme's colour tokens.
    const probe = document.createElement('i')
    document.body.append(probe)
    const tokens = new Set<string>(['rgba(0, 0, 0, 0)'])
    const sheetNames = new Set<string>()
    for (const sheet of document.styleSheets) {
      try {
        const scan = (rules: CSSRuleList) => {
          for (const r of rules) {
            if (r instanceof CSSStyleRule)
              for (const p of r.style) if (p.startsWith('--pm-color-')) sheetNames.add(p)
            if ('cssRules' in r && r.cssRules instanceof CSSRuleList) scan(r.cssRules)
          }
        }
        scan(sheet.cssRules)
      } catch {
        // A stylesheet of another origin: nothing of ours.
      }
    }
    for (const name of sheetNames) {
      probe.style.color = `var(${name})`
      tokens.add(getComputedStyle(probe).color)
    }
    probe.remove()
    for (const el of all) {
      // A colour in mid-transition (the table of contents following the scroll) is between two tokens, not a third.
      if (!shown(el) || el.getAnimations().length > 0) continue
      const cs = getComputedStyle(el)
      const own = [cs.color, cs.backgroundColor]
      if (Number.parseFloat(cs.borderTopWidth) > 0) own.push(cs.borderTopColor)
      for (const c of own) if (!tokens.has(c)) put('colour', 'not a token', c, el)
    }
    return out
  })
}

/** Folds pages into the census: every distinct value of each `role › property`, with where it was first seen. */
export function fold(into: Record<string, Record<string, string>>, page: PageCensus): void {
  for (const [key, values] of Object.entries(page)) {
    const bucket = into[key] ?? {}
    into[key] = bucket
    for (const [v, where] of Object.entries(values)) if (!(v in bucket)) bucket[v] = where
  }
}

/** The census as the ratchet file keeps it: the sorted values of each key. */
export const values = (folded: Record<string, Record<string, string>>): Census =>
  Object.fromEntries(
    Object.entries(folded)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => [k, Object.keys(v).sort()]),
  )
