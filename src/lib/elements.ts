/**
 * Each tag triggers the import for its feature when it approaches the viewport. The playground's
 * file tree and its menu always work together. Search loads pm-command on first open.
 */
export const DEFINITIONS = {
  'pm-code-block': '@prismora/elements/code-block',
  'pm-combobox': '@prismora/elements/combobox',
  'pm-copy-button': '@prismora/elements/copy-button',
  'pm-nav-filter': '@prismora/elements/nav-filter',
  'pm-segmented': './src/playground/pane-elements.ts',
  'pm-splitter': './src/playground/pane-elements.ts',
  'pm-tabs': '@prismora/elements/tabs',
  'pm-theme-switch': './src/lib/theme-controls.ts',
  'pm-toc': '@prismora/elements/toc',
  'pm-tree': './src/playground/file-tree-elements.ts',
}
