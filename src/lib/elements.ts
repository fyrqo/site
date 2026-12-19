/**
 * Each tag triggers the import for its feature when it approaches the viewport. The playground's
 * file tree and its menu always work together. Search loads pm-command on first open.
 */
export const DEFINITIONS: Record<string, () => Promise<unknown>> = {
  'pm-code-block': () => import('@prismora/elements/code-block'),
  'pm-combobox': () => import('@prismora/elements/combobox'),
  'pm-copy-button': () => import('@prismora/elements/copy-button'),
  'pm-nav-filter': () => import('@prismora/elements/nav-filter'),
  'pm-segmented': () => import('@prismora/elements/segmented'),
  'pm-splitter': () => import('@prismora/elements/splitter'),
  'pm-tabs': () => import('@prismora/elements/tabs'),
  'pm-theme-switch': () => import('@prismora/elements/theme-switch'),
  'pm-toc': () => import('@prismora/elements/toc'),
  'pm-tree': () => import('../playground/file-tree-elements.ts'),
}
