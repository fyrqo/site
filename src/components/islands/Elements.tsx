import { onMount } from 'fyrqo'
import { afterNavigate } from 'fyrqo/navigation'
import { DEFINITIONS, undefinedTags } from '../../lib/elements.ts'
import { themeControls } from '../../lib/theme-controls.ts'

/**
 * Defines the Prismora elements of the page when they are needed: a behaviour island that renders nothing.
 *
 * Each element is its own chunk (`DEFINITIONS`), loaded only on a page that has one of its tags, once one of them is
 * near the screen; a page without Prismora elements loads none. It looks again after every client navigation, as
 * the next page may bring other tags. Until its definition arrives, an element is its server-rendered markup, which
 * Prismora's CSS draws (and which works without JavaScript where the element allows it).
 *
 * Interim: Fyrqo has no lazy definition of custom elements yet (the draft RFC in the core repo,
 * docs/rfcs/0027-custom-elements.md, proposes it). This island is what that would do for any app.
 */
export function Elements() {
  onMount(() => {
    const theme = themeControls()
    const started = new Set<string>()
    const near = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const tag = e.target.localName
          near.unobserve(e.target)
          if (!started.has(tag)) {
            started.add(tag)
            void DEFINITIONS[tag]?.()
          }
        }
      },
      // A screen ahead: the element is defined before it is scrolled to.
      { rootMargin: '100% 0px' },
    )
    const scan = () => {
      theme.attach()
      for (const tag of undefinedTags(document)) {
        if (started.has(tag)) continue
        for (const el of document.querySelectorAll(tag)) near.observe(el)
      }
    }
    scan()
    const off = afterNavigate(scan)
    return () => {
      theme.dispose()
      off()
      near.disconnect()
    }
  })
  return null
}
