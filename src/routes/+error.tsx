import type { ErrorProps } from 'fyrqo'
import { ErrorHero, LOST } from '../components/ErrorHero.tsx'

export const head = ({ data }: { data: ErrorProps }) => ({
  title: `${data.status === 500 ? 'Something went wrong' : `Error ${data.status}`} · Fyrqo`,
})

/** Shown for any error under this folder that no closer `+error.tsx` handles. The site is static: a build error. */
export default function ErrorPage(props: ErrorProps) {
  return (
    <>
      <ErrorHero
        eyebrow={`Error ${props.status}`}
        title={props.status === 500 ? 'Something broke on our side.' : LOST}
        lead={props.message}
        action={{ href: props.url.pathname + props.url.search, label: 'Try again' }}
      />
      {/* In dev only: the stack, at reading width under the hero, its lines wrapped like every code block's. */}
      {props.stack ? (
        <section class="pm-site-section" data-space="sm">
          <pm-code-block label="Stack" wrap class="pm-measure">
            <pre tabindex="0">{props.stack}</pre>
          </pm-code-block>
        </section>
      ) : null}
    </>
  )
}
