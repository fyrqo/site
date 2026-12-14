/**
 * The showcase's server answers, recorded at build time: the demo app in `content/showcase-app` is built with the
 * installed Fyrqo and asked real requests through the handler its build exports. The page shows what that build
 * answered (status, the headers that matter, the body), never text typed by hand, so a change in Fyrqo's answers
 * shows on the next build. `scripts/build-content.ts` highlights them into `src/generated/showcase.ts`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Feature } from '../src/lib/showcase.ts'

export const APP_DIR = join(import.meta.dir, '..', 'content', 'showcase-app')

interface Step {
  method?: 'GET' | 'POST'
  path: string
  headers?: Record<string, string>
  form?: Record<string, string>
  /** The response headers shown (the rest are left out to keep the exchange readable). */
  show: string[]
  /** How much of the body is shown: the page's `<title>` and `<main>`, the JSON, the streamed chunks, or none. */
  body: 'page' | 'json' | 'stream' | 'none'
}

/** What each recording asks. `etag` sends back the ETag the step before it got. */
const RECORDINGS: Record<string, Step[]> = {
  page: [
    {
      path: '/posts/hello',
      headers: { accept: 'text/html' },
      show: ['content-type', 'etag'],
      body: 'page',
    },
  ],
  'not-found': [
    { path: '/posts/nope', headers: { accept: 'text/html' }, show: ['content-type'], body: 'page' },
  ],
  action: [
    {
      method: 'POST',
      path: '/subscribe',
      form: { email: 'ada' },
      show: ['content-type'],
      body: 'page',
    },
    {
      method: 'POST',
      path: '/subscribe',
      form: { email: 'ada@example.com' },
      show: ['location'],
      body: 'none',
    },
  ],
  api: [
    { path: '/api/notes/1', show: ['content-type'], body: 'json' },
    { path: '/api/notes/abc', show: ['content-type'], body: 'json' },
    { path: '/api/notes/7', show: ['content-type'], body: 'json' },
  ],
  openapi: [{ path: '/openapi.json', show: ['content-type'], body: 'json' }],
  stream: [
    { path: '/stream', headers: { accept: 'text/html' }, show: ['content-type'], body: 'stream' },
  ],
  kv: [
    { method: 'POST', path: '/api/views', show: [], body: 'json' },
    { method: 'POST', path: '/api/views', show: [], body: 'json' },
  ],
  // The header src/hooks.ts sets on the way out, with the visitor it put in locals on the way in.
  middleware: [
    {
      path: '/posts/hello',
      headers: { accept: 'text/html', 'x-visitor': 'ada' },
      show: ['x-handled-by'],
      body: 'page',
    },
  ],
  security: [
    {
      path: '/posts/hello',
      headers: { accept: 'text/html' },
      show: [
        'content-security-policy',
        'x-frame-options',
        'x-content-type-options',
        'referrer-policy',
        'cross-origin-opener-policy',
      ],
      body: 'none',
    },
  ],
  etag: [
    { path: '/posts/hello', headers: { accept: 'text/html' }, show: ['etag'], body: 'none' },
    {
      path: '/posts/hello',
      headers: { accept: 'text/html', 'if-none-match': '{etag}' },
      show: ['etag'],
      body: 'none',
    },
  ],
}

const STATUS: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  303: 'See Other',
  304: 'Not Modified',
  400: 'Bad Request',
  404: 'Not Found',
}

type Handler = (request: Request) => Promise<Response>

