/**
 * Shown in place of a docs article while the next one loads (client navigation): Prismora's skeletons in the shape of
 * an article (eyebrow, title, lead, lines, a code block).
 */
export default function DocsLoading() {
  return (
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
  )
}
