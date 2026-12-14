import { computed, signal } from 'fyrqo'
import { defineStore } from 'fyrqo/store'

export const cartStore = defineStore('cart', () => {
  const items = signal<string[]>([])
  const count = computed(() => items.value.length)
  const add = (name: string) => {
    items.value = [...items.value, name]
  }
  return { items, count, add }
})
