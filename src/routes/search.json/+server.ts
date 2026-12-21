import { json } from 'fyrqo/server'
import { docs } from '../../generated/docs.ts'
import { pages } from '../../generated/markdown.ts'
import { CACHE_SHORT } from '../../lib/llms.ts'

// Visitors often know the option or command, even when the guide has a different title.
// Index these alongside the guide's headings, outside the initial page and client bundle.
const subjects: Record<string, string[]> = {
  ai: ['MCP', 'llms.txt'],
  services: ['named apps', '--all', '--service', '--parallel'],
  'api-mode': ['--include', '--exclude', 'backend.routes', 'API-only'],
  'blue-green': ['blue green', 'deploy', 'rollback', 'traffic switch', 'drain', 'SEV-SNP'],
  budgets: ['budgets.routes', 'pageJs', 'loading phases'],
  elements: ['custom elements', 'web components', 'on:event', 'customElements'],
  grpc: ['Connect', 'Protobuf', 'gRPC', 'unaryRpc'],
  realtime: ['WebTransport', 'WebRTC', 'WebSocket', 'SSE'],
  islands: ['island lifecycle'],
  styling: ['css.split', 'css.shared', 'css.warnConflicts'],
  containers: ['server.reserve', 'server.reserveInterval'],
  deployment: ['compression', 'Brotli', 'HTTP/3', 'QUIC', 'tls.http3'],
}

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
