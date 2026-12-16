import type { LayoutProps } from 'fyrqo'
import { NavState } from '../components/NavState.tsx'
import '../app.css'

export default function Layout(props: LayoutProps) {
  return (
    <>
      <nav>
        <a href="/">Home</a>
        <a href="/slow">A slow page</a>
      </nav>
      <NavState />
      <main>{props.children}</main>
    </>
  )
}
