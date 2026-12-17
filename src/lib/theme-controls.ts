import type {} from '@prismora/elements/theme-switch'
import type { ThemeController } from './theme-controller.ts'

/** Share the controller across header switches. On phones it waits for the menu to open. */
export function themeControls() {
  let theme: ThemeController | undefined
  let stopped = false
  const attach = () => {
    if (!theme) return
    for (const control of document.querySelectorAll('pm-theme-switch')) control.controller = theme
  }
  // Until the controller loads, a switch saves the choice where the controller will read it.
  void customElements.whenDefined('pm-theme-switch').then(async () => {
    if (stopped) return
    const { ThemeController } = await import('./theme-controller.ts')
    if (stopped) return
    theme = new ThemeController()
    attach()
  })
  return {
    attach,
    dispose() {
      stopped = true
      theme?.dispose()
    },
  }
}
