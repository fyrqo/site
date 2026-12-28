import { docs } from '../generated/docs.ts'

/** A link to a page of the latest docs by its id: the address and title are the docs' own; no such page fails the build. */
export function docLink(id: string): { href: string; label: string } {
  const page = docs.find((d) => d.id === id)
  if (!page) throw new Error(`The site links to a docs page that does not exist: ${id}`)
  return { href: page.url, label: page.title }
}
