'use island'
import { onMount } from 'fyrqo'
import { RUNTIME } from '../../playground/protocol.ts'

/** What the playground's runtime module exports (src/playground/app.ts, built by scripts/build-playground.ts). */
interface Runtime {
  start(root: HTMLElement): () => void
}
const isRuntime = (m: unknown): m is Runtime =>
  typeof m === 'object' && m !== null && typeof Reflect.get(m, 'start') === 'function'

/**
 * Starts the playground on /playground: a behaviour island that renders nothing. The editor, the compiler and the
 * preview's server are one module built apart from the site (public/playground/rt), loaded from here by address, so
 * none of them is in the site's own bundles and no other page loads a byte of them.
 */
export function Playground() {
  onMount(() => {
    const root = document.getElementById('pg')
    let stop: (() => void) | undefined
    let gone = false
    const url = `${RUNTIME}/playground.js`
    void import(url).then((m: unknown) => {
      if (!gone && root && isRuntime(m)) stop = m.start(root)
    })
    return () => {
      gone = true
      stop?.()
    }
  })
  return null
}
