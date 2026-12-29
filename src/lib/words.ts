/** Lists and numbers as a sentence writes them, so a text that names a list follows it. */

/** All of them: "Bun, Node.js and Deno". */
export const listOf = (names: readonly string[]): string =>
  new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(names)

/** One of them: "TypeScript, Rust or Duoryn". */
export const oneOf = (names: readonly string[]): string =>
  new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(names)

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']

/** A count at the start of a heading: "Three" (from ten on, the figure). */
export const countWord = (n: number): string => NUMBERS[n] ?? String(n)
