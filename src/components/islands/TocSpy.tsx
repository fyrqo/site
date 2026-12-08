'use island'
import { onMount } from 'fyrqo'

/** Marks the heading being read in the "On this page" list (aria-current). */
export function TocSpy() {
  onMount(() => {
    const links = new Map<string, Element>()
    for (const a of document.querySelectorAll('.pm-toc a[href^="#"]'))
      links.set(a.getAttribute('href')?.slice(1) ?? '', a)
    const headings = [...document.querySelectorAll('.doc-body :is(h2, h3)[id]')]
    if (headings.length === 0) return
    const visible = new Set<Element>()
    const mark = () => {
      const first = headings.find((h) => visible.has(h)) ?? null
      if (!first) return
      for (const [id, a] of links) {
        if (id === first.id) a.setAttribute('aria-current', 'true')
        else a.removeAttribute('aria-current')
      }
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target)
          else visible.delete(e.target)
        }
        mark()
      },
      { rootMargin: '-72px 0px -55% 0px' },
    )
    for (const h of headings) io.observe(h)
    return () => io.disconnect()
  })
  return null
}
