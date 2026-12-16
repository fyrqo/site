import { arrowRight } from '@prismora/icons'
import { Icon } from './Icon.tsx'

/** The headline of a page that went wrong, when its status has no sentence of its own. */
export const LOST = 'This spark went out.'

/**
 * The hero of the 404 and error pages: what happened, and two ways on, as large as the home page's (one size for a
 * hero's actions). The first action is the one to take; Home is the way out, never stressed.
 */
export function ErrorHero(props: {
  eyebrow: string
  title: string
  lead: string
  action: { href: string; label: string }
}) {
  return (
    <section class="pm-hero" data-fill>
      <p class="pm-eyebrow">{props.eyebrow}</p>
      <h1 class="pm-display">{props.title}</h1>
      <p class="pm-lead">{props.lead}</p>
      <div class="pm-cluster pm-justify-center pm-gap-3">
        <a class="pm-button" data-variant="solid" data-size="lg" href={props.action.href}>
          {props.action.label} <Icon data={arrowRight} />
        </a>
        <a class="pm-button" data-variant="outline" data-size="lg" href="/">
          Home
        </a>
      </div>
    </section>
  )
}
