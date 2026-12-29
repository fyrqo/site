import { json } from 'fyrqo/server'
import { docs } from '../../generated/docs.ts'
import { pages } from '../../generated/markdown.ts'
import { CACHE_SHORT } from '../../lib/llms.ts'

// Visitors often know the option or command, even when the guide has a different title.
// Index these alongside the guide's headings, outside the initial page and client bundle.
const subjects: Record<string, string[]> = {
  ai: ['MCP', 'llms.txt'],
  services: ['named apps', '--all', '--service', '--parallel', 'publicAssets', 'asset filters'],
  'api-mode': ['--include', '--exclude', 'backend.routes', 'API-only'],
  'blue-green': ['blue green', 'deploy', 'rollback', 'traffic switch', 'drain', 'SEV-SNP'],
  budgets: ['budgets.routes', 'pageJs', 'loading phases'],
  elements: [
    'custom elements',
    'web components',
    'on:event',
    'customElements',
    'registration overhead',
    'bootstrapBrotli',
  ],
  grpc: ['Connect', 'Protobuf', 'gRPC', 'unaryRpc'],
  realtime: ['WebTransport', 'WebRTC', 'WebSocket', 'SSE', 'AsyncAPI'],
  vite: ['fyrqo/vite', 'Node', 'hydrate'],
  'rust-backend': ['#[fyrqo::api]', 'Rust endpoints'],
  navigation: ['prefetchMaxEntries', 'prefetchMaxBytes'],
  images: ['Cloudflare Images', 'srcset'],
  'head-seo': ['og.mode', 'og.missing', 'prebuilt previews'],
  i18n: [
    'translatePaths',
    'translationStore',
    'pseudo',
    'gettext',
    'Markdown',
    'neutralPaths',
    'persistCountry',
    'localeHandler',
    'localeWorker',
    'resolveMessage',
  ],
  islands: ['island lifecycle', 'static slots', 'children'],
  styling: ['css.split', 'css.shared', 'css.warnConflicts', 'fontFallbacks'],
  containers: ['server.reserve', 'server.reserveInterval'],
  deployment: ['compression', 'Brotli', 'HTTP/3', 'QUIC', 'tls.http3', 'Vercel ISR'],
}

for (const id of Object.keys(subjects))
  if (!docs.some((page) => page.id === id))
    throw new Error(`search.json has search words for a guide page that does not exist: ${id}`)

function identifiers(id: string) {
  const terms = new Set([id, ...(subjects[id] ?? [])])
  // Follow the generated option table and flag names as the framework changes.
  if (id === 'config' || id === 'cli') {
    const markdown = pages.find((page) => page.slug === id)?.markdown ?? ''
    const pattern = id === 'config' ? /^\| `([\w.-]+)` \|/gm : /(?:^|[\s`])(--[\w-]+)/gm
    for (const [, term] of markdown.matchAll(pattern)) if (term) terms.add(term)
  }
  return [...terms]
}

/** The docs search index, prerendered to /search.json by the static adapter: each page, with its headings to search. */
export const GET = () =>
  json(
    docs.map(({ id, url, title, section, description, toc }) => ({
      url,
      title,
      section,
      description,
      headings: [...identifiers(id), ...toc.map((h) => h.text)],
    })),
    { headers: { 'cache-control': CACHE_SHORT } },
  )
