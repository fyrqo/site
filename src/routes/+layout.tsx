import '@prismora/fonts/dm-sans.css'
import '@prismora/fonts/space-grotesk.css'
import '@prismora/fonts/fira-code.css'
import '@prismora/elements/css/foundation-core.css'
import '../styles/theme.css'
import '../site.css'
import type { LayoutProps } from 'fyrqo'
import { Elements } from '../components/islands/Elements.tsx'
import { SiteFooter } from '../components/SiteFooter.tsx'
import { SiteHeader } from '../components/SiteHeader.tsx'
import { isApp, TAGLINE } from '../lib/site.ts'

export const head = {
  title: 'Fyrqo',
  description: TAGLINE,
}

/** One shell for every page; an app page (the playground) fills the window, with no header, footer or skip link. */
export default function Layout(props: LayoutProps) {
  const app = isApp(props.url)
  return (
    <div class="pm-shell">
      <div class="pm-page-progress" aria-hidden="true" />
      {app ? null : (
        <>
          <a class="pm-skip-link" href="#main">
            Skip to content
          </a>
          <SiteHeader url={props.url} />
        </>
      )}
      <main id="main">{props.children}</main>
      {app ? null : <SiteFooter />}
      <Elements client:idle />
    </div>
  )
}
