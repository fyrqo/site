import { currentScope, effect, signal } from 'fyrqo'
import { defineStore } from 'fyrqo/store'

/** Language of code examples: TypeScript, or the same code with types stripped. */
export type CodeLang = 'ts' | 'js'

/**
 * The site's own display preference: the language of code examples, one global persisted store that every open tab
 * shares. The inline script in fyrqo.config.ts applies it before first paint, so there is no flash. Colour mode and
 * surface are Prismora's (its `ThemeController`, see the Theme island).
 */
export const prefsStore = defineStore(
  'prefs',
  () => {
    const codeLang = signal<CodeLang>('ts')
    if (typeof document !== 'undefined' && !currentScope()) {
      effect(() => {
        const root = document.documentElement
        if (codeLang.value === 'js') root.dataset.codeLang = 'js'
        else delete root.dataset.codeLang
        for (const b of document.querySelectorAll('[data-set-lang]'))
          b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === codeLang.value))
      })
    }
    return { codeLang }
  },
  { persist: { version: 1 } },
)
