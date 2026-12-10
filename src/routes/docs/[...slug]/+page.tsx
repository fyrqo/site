import { arrowLeft, arrowRight, externalLink, history } from '@prismora/icons'
import { For, type PageProps, type RequestContext } from 'fyrqo'
import { notFound } from 'fyrqo/server'
import { Icon } from '../../../components/Icon.tsx'
import { TocSpy } from '../../../components/islands/TocSpy.tsx'
import { type DocPage, type DocVersion, latest, versions } from '../../../generated/docs.ts'
import { GITHUB, SITE } from '../../../lib/site.ts'

interface Data {
  doc: DocPage
  prev: DocPage | undefined
  next: DocPage | undefined
  version: DocVersion
  /** The same page in the latest docs, if it still exists. */
  current: DocPage | undefined
}

/** Every page of every version: `/docs/signals`, and `/docs/v0.6/signals` for each older minor. */
export const entries = () => versions.flatMap((v) => v.docs.map((d) => ({ slug: d.slug })))

export const loader = ({ params }: RequestContext): Data => {
  const slug = params.slug ?? ''
  for (const version of versions) {
    const i = version.docs.findIndex((d) => d.slug === slug)
    const doc = version.docs[i]
    if (!doc) continue
    // Previous and next stay inside the version.
    const current = latest.docs.find((d) => d.id === doc.id)
    return { doc, prev: version.docs[i - 1], next: version.docs[i + 1], version, current }
  }
  throw notFound('There is no docs page at this address.')
}

export const head = ({ data }: { data: Data }) => {
  const { doc, version } = data
  const name = version.latest ? 'Fyrqo' : `Fyrqo ${version.minor}`
  return {
    title: `${doc.title} · ${name} docs`,
    description: doc.description,
    meta: [
      { property: 'og:title', content: `${doc.title} · ${name}` },
      { property: 'og:description', content: doc.description },
      // Older docs stay readable but out of search results, which send readers to the latest.
      ...(version.latest ? [] : [{ name: 'robots', content: 'noindex' }]),
    ],
    links: [
      // The page as plain Markdown, written by scripts/build-content.ts (for AI assistants and tools).
      { rel: 'alternate', type: 'text/markdown', href: `${doc.url}.md` },
      ...(version.latest
        ? []
        : [{ rel: 'canonical', href: `${SITE}${data.current?.url ?? '/docs'}` }]),
    ],
  }
}

export default function DocsPage({ data }: PageProps<Data>) {
  const { doc, prev, next, version, current } = data
  return (
    <>
      <article class="docs-article">
        {version.latest ? null : (
          <div class="pm-alert docs-old" data-tone="warning" role="note">
            <span class="pm-alert-icon">
              <Icon data={history} />
            </span>
            <p class="pm-alert-title">
              These are the docs for Fyrqo {version.minor}. The latest is {latest.minor}.
            </p>
            <p class="pm-alert-body">
              <a href={current?.url ?? '/docs'}>
                {current
                  ? `Read this page in Fyrqo ${latest.minor}`
                  : `Go to the Fyrqo ${latest.minor} docs`}
              </a>
            </p>
          </div>
        )}
        <p class="eyebrow">{doc.section}</p>
        <h1>{doc.title}</h1>
        <p class="pm-lead docs-lead">{doc.description}</p>
        <div class="doc-body pm-prose" innerHTML={doc.html} />
        <nav class="docs-pager" aria-label="Previous and next">
          {prev ? (
            <a class="pager-link" href={prev.url}>
              <span>
                <Icon data={arrowLeft} /> Previous
              </span>
              <strong>{prev.title}</strong>
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a class="pager-link pager-next" href={next.url}>
              <span>
                Next <Icon data={arrowRight} />
              </span>
              <strong>{next.title}</strong>
            </a>
          ) : null}
        </nav>
        {/* Docs are edited where they live, in the core repo; only the latest docs are still edited. */}
        {version.latest ? (
          <a class="edit-link" href={`${GITHUB}/edit/main/docs/guide/${doc.file}.md`}>
            Edit this page on GitHub <Icon data={externalLink} />
          </a>
        ) : null}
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
