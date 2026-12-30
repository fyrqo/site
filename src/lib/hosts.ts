/**
 * Where a Fyrqo app runs: the lines of `fyrqo.config.ts` that pick each host and the command that ships it, as the
 * released docs give them (content/docs/deployment.md, rust-backend.md, cloudflare.md, apps.md, extension.md and
 * pwa.md; scripts/hosts.test.ts fails when deployment.md's table has a row without a host here, or another import or
 * command). The home page's host picker, its "Runs on" strip, its runtime cards and its FAQ read this list, and so
 * does scripts/build-content.ts, which highlights each config once at build time.
 */
import {
  appWindow,
  cloud,
  cpu,
  globe,
  type IconData,
  monitor,
  puzzle,
  smartphone,
  terminal,
} from '@prismora/icons'
import {
  appleLogo,
  bun,
  chrome,
  cloudflare,
  docker,
  firefox,
  linux,
  netlify,
  nodejs,
  pwa,
  vercel,
} from '@prismora/icons/brands'
import type { Runtime } from 'fyrqo/config'
import { listOf } from './words.ts'

/** What a host is, as its card says it under its name. */
export type HostKind = 'Server' | 'Edge' | 'Serverless' | 'Static' | 'App'

/** A name with its mark, as the "Runs on" strip shows it. */
export interface Mark {
  name: string
  icon: IconData
}

/** The systems an app built with Tauri installs on (apps.md). */
export const APP_PLATFORMS: readonly Mark[] = [
  { name: 'Windows', icon: monitor },
  { name: 'macOS', icon: appleLogo },
  { name: 'Linux', icon: linux },
  { name: 'Android', icon: smartphone },
  { name: 'iOS', icon: appleLogo },
]

/** The browsers an extension is built for (extension.md). */
export const BROWSERS: readonly Mark[] = [
  { name: 'Chrome', icon: chrome },
  { name: 'Firefox', icon: firefox },
]

export interface Host extends Mark {
  /** The radio's value and the key of its highlighted config (`host-<id>` in the generated snippets). */
  id: string
  kind: HostKind
  /** What it brings the app to, for the "Runs on" strip: the systems of a Tauri app, the browsers of an extension. */
  on?: readonly Mark[]
  /** Whether support.md calls it experimental. */
  experimental?: true
  /** The runtimes that can target it. */
  runtimes: readonly Runtime[]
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
    icon: bun,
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
    icon: nodejs,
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
    icon: terminal,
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
    icon: cpu,
    kind: 'Server',
    on: [{ name: 'Docker', icon: docker }],
    experimental: true,
    runtimes: ['rust'],
    config: adapter('rustAdapter', 'fyrqo/adapters/rust'),
    command: 'fyrqo build --runtime rust && ./dist/server/app --port 8080',
    note: 'Your TypeScript as a native program, with a Dockerfile. Code that can’t compile runs in Bun beside it.',
    doc: '/docs/rust-backend',
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    icon: cloudflare,
    kind: 'Edge',
    experimental: true,
    runtimes: ['ts', 'rust'],
    config: adapter('cloudflareAdapter', 'fyrqo/adapters/cloudflare'),
    command: 'fyrqo build && wrangler deploy',
    note: 'Workers with static assets, their code in JavaScript or in Rust; bindings typed and run locally in dev.',
    doc: '/docs/cloudflare',
  },
  {
    id: 'vercel',
    name: 'Vercel',
    icon: vercel,
    kind: 'Edge',
    experimental: true,
    runtimes: ['ts'],
    config: adapter('vercelAdapter', 'fyrqo/adapters/vercel'),
    command: 'fyrqo build && vercel deploy --prebuilt',
    note: 'Build Output API v3: an Edge Function renders, the CDN serves files.',
    doc: '/docs/deployment',
  },
  {
    id: 'netlify',
    name: 'Netlify',
    icon: netlify,
    kind: 'Serverless',
    experimental: true,
    runtimes: ['ts'],
    config: adapter('netlifyAdapter', 'fyrqo/adapters/netlify'),
    command: 'fyrqo build && netlify deploy',
    note: 'A Netlify Functions v2 function renders, the CDN serves files.',
    doc: '/docs/deployment',
  },
  {
    id: 'aws-lambda',
    name: 'AWS Lambda',
    icon: cloud,
    kind: 'Serverless',
    experimental: true,
    runtimes: ['ts'],
    config: adapter('awsLambdaAdapter', 'fyrqo/adapters/aws-lambda'),
    command: "fyrqo build && cd dist/lambda && zip -r ../lambda.zip . -x 'client/*'",
    note: 'The function answers pages and endpoints. The files in dist/lambda/client go to S3, with CloudFront in front of both.',
    doc: '/docs/deployment',
  },
  {
    id: 'static',
    name: 'Static files',
    icon: globe,
    kind: 'Static',
    runtimes: ['ts', 'rust'],
    config: adapter('staticAdapter', 'fyrqo/adapters/static'),
    command: 'fyrqo build',
    note: 'Every page and static GET endpoint prerendered to dist/static/, for any static host. The guide says what GitHub Pages and S3 need besides.',
    doc: '/docs/deployment',
  },
  {
    id: 'tauri',
    name: 'Tauri',
    icon: appWindow,
    kind: 'App',
    on: APP_PLATFORMS,
    runtimes: ['ts', 'rust'],
    config: adapter('tauri', 'fyrqo/tauri', ", backend: { runtime: 'rust' }"),
    command: 'fyrqo build && bunx @tauri-apps/cli build',
    note: 'Installers for Windows, macOS and Linux, with the whole backend inside the app and offline (after fyrqo tauri init, once). The same app builds for Android and iOS; on Android, forms and calls that send data need a channel.',
    doc: '/docs/apps',
  },
  {
    id: 'extension',
    name: 'Browser extension',
    icon: puzzle,
    kind: 'App',
    on: BROWSERS,
    experimental: true,
    runtimes: ['ts'],
    config: configFile(
      ["import { extension } from 'fyrqo/extension'"],
      "{\n  adapter: extension({ pages: { popup: '/popup' } }),\n}",
    ),
    command: 'fyrqo build',
    note: `A folder to try and a zip for the store, for each of ${listOf(BROWSERS.map((b) => b.name))}. Here the popup is the page at /popup of your app.`,
    doc: '/docs/extension',
  },
  {
    id: 'pwa',
    name: 'PWA',
    icon: pwa,
    kind: 'App',
    runtimes: ['ts', 'rust'],
    config: configFile([], "{\n  icon: 'src/icon.svg',\n  pwa: { name: 'Notes' },\n}"),
    command: 'fyrqo add icons && fyrqo build',
    note: 'Every app icon from one image, a manifest and a service worker that opens offline, beside any adapter above.',
    doc: '/docs/pwa',
  },
]

/** The hosts one runtime can target, by name, for a sentence. `without` leaves a kind of them out. */
export const hostsFor = (runtime: Runtime, without?: HostKind): string =>
  listOf(
    HOSTS.filter((h) => h.runtimes.includes(runtime) && h.kind !== 'App' && h.kind !== without).map(
      (h) => h.name,
    ),
  )
