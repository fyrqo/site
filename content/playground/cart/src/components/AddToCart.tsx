import { useStore } from 'fyrqo/store'
import { cartStore } from '../stores/cart.ts'

export function AddToCart(props: { name: string }) {
  const cart = useStore(cartStore)
  return <button onClick={() => cart.add(props.name)}>Add {props.name}</button>
}
