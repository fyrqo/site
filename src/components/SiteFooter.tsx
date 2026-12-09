import { GITHUB, NPM, PRISMORA } from '../lib/site.ts'
import { Logo } from './Logo.tsx'

export function SiteFooter() {
  return (
    <footer class="pm-site-footer">
      <div class="pm-site-footer-cols">
        <div>
          <a class="brand" href="/">
            <Logo />
            <span class="brand-name">Fyrqo</span>
          </a>
          <p class="muted">
            Ship HTML, not JavaScript. An open-source TypeScript framework with compiled signals and
            inferred islands.
          </p>
        </div>
        <nav aria-label="Learn">
          <h3>Learn</h3>
          <a href="/docs">Introduction</a>
          <a href="/docs/quick-start">Quick start</a>
          <a href="/docs/islands">Islands</a>
          <a href="/docs/state-management">State management</a>
          <a href="/docs/openapi">APIs &amp; OpenAPI</a>
          <a href="/docs/realtime">Realtime</a>
        </nav>
        <nav aria-label="Deploy">
          <h3>Deploy</h3>
          <a href="/docs/deployment">Adapters</a>
          <a href="/docs/budgets">Size budgets</a>
          <a href="/docs/navigation">Navigation</a>
          <a href="/docs/caching">Caching</a>
          <a href="/docs/runtimes">Runtimes</a>
          <a href="/docs/rust-backend">Rust backend</a>
          <a href="/docs/apps">Desktop &amp; mobile</a>
        </nav>
        <nav aria-label="Project">
          <h3>Project</h3>
          <a href={GITHUB}>GitHub</a>
          <a href={NPM}>npm</a>
          <a href="/docs/roadmap">Roadmap</a>
          <a href="/brand">Brand</a>
        </nav>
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
