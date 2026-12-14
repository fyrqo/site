import type { LayoutProps } from 'fyrqo'
import '../app.css'

export default function Layout(props: LayoutProps) {
  return (
    <>
      <nav>
        <a href="/">All posts</a>
        <a href="/posts/hello">Hello</a>
        <a href="/posts/nope">A missing post</a>
      </nav>
      <main>{props.children}</main>
    </>
  )
}
