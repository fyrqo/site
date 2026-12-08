'use island'
import { onMount } from 'fyrqo'
import { useStore } from 'fyrqo/store'
import { type CodeLang, prefsStore } from '../../stores/prefs.ts'

/**
 * A behaviour island: renders nothing and wires every static, server-highlighted code block
 * on the page with one delegated listener: copy buttons, and the site-wide TSX ⇄ JSX switch.
 */
export function CodeCopy() {
  const prefs = useStore(prefsStore)
  onMount(() => {
    const onClick = async (event: Event) => {
      const target = event.target as Element | null
      const lang = target?.closest?.('[data-set-lang]')?.getAttribute('data-set-lang')
      if (lang) {
        prefs.codeLang.value = lang as CodeLang
        return
      }
      const button = target?.closest?.('[data-copy]')
      const block = button?.closest('.pm-code')
      // Copy the version that is showing.
      const shown = block?.querySelector(`[data-v="${prefs.codeLang.value}"] pre`)
      const code = (shown ?? block?.querySelector('pre'))?.textContent
      if (!button || code == null) return
      try {
        await navigator.clipboard.writeText(code)
        button.textContent = 'Copied'
      } catch {
        button.textContent = 'Press ⌘C'
      }
      button.setAttribute('aria-pressed', 'true')
      setTimeout(() => {
        button.textContent = 'Copy'
        button.removeAttribute('aria-pressed')
      }, 1600)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  })
  return null
}
