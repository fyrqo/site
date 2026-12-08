import { computed, signal } from 'fyrqo'
import { defineStore } from 'fyrqo/store'

/** The home page demo: two separate islands, one store, saved and synced across tabs. */
export const sparkStore = defineStore(
  'spark',
  () => {
    const count = signal(0)
    const level = computed(() => Math.min(count.value, 24) / 24)
    const ignite = () => {
      count.value++
    }
    const reset = () => {
      count.value = 0
    }
    return { count, level, ignite, reset }
  },
  { persist: { storage: 'local', sync: true } },
)
