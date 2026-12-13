import { For } from 'fyrqo'
import { FOOTER, PRISMORA } from '../lib/site.ts'
import { Logo } from './Logo.tsx'

export function SiteFooter() {
  return (
    <footer class="pm-site-footer">
      <div class="pm-site-footer-cols">
        <div>
          <a class="pm-brand" href="/">
            <Logo />
            <span class="pm-brand-name pm-font-display">Fyrqo</span>
          </a>
          <p class="pm-muted">
            Ship HTML, not JavaScript. An open-source TypeScript framework with compiled signals and
            inferred islands.
          </p>
        </div>
        <For each={FOOTER}>
          {(col) => (
            <nav aria-label={col.title}>
              <h3>{col.title}</h3>
              <For each={col.links}>{(l) => <a href={l.href}>{l.label}</a>}</For>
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
