import { arrowLeft, arrowRight, externalLink } from '@prismora/icons'
import { For, type PageProps, type RequestContext } from 'fyrqo'
import { notFound } from 'fyrqo/server'
import { Icon } from '../../../components/Icon.tsx'
import { TocSpy } from '../../../components/islands/TocSpy.tsx'
import { type DocPage, docs } from '../../../generated/docs.ts'
import { GITHUB } from '../../../lib/site.ts'

interface Data {
  doc: DocPage
  prev: DocPage | undefined
  next: DocPage | undefined
}

const href = (d: DocPage): string => (d.slug ? `/docs/${d.slug}` : '/docs')

export const entries = () => docs.map((d) => ({ slug: d.slug }))

export const loader = ({ params }: RequestContext): Data => {
  const i = docs.findIndex((d) => d.slug === (params.slug ?? ''))
  const doc = docs[i]
  if (!doc) throw notFound('There is no docs page at this address.')
  return { doc, prev: docs[i - 1], next: docs[i + 1] }
}

export const head = ({ data }: { data: Data }) => ({
  title: `${data.doc.title} · Fyrqo docs`,
  description: data.doc.description,
  meta: [
    { property: 'og:title', content: `${data.doc.title} · Fyrqo` },
    { property: 'og:description', content: data.doc.description },
  ],
  // The page as plain Markdown, written by scripts/build-content.ts (for AI assistants and tools).
  links: [{ rel: 'alternate', type: 'text/markdown', href: `${href(data.doc)}.md` }],
})

export default function DocsPage({ data }: PageProps<Data>) {
  const { doc, prev, next } = data
  const file = doc.slug || 'introduction'
  return (
    <>
      <article class="docs-article">
        <p class="eyebrow">{doc.section}</p>
        <h1>{doc.title}</h1>
        <p class="pm-lead docs-lead">{doc.description}</p>
        <div class="doc-body pm-prose" innerHTML={doc.html} />
        <nav class="docs-pager" aria-label="Previous and next">
          {prev ? (
            <a class="pager-link" href={href(prev)}>
              <span>
                <Icon data={arrowLeft} /> Previous
              </span>
              <strong>{prev.title}</strong>
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a class="pager-link pager-next" href={href(next)}>
              <span>
                Next <Icon data={arrowRight} />
              </span>
              <strong>{next.title}</strong>
            </a>
          ) : null}
        </nav>
        <a class="edit-link" href={`${GITHUB}/edit/main/apps/site/content/docs/${file}.md`}>
          Edit this page on GitHub <Icon data={externalLink} />
        </a>
      </article>
      <aside class="docs-toc" aria-label="On this page">
        {doc.toc.length > 0 ? (
          <>
            <p class="toc-title">On this page</p>
            <nav class="pm-toc">
              <For each={doc.toc}>
                {(h) => (
                  <a href={`#${h.id}`} class={h.depth === 3 ? 'toc-sub' : ''}>
                    {h.text}
                  </a>
                )}
              </For>
            </nav>
            <TocSpy client:idle />
          </>
        ) : null}
      </aside>
    </>
  )
}
