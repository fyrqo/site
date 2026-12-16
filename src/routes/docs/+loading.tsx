/**
 * Shown in place of a docs article while the next one loads (client navigation): Prismora's skeletons in the shape of
 * an article (eyebrow, title, lead, lines, a code block) and of its "On this page" column, so the docs grid keeps its
 * columns and nothing moves when the page arrives.
 */
export default function DocsLoading() {
  return (
    <>
      <article
        class="pm-docs-main pm-stack pm-gap-4"
        data-test="docs-skeleton"
        aria-busy="true"
        aria-label="Loading page"
      >
        <span class="pm-skeleton" data-shape="eyebrow" />
        <span class="pm-skeleton" data-shape="heading" />
        <span class="pm-skeleton" data-shape="lead" />
        <span class="pm-skeleton" data-shape="lead" data-width="long" />
        <span class="pm-skeleton" data-shape="text" />
        <span class="pm-skeleton" data-shape="text" />
        <span class="pm-skeleton" data-shape="text" data-width="half" />
        <span class="pm-skeleton" data-shape="block" />
      </article>
      <aside class="pm-docs-toc pm-stack pm-gap-3" aria-hidden="true">
        <span class="pm-skeleton" data-shape="eyebrow" />
        <span class="pm-skeleton" data-shape="text" />
        <span class="pm-skeleton" data-shape="text" data-width="long" />
        <span class="pm-skeleton" data-shape="text" data-width="half" />
      </aside>
    </>
  )
}
