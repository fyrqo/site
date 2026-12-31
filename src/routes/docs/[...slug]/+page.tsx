import { externalLink } from '@prismora/icons'
import { For, type PageProps, type RequestContext } from 'fyrqo'
import { notFound } from 'fyrqo/server'
import { Icon } from '../../../components/Icon.tsx'
import { type DocPage, type DocVersion, latest, versions } from '../../../generated/docs.ts'
import { asWritten } from '../../../lib/as-written.ts'
import { callout } from '../../../lib/callout.ts'
import { GITHUB, SITE } from '../../../lib/site.ts'
import { versionLabel } from '../../../lib/version.ts'

interface Data {
  doc: DocPage
  prev: DocPage | undefined
  next: DocPage | undefined
  version: DocVersion
  /** The same page in the latest docs, if it still exists. */
  current: DocPage | undefined
}

/** Every page of every version: `/docs/signals`, and `/docs/v0.6/signals` for each older minor. */
export const prerender = {
  entries: () => versions.flatMap((v) => v.docs.map((d) => ({ slug: d.slug }))),
}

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
      // An older page's address is that of its latest twin (or the docs home). A latest page has its own (`app.site`).
      ...(version.latest
        ? []
        : [{ rel: 'canonical', href: `${SITE}${data.current?.url ?? '/docs'}` }]),
    ],
  }
}

/** Give long import paths natural breaks without changing their text when copied. */
function DocTitle({ doc }: { doc: DocPage }) {
  if (!doc.apiAnchor) return doc.title
  return (
    <For each={doc.title.split('/')}>
      {(part, i) => (
        <>
          {i ? (
            <>
              /<wbr />
            </>
          ) : null}
          {part}
        </>
      )}
    </For>
  )
}

export default function DocsPage({ data }: PageProps<Data>) {
  const { doc, prev, next, version, current } = data
  return (
    <>
      <article class="pm-docs-main">
        {version.latest ? null : (
          <div
            data-older-docs
            innerHTML={callout(
              'WARNING',
              `<p><a href="${current?.url ?? '/docs'}">${current ? `Read this page in ${versionLabel(latest.minor)}` : `Go to the ${versionLabel(latest.minor)} docs`}</a></p>`,
              `These are the docs for Fyrqo ${versionLabel(version.minor)}. The latest is ${versionLabel(latest.minor)}.`,
            )}
          />
        )}
        <header class="pm-page-header">
          <div>
            <p class="pm-eyebrow">
              {doc.apiAnchor ? <a href="/docs/api">API reference</a> : doc.section}
            </p>
            <h1 class="pm-page-title" id={doc.apiAnchor}>
              <DocTitle doc={doc} />
            </h1>
            <p class="pm-lead">{doc.description}</p>
          </div>
        </header>
        <div class="pm-prose" data-divided data-measure="none" innerHTML={asWritten(doc.html)} />
        <nav class="pm-pager" aria-label="Previous and next">
          {prev ? (
            <a class="pm-card" data-interactive rel="prev" href={prev.url}>
              <span class="pm-caption">Previous</span>
              <span class="pm-card-title">
                <DocTitle doc={prev} />
              </span>
            </a>
          ) : null}
          {next ? (
            <a class="pm-card" data-interactive rel="next" href={next.url}>
              <span class="pm-caption">Next</span>
              <span class="pm-card-title">
                <DocTitle doc={next} />
              </span>
            </a>
          ) : null}
        </nav>
        {/* Docs are edited where they live, in the core repo, on its main branch: the next release's text, which may
            already differ from this page. */}
        {version.latest ? (
          <p class="pm-muted">
            <a href={`${GITHUB}/edit/main/docs/guide/${doc.file}.md`}>
              Edit this page for the next release on GitHub <Icon data={externalLink} />
            </a>
          </p>
        ) : null}
      </article>
      {doc.toc.length > 0 ? (
        <aside class="pm-docs-toc" aria-label="On this page">
          <p class="pm-eyebrow">On this page</p>
          {/* Prismora's contents element over the plain list (which works without it): it marks the section being
              read and, on a screen without the side column, becomes one button above the article. */}
          <pm-toc collapse="(width < 72rem)">
            <nav class="pm-toc">
              <For each={doc.toc}>
                {(h) => (
                  <a href={`#${h.id}`} data-level={h.depth === 3 ? '3' : undefined}>
                    {h.text}
                  </a>
                )}
              </For>
            </nav>
          </pm-toc>
        </aside>
      ) : null}
    </>
  )
}
