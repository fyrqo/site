import { For } from 'fyrqo'
import { docs } from '../generated/docs.ts'
import { FOOTER, type FooterLink, PRISMORA, TAGLINE } from '../lib/site.ts'
import { Logo } from './Logo.tsx'

/** A footer link's address and text: a docs page's are the docs' own. */
function resolve(link: FooterLink): { href: string; label: string } {
  if (!('doc' in link)) return link
  const page = docs.find((d) => d.id === link.doc)
  if (!page) throw new Error(`The footer links to a docs page that does not exist: ${link.doc}`)
  return { href: page.url, label: page.title }
}

export function SiteFooter() {
  return (
    <footer class="pm-site-footer">
      <div class="pm-site-footer-cols">
        <div>
          <a class="pm-brand" href="/">
            <Logo id="logo-footer" />
            <span class="pm-brand-name pm-font-display">Fyrqo</span>
          </a>
          <p class="pm-muted">{TAGLINE}</p>
        </div>
        <For each={FOOTER}>
          {(col) => (
            <nav aria-label={col.title}>
              <h2>{col.title}</h2>
              <For each={col.links.map(resolve)}>{(l) => <a href={l.href}>{l.label}</a>}</For>
            </nav>
          )}
        </For>
      </div>
      <div class="pm-site-footer-bottom">
        <span>MIT licensed · © {new Date().getFullYear()} the Fyrqo contributors</span>
        <span>
          Built with Fyrqo · styled with <a href={PRISMORA}>Prismora</a>
        </span>
      </div>
    </footer>
  )
}
