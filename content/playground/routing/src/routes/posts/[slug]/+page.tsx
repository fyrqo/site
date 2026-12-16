import type { PageProps, RequestContext } from 'fyrqo'
import { notFound } from 'fyrqo/server'
import { POSTS } from '../../../lib/posts.ts'

export const loader = ({ params }: RequestContext<'/posts/[slug]'>) => {
  const post = POSTS.find((p) => p.slug === params.slug)
  if (!post) throw notFound()
  return post
}

export const head = ({ data }: { data: ReturnType<typeof loader> }) => ({ title: data.title })

export default function Post({ data }: PageProps<'/posts/[slug]'>) {
  return (
    <article>
      <h1>{data.title}</h1>
      <p>{data.body}</p>
    </article>
  )
}