/** Builds the demo app with the installed Fyrqo; its server entry exports the request handler. */
function buildApp(): string {
  const cli = join(import.meta.dir, '..', 'node_modules', 'fyrqo', 'bin', 'fyrqo.ts')
  const run = Bun.spawnSync([process.execPath, cli, 'build'], {
    cwd: APP_DIR,
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const entry = join(APP_DIR, 'dist', 'server', 'entry.js')
  if (run.exitCode !== 0 || !existsSync(entry))
    throw new Error(
      `showcase: the demo app did not build\n${run.stdout.toString()}${run.stderr.toString()}`,
    )
  return entry
}

async function loadHandler(entry: string): Promise<Handler> {
  const mod: unknown = await import(`${entry}?t=${Date.now()}`)
  const handler =
    typeof mod === 'object' && mod !== null && 'handler' in mod ? mod.handler : undefined
  if (typeof handler !== 'function') throw new Error('showcase: the demo build exports no handler')
  return (request) => Promise.resolve(handler(request))
}

/** A long header value cut where it stops saying something new (a CSP's script hashes). */
const clip = (value: string, max = 96): string =>
  value.length > max ? `${value.slice(0, max)}…` : value

/** One element per line where one tag closes and the next opens (enough to read a small page). */
const lines = (html: string): string => html.replace(/></g, '>\n<')

/** The page's `<title>` and `<main>`: what the route rendered, without the rest of the head Fyrqo writes. */
function pageBody(html: string): string {
  const title = /<title>[^<]*<\/title>/.exec(html)?.[0] ?? ''
  const main = /<main>[\s\S]*<\/main>/.exec(html)?.[0] ?? ''
  return [title, title && '…', lines(main)].filter(Boolean).join('\n')
}

function jsonBody(text: string): string {
  try {
    const value: unknown = JSON.parse(text)
    const shown = JSON.stringify(value, null, 2)
    const lines = shown.split('\n')
    return lines.length > 24 ? `${lines.slice(0, 24).join('\n')}\n…` : shown
  } catch {
    return text
  }
}

/**
 * The streamed body chunk by chunk (what each chunk adds to the page, a blank line between chunks), and when each
 * arrived, to 50 ms so a rebuild does not reword it.
 */
async function streamBody(
  res: Response,
  started: number,
): Promise<{ text: string; times: number[] }> {
  const reader = res.body?.getReader()
  if (!reader) return { text: '', times: [] }
  const decoder = new TextDecoder()
  const parts: string[] = []
  const times: number[] = []
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    const at = Math.round((performance.now() - started) / 50) * 50
    const text = decoder.decode(chunk.value, { stream: true })
    const shown = [...text.matchAll(/<(h1|p)>[^<]*<\/\1>/g)].map((m) => m[0]).join('\n')
    if (shown) {
      parts.push(shown)
      times.push(at)
    }
  }
  return { text: parts.join('\n\n'), times }
}

async function exchange(
  handler: Handler,
  step: Step,
  etag: string,
): Promise<{ text: string; etag: string; note?: string }> {
  const method = step.method ?? 'GET'
  const headers = new Headers(
    Object.entries(step.headers ?? {}).map(([k, v]): [string, string] => [
      k,
      v.replace('{etag}', etag),
    ]),
  )
  let body: string | undefined
  if (step.form) {
    body = new URLSearchParams(step.form).toString()
    headers.set('content-type', 'application/x-www-form-urlencoded')
    headers.set('origin', 'http://localhost')
  }
  const started = performance.now()
  const res = await handler(
    new Request(`http://localhost${step.path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body }),
    }),
  )
  const request = [`${method} ${step.path} HTTP/1.1`, ...[...headers].map(([k, v]) => `${k}: ${v}`)]
  if (body !== undefined) request.push('', body)
  const response = [`HTTP/1.1 ${res.status} ${STATUS[res.status] ?? ''}`.trim()]
  for (const name of step.show) {
    const value = res.headers.get(name)
    if (value !== null) response.push(`${name}: ${clip(value)}`)
  }
  let shown = ''
  let note: string | undefined
  if (step.body === 'stream') {
    const streamed = await streamBody(res, started)
    shown = streamed.text
    note = `chunks at ${streamed.times.join(' and ')} ms`
  } else {
    const text = await res.text()
    if (step.body === 'page') shown = pageBody(text)
    else if (step.body === 'json') shown = jsonBody(text)
  }
  if (shown) response.push('', shown)
  return {
    text: `${request.join('\n')}\n\n${response.join('\n')}`,
    etag: res.headers.get('etag') ?? etag,
    ...(note ? { note } : {}),
  }
}

export interface Recording {
  /** One exchange after another: the request, then the response. */
  text: string
  /** What the block's title says: the request line, or how many requests, and what to look for. */
  title: string
}

/** Every recording, by id. */
export async function recordShowcase(): Promise<Record<string, Recording>> {
  const handler = await loadHandler(buildApp())
  const out: Record<string, Recording> = {}
  for (const [id, steps] of Object.entries(RECORDINGS)) {
    const texts: string[] = []
    const notes: string[] = []
    let etag = ''
    for (const step of steps) {
      const done = await exchange(handler, step, etag)
      etag = done.etag
      texts.push(done.text)
      if (done.note) notes.push(done.note)
    }
    const first = steps[0]
    const what =
      steps.length === 1 && first
        ? `${first.method ?? 'GET'} ${first.path}`
        : `${steps.length} requests`
    out[id] = { text: texts.join('\n\n'), title: [what, ...notes, 'recorded at build'].join(' · ') }
  }
  return out
}

/** A file of the demo app, as the showcase shows it. */
export const appFile = (path: string): string => readFileSync(join(APP_DIR, path), 'utf8')

/** A docs page as the showcase reads it: its Markdown and the ids of its headings. */
export interface ShowcaseDoc {
  id: string
  url: string
  markdown: string
  toc: { id: string }[]
}

type Render = (code: string, lang: string, title?: string) => string

/** The first fenced block of `markdown`, under the heading `anchor` when there is one. */
function docCode(
  markdown: string,
  anchor: string | undefined,
  slug: (s: string) => string,
): { code: string; lang: string; title?: string } | undefined {
  const lines = markdown.split('\n')
  let under = anchor === undefined
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    const fence = /^```(\w*)(.*)$/.exec(line)
    if (fence && under) {
      const end = lines.findIndex((l, j) => j > i && l.startsWith('```'))
      const title = /title="([^"]+)"/.exec(fence[2] ?? '')?.[1]
      return {
        code: lines.slice(i + 1, end).join('\n'),
        lang: fence[1] || 'text',
        ...(title ? { title } : {}),
      }
    }
    if (fence) {
      i = lines.findIndex((l, j) => j > i && l.startsWith('```'))
      if (i < 0) return undefined
      continue
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line)
    if (heading && anchor !== undefined) under = slug(heading[1] ?? '') === anchor
  }
  return undefined
}

