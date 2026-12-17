import type { PmSegmented } from '@prismora/elements/segmented'
import type {} from '@prismora/elements/theme-switch'
import type { ThemeController } from './theme-controller.ts'

/** Share a controller across the page's switches and pickers. Load it when either first appears. */
export function themeControls() {
  let theme: ThemeController | undefined
  let unsubscribe = () => {}
  const surfaces = new Set<PmSegmented>()
  const attach = () => {
    if (!theme) return
    const controller = theme
    for (const s of document.querySelectorAll('pm-theme-switch')) s.controller = controller
    for (const picker of document.querySelectorAll<PmSegmented>(
      'pm-segmented[data-theme="surface"]',
    )) {
      if (surfaces.has(picker)) continue
      surfaces.add(picker)
      picker.value = controller.state.surface ?? 'flat'
      picker.addEventListener(
        'pm-change',
        (e) => void controller.set({ surface: e.detail.value ?? null }),
      )
    }
    // Pickers of a page that was left.
    for (const picker of surfaces) if (!picker.isConnected) surfaces.delete(picker)
  }
  // The controller comes with the first switch or picker that is defined: on a phone, whose switch is in
  // the closed menu, only once the menu opens. Until then a switch saves a choice by itself, where the controller
  // reads it.
  let stopped = false
  const start = async () => {
    if (theme || stopped) return
    const { ThemeController } = await import('./theme-controller.ts')
    if (theme || stopped) return
    theme = new ThemeController()
    unsubscribe = theme.subscribe((s) => {
      for (const picker of surfaces) picker.value = s.surface ?? 'flat'
    })
    attach()
  }
  void customElements.whenDefined('pm-theme-switch').then(start)
  void customElements.whenDefined('pm-segmented').then(start)
  return {
    attach,
    dispose() {
      stopped = true
      unsubscribe()
      theme?.dispose()
    },
  }
}
