/**
 * Each tag triggers the import for its feature when it approaches the viewport. The playground controls
 * share a module on that route. Search loads pm-command on first open.
 */
const WORKSPACE = './src/playground/controls.ts'

export const DEFINITIONS = {
  'pm-code-block': '@prismora/elements/code-block',
  'pm-combobox': '@prismora/elements/combobox',
  'pm-copy-button': WORKSPACE,
  'pm-nav-filter': '@prismora/elements/nav-filter',
  'pm-segmented': WORKSPACE,
  'pm-splitter': WORKSPACE,
  'pm-tabs': '@prismora/elements/tabs',
  'pm-theme-switch': './src/lib/theme-controls.ts',
  'pm-toc': '@prismora/elements/toc',
  'pm-tree': WORKSPACE,
}
