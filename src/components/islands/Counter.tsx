import { signal } from 'fyrqo'

/** An island: it uses a signal and a click handler. */
export function Counter() {
  const count = signal(0)
  const add = () => count.value++
  return (
    <button type="button" class="pm-button" onClick={add}>
      Count: {count.value}
    </button>
  )
}
