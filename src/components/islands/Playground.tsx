'use island'
import { onMount } from 'fyrqo'
import { beforeNavigate } from 'fyrqo/navigation'
import { PLAYGROUND_ENTRY } from '../../generated/playground-entry.ts'
import type { Running } from '../../playground/app.ts'

/** What the playground's runtime module exports (src/playground/app.ts, built by scripts/build-playground.ts). */
interface Runtime {
  start(root: HTMLElement): Running
}
const isRuntime = (m: unknown): m is Runtime =>
  typeof m === 'object' && m !== null && typeof Reflect.get(m, 'start') === 'function'

/**
 * Starts the playground on /playground: a behaviour island that renders nothing. The editor, the compiler and the
 * preview's server are one module built apart from the site (public/playground/rt), loaded from here by address, so
 * none of them is in the site's own bundles and no other page loads a byte of them.
 */
export function Playground() {
  // Leaving for another page of the site loses the reader's changes to the example: it asks first. A navigation
  // that stays on this page (a #hash, the same address) loses nothing.
  let running: Running | undefined
  beforeNavigate((nav) =>
    nav.to.pathname === location.pathname && nav.to.search === location.search
      ? true
      : (running?.leave() ?? true),
  )
  onMount(() => {
    const root = document.getElementById('pg')
    const editor = document.getElementById('pg-editor')
    let gone = false
    // After the page is painted: the editor and the compiler are ten times its size.
    requestAnimationFrame(() =>
      setTimeout(() =>
        import(PLAYGROUND_ENTRY).then(
          (m: unknown) => {
            if (!gone && root && isRuntime(m)) running = m.start(root)
          },
          () => {
            // Offline, blocked, or a new deploy mid-visit: say so, with the way to try again.
            if (editor) editor.dataset.state = 'error'
          },
        ),
      ),
    )
    return () => {
      gone = true
      running?.stop()
      running = undefined
    }
  })
  return null
}
