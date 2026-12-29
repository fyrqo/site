import { For } from 'fyrqo'
import { docLink } from '../lib/doc-link.ts'
import { FOOTER, PRISMORA } from '../lib/site.ts'
import { TAGLINE } from '../lib/tagline.ts'
import { Logo } from './Logo.tsx'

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
              <For each={col.links.map((l) => ('doc' in l ? docLink(l.doc) : l))}>
                {(l) => <a href={l.href}>{l.label}</a>}
              </For>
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
