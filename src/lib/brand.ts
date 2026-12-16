/** The brand's colours (the brand page, the theme's seeds, the logo, the app icon and the link previews read these). */
export const BRAND = {
  ember: '#FF8A00',
  flame: '#FF6A00',
  magenta: '#FF2D75',
  ink: '#16121C',
  paper: '#FFFAF5',
} as const

/** The Fyrqo spark: three settled shards and one lifted, lit shard (an island), on a 64-unit tile. */
export const SPARK =
  'M27.7 33.7V12.7Q20.2 26.2 6.7 33.7ZM27.7 36.3V57.3Q20.2 43.8 6.7 36.3ZM30.3 36.3V57.3Q37.8 43.8 51.3 36.3Z'
export const ISLAND = 'M34 30V9Q41.5 22.5 55 30Z'

/** The ember gradient's stops, top left to bottom right. */
export const GRADIENT: readonly [offset: number, colour: string][] = [
  [0, BRAND.ember],
  [0.5, BRAND.flame],
  [1, BRAND.magenta],
]
