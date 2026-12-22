import { expect, test } from 'bun:test'
import { cardTitle, clip } from '../src/lib/og-text.ts'

test('a card shows the title without the brand, and an import as it is written', () => {
  expect(cardTitle('Routing · Fyrqo')).toBe('Routing')
  expect(cardTitle('Routing · Fyrqo 0.6')).toBe('Routing')
  expect(cardTitle('Fyrqo: ship HTML, not JavaScript')).toBe('Ship HTML, not JavaScript')
  expect(cardTitle('fyrqo/server · Fyrqo')).toBe('fyrqo/server')
  expect(cardTitle('Fyrqo')).toBe('Fyrqo')
})

test('a long text is cut after a whole word, within its length', () => {
  const text =
    'Compiled signals, inferred islands and global stores, with no JavaScript by default.'
  expect(clip(text, 200)).toBe(text)
  expect(clip(text, 40)).toBe('Compiled signals, inferred islands and…')
  expect(clip(text, 18)).toBe('Compiled signals…')
  for (let max = 10; max < text.length; max++) {
    const cut = clip(text, max)
    expect(cut.length).toBeLessThanOrEqual(max)
    expect(text.startsWith(cut.slice(0, -1))).toBe(true)
    expect(text.charAt(cut.length - 1)).toMatch(/[\s,;:.]/)
  }
  expect(clip('a'.repeat(50), 20)).toBe(`${'a'.repeat(19)}…`)
})
