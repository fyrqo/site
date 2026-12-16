/**
 * The Prismora elements the site's pages use, each with the import that defines it. One dynamic import each, so the
 * build puts every element in its own chunk (Lit and Prismora's base in one shared chunk), and a page loads only the
 * ones it has. `pm-command` is not here: the search island loads it when search is first opened.
 */
export const DEFINITIONS: Record<string, () => Promise<unknown>> = {
  'pm-code-block': () => import('@prismora/elements/code-block'),
  'pm-combobox': () => import('@prismora/elements/combobox'),
  'pm-context-menu': () => import('@prismora/elements/context-menu'),
  'pm-copy-button': () => import('@prismora/elements/copy-button'),
  'pm-menu': () => import('@prismora/elements/menu'),
  'pm-nav-filter': () => import('@prismora/elements/nav-filter'),
  'pm-segmented': () => import('@prismora/elements/segmented'),
  'pm-splitter': () => import('@prismora/elements/splitter'),
  'pm-tabs': () => import('@prismora/elements/tabs'),
  'pm-theme-switch': () => import('@prismora/elements/theme-switch'),
  'pm-toc': () => import('@prismora/elements/toc'),
  'pm-tree': () => import('@prismora/elements/tree'),
}

/** The tags of `DEFINITIONS` that are in `root` and not defined yet. */
export function undefinedTags(root: ParentNode): string[] {
  return Object.keys(DEFINITIONS).filter(
    (tag) => !customElements.get(tag) && root.querySelector(tag) !== null,
  )
}
