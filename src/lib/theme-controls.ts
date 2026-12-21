import { ThemeController } from '@prismora/elements/theme'
import '@prismora/elements/theme-switch'
import { afterNavigate } from 'fyrqo/navigation'

// One controller handles both switches and storage events for the lifetime of the document.
const theme = new ThemeController()
function attach() {
  for (const control of document.querySelectorAll('pm-theme-switch')) control.controller = theme
}
attach()
afterNavigate(attach)
