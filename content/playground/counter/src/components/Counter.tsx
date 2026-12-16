import { computed, signal } from 'fyrqo'

export function Counter(props: { start: number }) {
  const count = signal(props.start)
  const double = computed(() => count.value * 2)
  return (
    <p>
      <button aria-label="Decrease" onClick={() => count.value--}>
        -
      </button>{' '}
      <strong aria-live="polite">{count.value}</strong>{' '}
      <button aria-label="Increase" onClick={() => count.value++}>
        +
      </button>{' '}
      doubled: {double.value}
    </p>
  )
}
