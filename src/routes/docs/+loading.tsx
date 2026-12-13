/**
 * Shown in place of a docs article while the next one loads (client navigation): Prismora's skeletons in the shape of
 * an article (eyebrow, title, lead, lines, a code block).
 */
export default function DocsLoading() {
  return (
    <article
      class="pm-docs-main pm-stack pm-gap-4 docs-skeleton"
      aria-busy="true"
      aria-label="Loading page"
    >
      <span class="pm-skeleton" style="inline-size: 7rem; block-size: 0.75rem" />
      <span class="pm-skeleton" style="inline-size: 55%; block-size: 2.75rem" />
      <span class="pm-skeleton" style="block-size: 1.25rem" />
      <span class="pm-skeleton" style="inline-size: 60%; block-size: 1.25rem" />
      <span class="pm-skeleton" data-shape="text" />
      <span class="pm-skeleton" data-shape="text" />
      <span class="pm-skeleton" data-shape="text" style="inline-size: 60%" />
      <span class="pm-skeleton" style="block-size: 12rem; border-radius: var(--pm-radius-lg)" />
    </article>
  )
}
