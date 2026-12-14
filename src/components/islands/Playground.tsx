'use island'
import { onMount } from 'fyrqo'
import { beforeNavigate } from 'fyrqo/navigation'
import { RUNTIME } from '../../playground/protocol.ts'

/** The running playground (src/playground/app.ts's `Running`). */
interface Running {
  stop(): void
  dirty(): boolean
}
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
  // Leaving for another page of the site loses the reader's changes to the example: it asks first.
  let running: Running | undefined
  beforeNavigate(
    (nav) =>
      nav.to.pathname === '/playground' ||
      !running?.dirty() ||
      confirm('Leave the playground? Your changes to this example are lost.'),
  )
  onMount(() => {
    const root = document.getElementById('pg')
    let gone = false
    const url = `${RUNTIME}/playground.js`
    void import(url).then((m: unknown) => {
      if (!gone && root && isRuntime(m)) running = m.start(root)
    })
    return () => {
      gone = true
      running?.stop()
      running = undefined
    }
  })
  return null
}
