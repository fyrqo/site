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
    const items = signal<Todo[]>([
      { id: 1, title: 'Read the islands guide', done: true },
      { id: 2, title: 'Open this page in a second tab', done: false },
      { id: 3, title: 'Deploy to the edge', done: false },
    ])
    const left = computed(() => items.value.filter((t) => !t.done).length)
    const add = (title: string) => {
      const t = title.trim()
      if (t) items.value = [...items.value, { id: Date.now(), title: t, done: false }]
    }
    const toggle = (id: number) => {
      items.value = items.value.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    }
    const remove = (id: number) => {
      items.value = items.value.filter((t) => t.id !== id)
    }
    const clearDone = () => {
      items.value = items.value.filter((t) => !t.done)
    }
    return { items, left, add, toggle, remove, clearDone }
  },
  { persist: { storage: 'local', version: 1 } },
)
