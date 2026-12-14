import type { PageProps, RequestContext } from 'fyrqo'
import { notFound } from 'fyrqo/server'

const POSTS: Record<string, { title: string; body: string }> = {
  hello: { title: 'Hello, Fyrqo', body: 'Rendered on the server from a loader.' },
}

export const loader = ({ params, locals }: RequestContext<'/posts/[slug]'>) => {
  const post = POSTS[params.slug]
  if (!post) throw notFound()
  // src/hooks.ts put the visitor in locals before the loader ran.
  return { ...post, visitor: String(locals.visitor) }
}

export const head = ({ data }: { data: { title: string } }) => ({ title: data.title })

export default function Post({ data }: PageProps<'/posts/[slug]'>) {
  return (
    <article>
      <h1>{data.title}</h1>
      <p>{data.body}</p>
      <p>Read by {data.visitor}</p>
    </article>
  )
}
