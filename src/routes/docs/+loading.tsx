/** Shown in place of a docs article while the next one loads (client navigation). */
export default function DocsLoading() {
  return (
    <>
      <article class="docs-article docs-skeleton" aria-busy="true" aria-label="Loading page">
        <span class="sk sk-eyebrow" />
        <span class="sk sk-title" />
        <span class="sk sk-lead" />
        <span class="sk sk-lead short" />
        <span class="sk sk-line" />
        <span class="sk sk-line" />
        <span class="sk sk-line short" />
        <span class="sk sk-block" />
      </article>
      <aside class="docs-toc" />
    </>
  )
}
