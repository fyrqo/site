import type { DocMarkdown } from '../generated/markdown.ts'
import { GITHUB, SITE } from './site.ts'
import { TAGLINE } from './tagline.ts'

/**
 * llms.txt (https://llmstxt.org) for the docs: everything is derived from the docs pages
 * (synced from the core repo's `docs/guide`), so it can't drift from them.
 */

/** The summary under the title: the introduction page's description. */
const summary = (pages: DocMarkdown[]): string =>
  pages.find((p) => p.slug === '')?.description ?? TAGLINE

const intro = (pages: DocMarkdown[]): string => `# Fyrqo

> ${summary(pages)}

Every docs page is also available as Markdown: add \`.md\` to its URL (${pages.find((p) => p.slug !== '')?.markdownUrl ?? `${SITE}/docs.md`}). All pages in one file: ${SITE}/llms-full.txt. New Fyrqo apps contain an AGENTS.md with the rules for writing Fyrqo code.
`

/** The index: one section per docs section, a link and a one-line description per page. */
export function llmsIndex(pages: DocMarkdown[], sections: string[]): string {
  const parts = [intro(pages)]
  for (const section of sections) {
    const links = pages
      .filter((p) => p.section === section)
      .map((p) => `- [${p.title}](${p.markdownUrl})${p.description ? `: ${p.description}` : ''}`)
    if (links.length) parts.push(`## ${section}\n\n${links.join('\n')}\n`)
  }
  parts.push(`## Optional

- [All docs in one file](${SITE}/llms-full.txt): every page above, concatenated as Markdown
- [Source code](${GITHUB}): packages, Rust crates, examples, and the docs (\`docs/guide\`)
`)
  return parts.join('\n')
}

/** Every docs page, in nav order, concatenated as Markdown. */
export function llmsFull(pages: DocMarkdown[]): string {
  const body = pages
    .map((p) => `<!-- Source: ${p.url} -->\n\n${p.markdown.trim()}\n`)
    .join('\n---\n\n')
  return `${intro(pages)}\n---\n\n${body}`
}

/** How long a generated index (llms.txt, search.json) is cached: five minutes, so a deploy shows soon. */
export const CACHE_SHORT = 'public, max-age=300'

/** A plain-text response, cached like search.json. */
export const text = (body: string): Response =>
  new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': CACHE_SHORT,
    },
  })
