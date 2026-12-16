import { For } from 'fyrqo'
import { POSTS } from '../lib/posts.ts'

export const head = { title: 'Posts' }

export default function Posts() {
  return (
    <>
      <h1>Posts</h1>
      <ul>
        <For each={POSTS}>{(p) => <li><a href={`/posts/${p.slug}`}>{p.title}</a></li>}</For>
      </ul>
    </>
  )
}
