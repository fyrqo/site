import { useStore } from 'fyrqo/store'
import { cartStore } from '../stores/cart.ts'

export function CartBadge() {
  const cart = useStore(cartStore)
  return <p>Cart: {cart.count.value} item(s)</p>
}
