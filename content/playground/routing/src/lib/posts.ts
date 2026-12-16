export interface Post {
  slug: string
  title: string
  body: string
}

export const POSTS: Post[] = [
  { slug: 'hello', title: 'Hello, Fyrqo', body: 'Rendered on the server from a loader.' },
  { slug: 'islands', title: 'Islands', body: 'Only interactive components ship code.' },
]
