import { trash2 } from '@prismora/icons'
import { computed, For, signal } from 'fyrqo'
import { searchParam, useStore } from 'fyrqo/store'
import { todosStore } from '../../stores/todos.ts'
import { Icon } from '../Icon.tsx'

const FILTERS = ['all', 'active', 'done'] as const

/** localStorage-backed todos; the filter lives in the URL (?filter=done). */
export function TodoDemo() {
  const todos = useStore(todosStore)
  const filter = searchParam('filter', 'all')
  const draft = signal('')
  const shown = computed(() =>
    todos.items.value.filter((t) =>
      filter.value === 'active' ? !t.done : filter.value === 'done' ? t.done : true,
    ),
  )
  return (
    <div class="todo-demo">
      <form
        class="todo-form"
        onSubmit={(e) => {
          e.preventDefault()
          todos.add(draft.value)
          draft.value = ''
        }}
      >
        <input
          class="todo-input"
          placeholder="What needs doing?"
          aria-label="New todo"
          value={draft.value}
          onInput={(e) => (draft.value = (e.target as HTMLInputElement).value)}
        />
        <button class="pm-button" data-variant="solid" type="submit">
          Add
        </button>
      </form>
      <ul class="todo-list">
        <For each={shown.value}>
          {(t) => (
            <li class={{ done: t.done }}>
              <label>
                <input type="checkbox" checked={t.done} onChange={() => todos.toggle(t.id)} />
                <span>{t.title}</span>
              </label>
              <button
                type="button"
                class="icon-btn"
                aria-label={`Delete ${t.title}`}
                onClick={() => todos.remove(t.id)}
              >
                <Icon data={trash2} />
              </button>
            </li>
          )}
        </For>
      </ul>
      <footer class="todo-footer">
        <span>{todos.left.value} left</span>
        <fieldset class="seg">
          <legend class="sr-only">Filter</legend>
          <For each={[...FILTERS]}>
            {(f) => (
              <button
                type="button"
                class="seg-btn"
                aria-pressed={filter.value === f ? 'true' : 'false'}
                onClick={() => (filter.value = f)}
              >
                {f}
              </button>
            )}
          </For>
        </fieldset>
        <button
          type="button"
          class="pm-button"
          data-variant="ghost"
          data-size="sm"
          onClick={todos.clearDone}
        >
          Clear done
        </button>
      </footer>
    </div>
  )
}
