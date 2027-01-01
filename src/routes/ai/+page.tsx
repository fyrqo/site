import { For, type JSX } from 'fyrqo'
import { CopyCommand } from '../../components/CopyCommand.tsx'

export const head = {
  title: 'For AI · Fyrqo',
  description:
    'What an assistant reads to write Fyrqo code: a short guide, every docs page as Markdown, an index, and an MCP server in the package.',
}

/** What an assistant reads, from the shortest to the longest. */
const READ = [
  {
    title: 'The short guide',
    body: 'The rules for writing Fyrqo code: files, data, islands, signals, and the mistakes that assistants make. Every new app has it as AGENTS.md.',
    href: 'https://raw.githubusercontent.com/fyrqo/templates/main/app-only/AGENTS.md',
    name: 'AGENTS.md',
  },
  {
    title: 'Index',
    body: 'A list of all guides, with one line on each and the address of its Markdown.',
    href: '/llms.txt',
    name: '/llms.txt',
  },
  {
    title: 'One guide as Markdown',
    body: 'Add .md to the address of any docs page.',
    href: '/docs/quick-start.md',
    name: '/docs/quick-start.md',
  },
  {
    title: 'Everything in one file',
    body: 'All guides with the API reference. It is long: for a search, or a model with a large context.',
    href: '/llms-full.txt',
    name: '/llms-full.txt',
  },
]

const MCP = `{
  "mcpServers": {
    "fyrqo": { "command": "bunx", "args": ["--no-install", "fyrqo", "mcp"] }
  }
}`

/** What an assistant runs to see whether its work is right. */
const CHECK = [
  { command: 'bunx fyrqo check --json', says: 'Setup, routes, islands and what needs repair.' },
  { command: 'bunx fyrqo routes', says: 'Every page and endpoint of the app.' },
  { command: 'bunx fyrqo build --report files', says: 'What each page loads, in bytes.' },
]

/** A part of the page: its heading over its content, as every section of the site is headed. */
function Part(props: { title: string; lead: string; children: JSX.Element }) {
  return (
    <section class="pm-site-section" data-space="sm">
      <div class="pm-site-intro">
        <h2>{props.title}</h2>
        <p class="pm-lead">{props.lead}</p>
      </div>
      {props.children}
    </section>
  )
}

export default function ForAi() {
  return (
    <>
      <section class="pm-hero">
        <p class="pm-eyebrow">For AI</p>
        <h1 class="pm-display">Let an assistant write it. Let the build check it.</h1>
        <p class="pm-lead">
          Give your assistant one of these addresses. New apps are set up for it: they come with the
          rules and with an MCP server that reads the guide of the installed version.
        </p>
      </section>
      <Part title="What it reads" lead="Start with the short guide. The rest is there to look up.">
        <ul class="pm-grid" data-fit>
          <For each={READ}>
            {(r) => (
              <li class="pm-card pm-feature" data-interactive>
                <h3>
                  <a class="pm-card-link" href={r.href}>
                    {r.title}
                  </a>
                </h3>
                <p>{r.body}</p>
                <p>
                  <code>{r.name}</code>
                </p>
              </li>
            )}
          </For>
        </ul>
      </Part>
      <Part
        title="MCP server"
        lead="It is in the fyrqo package: nothing else to install, no account, and the guide works offline."
      >
        <div class="pm-container pm-stack pm-gap-4" style="--pm-container:var(--pm-width-prose)">
          <pm-code-block language="json" label=".mcp.json">
            {MCP}
          </pm-code-block>
          <p>
            The assistant can search the guide, list routes, read the config, check the app, measure
            bundles and create routes. <a href="/docs/ai#connect-an-assistant">All tools</a>
          </p>
        </div>
      </Part>
      <Part title="How it checks its work" lead="Commands with answers an assistant can act on.">
        <ul class="pm-grid" data-fit>
          <For each={CHECK}>
            {(c) => (
              <li class="pm-card">
                <CopyCommand command={c.command} />
                <p>{c.says}</p>
              </li>
            )}
          </For>
        </ul>
      </Part>
    </>
  )
}
