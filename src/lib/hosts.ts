/**
 * Where a Fyrqo app runs: the lines of `fyrqo.config.ts` that pick each host and the command that ships it, as the
 * released docs give them (content/docs/deployment.md, rust-backend.md, cloudflare.md, apps.md and pwa.md;
 * scripts/hosts.test.ts checks the imports and commands against deployment.md's table). The home page's host picker,
 * its "Runs on" strip, its runtime cards and its FAQ read this list, and so does scripts/build-content.ts, which
 * highlights each config once at build time.
 */

/** What a host is, as its card says it under its name. */
export type HostKind = 'Server' | 'Edge' | 'Serverless' | 'Static' | 'App'

export interface Host {
  /** The radio's value and the key of its highlighted config (`host-<id>` in the generated snippets). */
  id: string
  name: string
  kind: HostKind
  /** The runtimes that can target it. */
  runtimes: readonly ('ts' | 'rust')[]
  /** The fyrqo.config.ts that chooses this host, complete: it compiles as copied. */
  config: string
  /** What ships it. */
  command: string
  /** One line on what the command makes, or where it goes. */
  note: string
  /** The guide page that says more. */
  doc: string
}

/** The import every config starts with. */
const DEFINE = "import { defineConfig } from 'fyrqo/config'"

/** A config file: the define import, the other imports, then the config. */
const configFile = (imports: string[], body: string): string =>
  [DEFINE, ...imports, '', `export default defineConfig(${body})`].join('\n')

/** An adapter's config: its import and the config that uses it. */
const adapter = (fn: string, from: string, more = ''): string =>
  configFile([`import { ${fn} } from '${from}'`], `{ adapter: ${fn}()${more} }`)

/** The host a config without an adapter builds for (deployment.md: "Bun (default)"). */
export const DEFAULT_HOST = 'bun'

export const HOSTS: Host[] = [
  {
    id: 'bun',
    name: 'Bun',
    kind: 'Server',
    runtimes: ['ts'],
    config: adapter('bunAdapter', 'fyrqo/adapters/bun'),
    command: 'fyrqo build && NODE_ENV=production bun dist/index.js',
    note: 'The default: a config without an adapter builds this one.',
    doc: '/docs/deployment',
  },
  {
    id: 'node',
    name: 'Node.js',
    kind: 'Server',
    runtimes: ['ts'],
    config: adapter('nodeAdapter', 'fyrqo/adapters/node'),
    command: 'fyrqo build && node dist/node/index.js',
    note: 'The built server on Node, static files and compression included.',
    doc: '/docs/deployment',
  },
  {
    id: 'deno',
    name: 'Deno',
    kind: 'Server',
    runtimes: ['ts'],
    config: adapter('denoAdapter', 'fyrqo/adapters/deno'),
    command: 'fyrqo build && deno run -A --unstable-net dist/deno/server.js',
    note: 'The built server on Deno.',
    doc: '/docs/deployment',
  },
  {
    id: 'rust',
    name: 'Rust',
    kind: 'Server',
    runtimes: ['rust'],
    config: adapter('rustAdapter', 'fyrqo/adapters/rust'),
    command: 'fyrqo build --runtime rust && ./dist/server/app --port 8080',
    note: 'The same TypeScript, compiled to one native binary, with a Dockerfile.',
    doc: '/docs/rust-backend',
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    kind: 'Edge',
    runtimes: ['ts', 'rust'],
    config: adapter('cloudflareAdapter', 'fyrqo/adapters/cloudflare'),
    command: 'fyrqo build && wrangler deploy',
    note: 'Workers with static assets, on either runtime; bindings typed and run locally in dev.',
    doc: '/docs/cloudflare',
  },
  {
    id: 'vercel',
    name: 'Vercel',
    kind: 'Edge',
    runtimes: ['ts'],
    config: adapter('vercelAdapter', 'fyrqo/adapters/vercel'),
    command: 'fyrqo build && vercel deploy --prebuilt',
    note: 'Build Output API v3: an Edge Function renders, the CDN serves files.',
    doc: '/docs/deployment',
  },
  {
    id: 'netlify',
    name: 'Netlify',
    kind: 'Serverless',
    runtimes: ['ts'],
    config: adapter('netlifyAdapter', 'fyrqo/adapters/netlify'),
    command: 'fyrqo build && netlify deploy',
    note: 'A Netlify Functions v2 function renders, the CDN serves files.',
    doc: '/docs/deployment',
  },
  {
    id: 'aws-lambda',
    name: 'AWS Lambda',
    kind: 'Serverless',
    runtimes: ['ts'],
    config: adapter('awsLambdaAdapter', 'fyrqo/adapters/aws-lambda'),
    command: 'fyrqo build && cd dist/lambda && zip -r ../lambda.zip .',
    note: 'Upload the zip behind a Function URL or API Gateway.',
    doc: '/docs/deployment',
  },
  {
    id: 'static',
    name: 'Static files',
    kind: 'Static',
    runtimes: ['ts'],
    config: adapter('staticAdapter', 'fyrqo/adapters/static'),
    command: 'fyrqo build',
    note: 'Every page and static GET endpoint prerendered to dist/static/, for GitHub Pages, S3 or any CDN.',
    doc: '/docs/deployment',
  },
  {
    id: 'tauri',
    name: 'Tauri',
    kind: 'App',
    runtimes: ['rust'],
    config: adapter('tauri', 'fyrqo/tauri', ", backend: { runtime: 'rust' }"),
    command: 'fyrqo build && bunx @tauri-apps/cli build',
    note: 'Installers for Windows, macOS and Linux, with the whole backend inside the app and offline (after fyrqo tauri init, once). The same app builds for Android and iOS.',
    doc: '/docs/apps',
  },
  {
    id: 'pwa',
    name: 'PWA',
    kind: 'App',
    runtimes: ['ts', 'rust'],
    config: configFile([], "{\n  icon: 'src/icon.svg',\n  pwa: { name: 'Notes' },\n}"),
    command: 'fyrqo build',
    note: 'Every app icon from one image, a manifest and a service worker that opens offline, beside any adapter above.',
    doc: '/docs/pwa',
  },
]

/** The systems an app built with Tauri installs on (apps.md). */
export const APP_PLATFORMS = ['Windows', 'macOS', 'Linux', 'Android', 'iOS'] as const

/** Names as a sentence lists them: "Bun, Node.js and Deno". */
export const listOf = (names: readonly string[]): string =>
  new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(names)

/** The hosts one runtime can target, by name, for a sentence. */
export const hostsFor = (runtime: 'ts' | 'rust'): string =>
  listOf(HOSTS.filter((h) => h.runtimes.includes(runtime) && h.kind !== 'App').map((h) => h.name))
