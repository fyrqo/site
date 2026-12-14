/**
 * The showcase became the playground. Links to it still arrive: this page sends the reader on at once, on any static
 * host, and is kept out of search (a `_redirects` rule would hide a page, which check-output refuses).
 */
import { SITE } from '../../lib/site.ts'

export const head = {
  title: 'Moved to the playground · Fyrqo',
  description: 'The showcase is now the playground: example apps you edit and run in the browser.',
  meta: [
    { 'http-equiv': 'refresh', content: '0; url=/playground' },
    { name: 'robots', content: 'noindex' },
  ],
  links: [{ rel: 'canonical', href: `${SITE}/playground` }],
}

export default function Showcase() {
  return (
    <section class="pm-page" data-width="narrow">
      <h1>The showcase is now the playground</h1>
      <p>
        <a href="/playground">Open the playground</a>: example apps you edit and run in your
        browser.
      </p>
    </section>
  )
}
