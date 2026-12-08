import { arrowRight } from '@prismora/icons'
import type { ErrorProps } from 'fyrqo'
import { Icon } from '../components/Icon.tsx'

export const head = { title: 'Page not found · Fyrqo' }

export default function NotFound(props: ErrorProps) {
  return (
    <section class="pm-hero not-found">
      <p class="eyebrow">404</p>
      <h1>This spark went out.</h1>
      <p class="pm-lead">
        {props.message === 'Not found'
          ? "The page you're looking for doesn't exist, or it moved."
          : props.message}
      </p>
      <div class="hero-actions">
        <a class="pm-button" data-variant="solid" href="/">
          Home <Icon data={arrowRight} />
        </a>
        <a class="pm-button" data-variant="outline" href="/docs">
          Read the docs
        </a>
      </div>
    </section>
  )
}
