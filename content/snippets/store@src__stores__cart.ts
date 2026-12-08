import { computed, signal } from 'fyrqo'
import { defineStore } from 'fyrqo/store'

export const cartStore = defineStore(
  'cart',
  () => {
    const ids = signal<string[]>([])
    const count = computed(() => ids.value.length)
    const add = (id: string) => (ids.value = [...ids.value, id])
    return { ids, count, add }
  },
  // Saved in IndexedDB, live in every open tab.
  { persist: { storage: 'indexeddb', sync: true } },
)
