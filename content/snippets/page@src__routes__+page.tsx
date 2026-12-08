import { AddToCart } from '../components/AddToCart.tsx'
import { getProduct } from '../lib/products.ts'

export const loader = ({ params }) => getProduct(params.id)

export default function Product({ data }) {
  return (
    <main>
      <h1>{data.name}</h1> {/* HTML: 0 KB */}
      <p>{data.description}</p> {/* HTML: 0 KB */}
      <AddToCart id={data.id} /> {/* island: loads when visible */}
    </main>
  )
}
