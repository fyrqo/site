import { computed, signal } from 'fyrqo'
import { defineStore } from 'fyrqo/store'

export interface Todo {
  id: number
  title: string
  done: boolean
}

export const todosStore = defineStore(
  'todos',
  () => {
    const items = signal<Todo[]>([{ id: 1, title: 'Open the preview in a new tab', done: false }])
    const left = computed(() => items.value.filter((t) => !t.done).length)
    const add = (title: string) => {
      if (title.trim()) items.value = [...items.value, { id: Date.now(), title: title.trim(), done: false }]
    }
    const toggle = (id: number) => {
      items.value = items.value.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    }
    return { items, left, add, toggle }
  },
  // Saved under its own key; other tabs update live.
  { persist: { storage: 'local', key: 'playground:todos' } },
)
