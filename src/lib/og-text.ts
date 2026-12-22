/** The words of a link preview card (src/og.tsx), from a page's own title and description. */

/**
 * A page's title without the brand ("Routing · Fyrqo", "Routing · Fyrqo 0.6", "Fyrqo: ship HTML…"): the card shows
 * that once, in its header, and an older docs version in its badge. What follows "Fyrqo:" starts a sentence; any
 * other title is as its page wrote it (`fyrqo/server` is an import, not a word to capitalise).
 */
export function cardTitle(title: string): string {
  const own = title.replace(/\s*[·|–—]\s*Fyrqo(?:\s+\d+\.\d+)?\s*$/, '')
  const sentence = /^Fyrqo:\s*(\S.*)$/s.exec(own)?.[1]
  return sentence ? sentence.charAt(0).toUpperCase() + sentence.slice(1) : own
}

/** `text` in at most `max` characters, cut after a whole word (one long word, an address say, is cut inside). */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text
  const room = text.slice(0, max - 1)
  const end = text.charAt(room.length) === ' ' ? room.length : room.lastIndexOf(' ')
  return `${(end > 0 ? room.slice(0, end) : room).replace(/[\s,;:.–—-]+$/, '')}…`
}
