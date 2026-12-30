import type { PageProps, RequestContext } from 'fyrqo'
import { AddToCart } from '../../../components/AddToCart.tsx'
import { getProduct } from '../../../lib/products.ts'

export const loader = ({ params }: RequestContext<'/products/[id]'>) => getProduct(params.id)

export default function Product({ data }: PageProps<'/products/[id]'>) {
  return (
    <main>
      <h1>{data.name}</h1> {/* HTML: 0 KB */}
      <p>{data.description}</p> {/* HTML: 0 KB */}
      <AddToCart id={data.id} /> {/* island: loads when visible */}
    </main>
  )
}
