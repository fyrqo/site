'use island'
import { followHeadings } from '@prismora/elements/utils/dom'
import { onMount } from 'fyrqo'

/** Marks the section being read in the "On this page" list (Prismora's `followHeadings`). */
export function TocSpy() {
  onMount(() => {
    const toc = document.querySelector('.pm-docs-toc .pm-toc')
    return toc ? followHeadings(toc) : undefined
  })
  return null
}
