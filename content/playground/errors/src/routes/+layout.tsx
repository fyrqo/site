import type { LayoutProps } from 'fyrqo'
import '../app.css'

export default function Layout(props: LayoutProps) {
  return (
    <>
      <nav>
        <a href="/">Home</a>
        <a href="/broken">A page that throws</a>
        <a href="/nowhere">A missing page</a>
      </nav>
      <main>{props.children}</main>
    </>
  )
}
