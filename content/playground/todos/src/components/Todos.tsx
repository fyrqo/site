import { computed, For, signal } from 'fyrqo'
import { searchParam, useStore } from 'fyrqo/store'
import { todosStore } from '../stores/todos.ts'

export function Todos() {
  const todos = useStore(todosStore)
  const filter = searchParam('filter', 'all')
  const draft = signal('')
  const shown = computed(() =>
    todos.items.value.filter((t) => filter.value === 'all' || (filter.value === 'done') === t.done),
  )
  return (
    <section>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          todos.add(draft.value)
          draft.value = ''
        }}
      >
        <input value={draft.value} onInput={(e) => (draft.value = e.currentTarget.value)} aria-label="New todo" placeholder="What needs doing?" />
        <button type="submit">Add</button>
      </form>
      <ul>
        <For each={shown.value}>
          {(t) => (
            <li>
              <label>
                <input type="checkbox" checked={t.done} onChange={() => todos.toggle(t.id)} /> {t.title}
              </label>
            </li>
          )}
        </For>
      </ul>
      <p>
        {todos.left.value} left ·{' '}
        <For each={['all', 'open', 'done']}>
          {(f) => (
            <button aria-pressed={filter.value === f} onClick={() => (filter.value = f)}>
              {f}
            </button>
          )}
        </For>
      </p>
    </section>
  )
}
