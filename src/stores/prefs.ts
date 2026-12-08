import { currentScope, effect, signal } from 'fyrqo'
import { defineStore } from 'fyrqo/store'

export type Mode = 'light' | 'dark' | 'system'
/** Language of code examples: TypeScript, or the same code with types stripped. */
export type CodeLang = 'ts' | 'js'
export type Surface = 'flat' | 'glass' | 'gradient' | 'neumorphic' | 'outline'

export const SURFACES: Surface[] = ['flat', 'glass', 'gradient', 'neumorphic', 'outline']

/**
 * Site-wide display preferences: one global, persisted store.
 * The header, the showcase and every open tab share it. The inline script in
 * fyrqo.config.ts applies the saved values before first paint, so there is no flash.
 */
export const prefsStore = defineStore(
  'prefs',
  () => {
    const mode = signal<Mode>('system')
    const surface = signal<Surface>('flat')
    const codeLang = signal<CodeLang>('ts')
    if (typeof document !== 'undefined' && !currentScope()) {
      effect(() => {
        const root = document.documentElement
        if (mode.value === 'system') delete root.dataset.mode
        else root.dataset.mode = mode.value
        root.dataset.surface = surface.value
        if (codeLang.value === 'js') root.dataset.codeLang = 'js'
        else delete root.dataset.codeLang
        for (const b of document.querySelectorAll('[data-set-lang]'))
          b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === codeLang.value))
      })
    }
    return { mode, surface, codeLang }
  },
  { persist: { version: 1 } },
)

/** Runs `fn` inside a View Transition when the browser has them. */
export function transition(fn: () => void): void {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => ViewTransition }
  if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    doc.startViewTransition(fn).finished.catch(() => {})
  else fn()
}
