import { computed, signal } from 'fyrqo'

export function Counter(props: { start: number }) {
  const count = signal(props.start)
  const double = computed(() => count.value * 2)
  return (
    <p>
      <button onClick={() => count.value--}>-</button> <strong>{count.value}</strong>{' '}
      <button onClick={() => count.value++}>+</button> doubled: {double.value}
    </p>
  )
}
