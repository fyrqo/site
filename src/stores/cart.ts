import { computed, signal } from 'fyrqo'
import { defineStore } from 'fyrqo/store'

export interface Product {
  id: string
  name: string
  price: number
  tone: string
}

export interface Line {
  id: string
  qty: number
}

export const PRODUCTS: Product[] = [
  { id: 'ember-tee', name: 'Ember tee', price: 24, tone: 'accent' },
  { id: 'spark-mug', name: 'Spark mug', price: 14, tone: 'secondary' },
  { id: 'island-cap', name: 'Island cap', price: 19, tone: 'info' },
  { id: 'signal-sticker', name: 'Signal stickers', price: 5, tone: 'success' },
]

const byId = new Map(PRODUCTS.map((p) => [p.id, p]))

/** Saved in IndexedDB and kept in sync between every open tab. */
export const cartStore = defineStore(
  'cart',
  () => {
    const lines = signal<Line[]>([])
    const count = computed(() => lines.value.reduce((n, l) => n + l.qty, 0))
    const total = computed(() =>
      lines.value.reduce((n, l) => n + l.qty * (byId.get(l.id)?.price ?? 0), 0),
    )
    const add = (id: string) => {
      const found = lines.value.some((l) => l.id === id)
      lines.value = found
        ? lines.value.map((l) => (l.id === id ? { ...l, qty: l.qty + 1 } : l))
        : [...lines.value, { id, qty: 1 }]
    }
    const decrement = (id: string) => {
      lines.value = lines.value.flatMap((l) =>
        l.id !== id ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : [],
      )
    }
    const clear = () => {
      lines.value = []
    }
    return { lines, count, total, add, decrement, clear, product: (id: string) => byId.get(id) }
  },
  { persist: { storage: 'indexeddb', key: 'fyrqo-site:cart', version: 1, pick: ['lines'] } },
)
