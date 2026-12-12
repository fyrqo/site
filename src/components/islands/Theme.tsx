'use island'
import type { PmSegmented } from '@prismora/elements/segmented'
import type {} from '@prismora/elements/theme-switch'
import { onMount } from 'fyrqo'
import { afterNavigate } from 'fyrqo/navigation'
import type { ThemeController } from '../../lib/theme-controller.ts'

/**
 * The site's colour mode and surface are Prismora's: one `ThemeController` saves them (where Prismora's no-flash
 * script in fyrqo.config.ts reads them before first paint), animates the change and follows other tabs. This
 * behaviour island hands it to every `<pm-theme-switch>` of the page, and drives every `<pm-segmented
 * data-theme="surface">` (the showcase's surface picker). It renders nothing; the elements themselves are defined
 * by the Elements island when they come into view.
 */
export function Theme() {
  onMount(() => {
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
        // Read from the element: its events are not typed on addEventListener (a Prismora finding, fixed for 0.10).
        picker.addEventListener(
          'pm-change',
          () => void controller.set({ surface: picker.value ?? null }),
        )
      }
      // Pickers of a page that was left.
      for (const picker of surfaces) if (!picker.isConnected) surfaces.delete(picker)
    }
    // The controller (3.4 KB) comes with the first switch or picker that is defined: on a phone, whose switch is in
    // the closed menu, only once the menu opens. Until then a switch saves a choice by itself, where the controller
    // reads it.
    let stopped = false
    const start = async () => {
      if (theme) return
      const { ThemeController } = await import('../../lib/theme-controller.ts')
      if (theme || stopped) return
      theme = new ThemeController()
      unsubscribe = theme.subscribe((s) => {
        for (const picker of surfaces) picker.value = s.surface ?? 'flat'
      })
      attach()
    }
    void customElements.whenDefined('pm-theme-switch').then(start)
    void customElements.whenDefined('pm-segmented').then(start)
    const off = afterNavigate(attach)
    return () => {
      stopped = true
      off()
      unsubscribe()
      theme?.dispose()
    }
  })
  return null
}
