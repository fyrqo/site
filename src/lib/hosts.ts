/**
 * Where a Fyrqo app runs, grouped as the home page shows them: the line of `fyrqo.config.ts` that picks each host and
 * the command that ships it, as content/docs/deployment.md, rust-backend.md, apps.md and pwa.md give them. The home
 * page reads this list, and so does scripts/build-content.ts, which highlights each config line once at build time.
 */
import {
  cloud,
  cpu,
  globe,
  type IconData,
  monitorSmartphone,
  smartphone,
  terminal,
} from '@prismora/icons'
import { bun, cloudflare, netlify, nodejs, vercel } from '@prismora/icons/brands'

export interface Host {
  /** The radio's value and the key of its highlighted config (`host-<id>` in the generated snippets). */
  id: string
  name: string
  icon: IconData
  /** The lines of fyrqo.config.ts that choose this host. */
  config: string
  /** What ships it, after the build. */
  command: string
  /** One line on what the command makes, or where it goes. */
  note: string
  /** The guide page that says more. */
  doc: string
}

export interface HostGroup {
  name: string
  hosts: Host[]
}

/** An adapter's two lines: its import and the config that uses it. */
const adapter = (fn: string, from: string) =>
  `import { ${fn} } from '${from}'\nexport default defineConfig({ adapter: ${fn}() })`

export const HOST_GROUPS: HostGroup[] = [
  {
    name: 'Servers',
    hosts: [
      {
        id: 'bun',
        name: 'Bun',
        icon: bun,
        config: adapter('bunAdapter', 'fyrqo/adapters/bun'),
        command: 'fyrqo build && bun dist/index.js',
        note: 'The default: a config without an adapter builds this one.',
        doc: '/docs/deployment',
      },
      {
        id: 'node',
        name: 'Node.js',
        icon: nodejs,
        config: adapter('nodeAdapter', 'fyrqo/adapters/node'),
        command: 'fyrqo build && node dist/node/index.js',
        note: 'The built server on Node, static files and compression included.',
        doc: '/docs/deployment',
      },
      {
        id: 'deno',
        name: 'Deno',
        icon: terminal,
        config: adapter('denoAdapter', 'fyrqo/adapters/deno'),
        command: 'fyrqo build && deno run -A dist/deno/server.js',
        note: 'The built server on Deno.',
        doc: '/docs/deployment',
      },
      {
        id: 'rust',
        name: 'Rust binary',
        icon: cpu,
        config: adapter('rustAdapter', 'fyrqo/adapters/rust'),
        command: 'fyrqo build --runtime rust && ./dist/server/app',
        note: 'The same TypeScript, compiled to one native binary with a Dockerfile.',
        doc: '/docs/rust-backend',
      },
    ],
  },
  {
    name: 'Edge and serverless',
    hosts: [
      {
        id: 'cloudflare',
        name: 'Cloudflare',
        icon: cloudflare,
        config: adapter('cloudflareAdapter', 'fyrqo/adapters/cloudflare'),
        command: 'fyrqo build && wrangler deploy',
        note: 'Workers with static assets, on either runtime; bindings typed and run locally in dev.',
        doc: '/docs/cloudflare',
      },
      {
        id: 'vercel',
        name: 'Vercel',
        icon: vercel,
        config: adapter('vercelAdapter', 'fyrqo/adapters/vercel'),
        command: 'fyrqo build && vercel deploy --prebuilt',
        note: 'Build Output API v3: an Edge Function renders, the CDN serves files.',
        doc: '/docs/deployment',
      },
      {
        id: 'netlify',
        name: 'Netlify',
        icon: netlify,
        config: adapter('netlifyAdapter', 'fyrqo/adapters/netlify'),
        command: 'fyrqo build && netlify deploy',
        note: 'A Netlify Functions v2 function renders, the CDN serves files.',
        doc: '/docs/deployment',
      },
      {
        id: 'aws-lambda',
        name: 'AWS Lambda',
        icon: cloud,
        config: adapter('awsLambdaAdapter', 'fyrqo/adapters/aws-lambda'),
        command: 'fyrqo build && cd dist/lambda && zip -r ../lambda.zip .',
        note: 'Upload the zip behind a Function URL or API Gateway.',
        doc: '/docs/deployment',
      },
    ],
  },
  {
    name: 'Static',
    hosts: [
      {
        id: 'static',
        name: 'Any CDN',
        icon: globe,
        config: adapter('staticAdapter', 'fyrqo/adapters/static'),
        command: 'fyrqo build',
        note: 'Every page prerendered to dist/static/, for GitHub Pages, S3 or any CDN.',
        doc: '/docs/deployment',
      },
    ],
  },
  {
    name: 'Apps',
    hosts: [
      {
        id: 'tauri',
        name: 'Tauri',
        icon: monitorSmartphone,
        config:
          "import { tauri } from 'fyrqo/tauri'\nexport default defineConfig({ adapter: tauri() })",
        command: 'bunx @tauri-apps/cli build',
        note: 'Installers for Windows, macOS and Linux; the same app builds for Android and iOS.',
        doc: '/docs/apps',
      },
      {
        id: 'pwa',
        name: 'PWA',
        icon: smartphone,
        config: "export default defineConfig({ pwa: { name: 'Notes' } })",
        command: 'fyrqo build',
        note: 'A manifest, icons and a service worker, beside any adapter above.',
        doc: '/docs/pwa',
      },
    ],
  },
]

export const HOSTS: Host[] = HOST_GROUPS.flatMap((g) => g.hosts)
