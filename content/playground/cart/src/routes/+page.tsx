import { AddToCart } from '../components/AddToCart.tsx'
import { CartBadge } from '../components/CartBadge.tsx'
import '../app.css'

export default function Shop() {
  return (
    <main>
      <CartBadge />
      <h1>Shop</h1>
      <AddToCart name="Ember tee" />
      <AddToCart name="Spark mug" />
    </main>
  )
}
