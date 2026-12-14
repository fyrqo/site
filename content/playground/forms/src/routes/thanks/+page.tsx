import type { PageProps, RequestContext } from 'fyrqo'

export const loader = ({ url }: RequestContext<'/thanks'>) => ({ email: url.searchParams.get('email') ?? '' })

export default function Thanks({ data }: PageProps<'/thanks'>) {
  return (
    <main>
      <h1>Thanks</h1>
      <p>We'll write to {data.email}.</p>
      <a href="/">Back</a>
    </main>
  )
}
