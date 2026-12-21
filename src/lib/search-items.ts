import '@prismora/elements/command'
import type { CommandItem } from '@prismora/elements/command'
import { registerIcons } from '@prismora/elements/icon'
import { arrowRight, fileText } from '@prismora/icons'

registerIcons([fileText, arrowRight])

/** A page from `/search.json`. */
export interface Entry {
  url: string
  title: string
  section: string
  description: string
  headings: string[]
}

/**
 * A docs page as a palette item: its section over its title, its description under it, a page icon before and an
 * arrow after (the palette's `group-display="inline"` keeps the best match first instead of grouping by section).
 * Found by its headings too, the words a reader looks for.
 */
export const item = (e: Entry): CommandItem => ({
  value: e.url,
  label: e.title,
  group: e.section,
  description: e.description,
  icon: fileText.name,
  iconEnd: arrowRight.name,
  keywords: e.headings,
  href: e.url,
})
