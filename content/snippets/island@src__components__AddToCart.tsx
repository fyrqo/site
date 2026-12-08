import { useStore } from 'fyrqo/store'
import { cartStore } from '../stores/cart.ts'

// Uses a store and a click handler, so the compiler makes it an island.
export function AddToCart(props: { id: string }) {
  const cart = useStore(cartStore)
  return <button onClick={() => cart.add(props.id)}>Add to cart · {cart.count.value}</button>
}
