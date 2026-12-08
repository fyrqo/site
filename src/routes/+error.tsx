import { arrowRight } from '@prismora/icons'
import type { ErrorProps } from 'fyrqo'
import { Icon } from '../components/Icon.tsx'

export const head = ({ data }: { data: ErrorProps }) => ({
  title: `${data.status === 500 ? 'Something went wrong' : `Error ${data.status}`} · Fyrqo`,
})

const TITLES: Record<number, string> = {
  401: 'You need to sign in.',
  403: "You can't open this page.",
  500: 'Something broke on our side.',
  503: "We're down for a moment.",
}

/** Shown for any error under this folder that no closer `+error.tsx` handles. */
export default function ErrorPage(props: ErrorProps) {
  return (
    <section class="pm-hero not-found">
      <p class="eyebrow">Error {props.status}</p>
      <h1>{TITLES[props.status] ?? 'This spark went out.'}</h1>
      <p class="pm-lead">{props.message}</p>
      {props.stack ? <pre class="error-stack">{props.stack}</pre> : null}
      <div class="hero-actions">
        <a class="pm-button" data-variant="solid" href={props.url.pathname}>
          Try again
        </a>
        <a class="pm-button" data-variant="outline" href="/">
          Home <Icon data={arrowRight} />
        </a>
      </div>
    </section>
  )
}