const extLang = (path: string): string => path.slice(path.lastIndexOf('.') + 1)

/**
 * The source of `src/generated/showcase.ts`: for each feature, whether the latest docs have it (else it is in the
 * next release, linked to the core repo's main docs), its docs link, its code and its recordings, highlighted.
 */
export function showcaseModule(
  features: Feature[],
  docs: ShowcaseDoc[],
  recordings: Record<string, Recording>,
  render: Render,
  slug: (s: string) => string,
  mainDocs: string,
): string {
  const entries = features.map((f) => {
    const page = docs.find((d) => d.id === f.doc)
    const released =
      page !== undefined &&
      (f.anchor === undefined || page.toc.some((h) => h.id === f.anchor)) &&
      (f.mention === undefined || page.markdown.includes(f.mention))
    const hash = f.anchor ? `#${f.anchor}` : ''
    const href = released && page ? `${page.url}${hash}` : `${mainDocs}/${f.doc}.md${hash}`
    let code = ''
    const source = f.code
    if (source && 'app' in source)
      code = render(appFile(source.app), extLang(source.app), source.app)
    else if (source && 'site' in source)
      code = render(
        readFileSync(join(APP_DIR, '..', '..', source.site), 'utf8'),
        extLang(source.site),
        source.site,
      )
    else if (source && page && released) {
      const block = docCode(page.markdown, f.anchor, slug)
      if (block) code = render(block.code, block.lang, block.title)
    }
    const shown = (f.recordings ?? []).map((id) => {
      const recording = recordings[id]
      if (recording === undefined) throw new Error(`showcase: ${f.id} names no recording "${id}"`)
      return render(recording.text, 'http', recording.title)
    })
    return [f.id, { released, href, code, recordings: shown }] as const
  })
  return `// Generated by scripts/build-content.ts from src/lib/showcase.ts (scripts/showcase.ts). Do not edit.
export interface ShowcaseEntry { released: boolean; href: string; code: string; recordings: string[] }
export const showcase: Record<string, ShowcaseEntry> = ${JSON.stringify(Object.fromEntries(entries))}
`
}
