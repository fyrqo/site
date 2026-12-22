/**
 * The playground's regions as the page's HTML and the running app (layout.ts) share them. Until the app runs,
 * src/styles/playground.css puts each region at the same place.
 */

/** Below this width the regions are views of one column (the style sheet asks the same). */
export const NARROW = '(width < 48rem)'

/** Percent the first pane of each split view takes, until the reader changes it. */
export const SIZES = { side: 20, split: 50, terminal: 72 } as const
