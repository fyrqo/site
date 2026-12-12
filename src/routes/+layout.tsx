import type { LayoutProps } from 'fyrqo'
import { CodeCopy } from '../components/islands/CodeCopy.tsx'
import { Elements } from '../components/islands/Elements.tsx'
import { Theme } from '../components/islands/Theme.tsx'
import { SiteFooter } from '../components/SiteFooter.tsx'
import { SiteHeader } from '../components/SiteHeader.tsx'

export const head = {
  title: 'Fyrqo',
  description: 'A TypeScript web framework that ships HTML, not JavaScript.',
}

export default function Layout(props: LayoutProps) {
  return (
    <>
      <a class="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader url={props.url} />
      <main id="main">{props.children}</main>
      <SiteFooter />
      <CodeCopy client:idle />
      <Theme client:idle />
      <Elements client:idle />
    </>
  )
}
