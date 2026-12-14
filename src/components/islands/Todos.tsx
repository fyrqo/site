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
    <div class="pm-stack pm-gap-4" data-test="todo-demo">
      <form
        class="pm-cluster pm-gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          todos.add(draft.value)
          draft.value = ''
        }}
      >
        <input
          class="pm-input pm-grow"
          data-test="todo-input"
          placeholder="What needs doing?"
          aria-label="New todo"
          value={draft.value}
          onInput={(e) => (draft.value = (e.target as HTMLInputElement).value)}
        />
        <button class="pm-button" data-variant="solid" type="submit">
          Add
        </button>
      </form>
      <ul
        class="pm-list"
        data-test="todo-list" /* biome-ignore lint/a11y/noRedundantRoles: Safari drops list semantics under list-style: none, and Prismora resets only role="list" lists */
        role="list"
        aria-label="Todos"
      >
        <For each={shown.value}>
          {(t) => (
            <li class="pm-list-item">
              <label class="pm-list-main pm-check-label">
                <input
                  type="checkbox"
                  class="pm-checkbox"
                  checked={t.done}
                  onChange={() => todos.toggle(t.id)}
                />
                {t.done ? <s class="pm-muted">{t.title}</s> : <span>{t.title}</span>}
              </label>
              <span class="pm-list-end">
                <button
                  type="button"
                  class="pm-button"
                  data-variant="ghost"
                  data-size="sm"
                  data-icon
                  aria-label={`Delete ${t.title}`}
                  onClick={() => todos.remove(t.id)}
                >
                  <Icon data={trash2} />
                </button>
              </span>
            </li>
          )}
        </For>
      </ul>
      <footer class="pm-cluster pm-justify-between pm-gap-3" data-test="todo-footer">
        <span class="pm-muted pm-text-sm">{todos.left.value} left</span>
        {/* Prismora's segmented control in its plain-HTML form: one filter at a time (radios). */}
        <div class="pm-segmented" data-size="sm" role="radiogroup" aria-label="Filter">
          <For each={[...FILTERS]}>
            {(f) => (
              // biome-ignore lint/a11y/useSemanticElements: Prismora's plain-HTML segmented control: buttons as radios
              <button
                type="button"
                class="pm-segment"
                role="radio"
                aria-checked={filter.value === f ? 'true' : 'false'}
                onClick={() => (filter.value = f)}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            )}
          </For>
        </div>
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
