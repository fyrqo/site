import { x } from '@prismora/icons'
import type { JSX } from 'fyrqo'
import { Icon } from './Icon.tsx'

/**
 * A bottom sheet on a phone (the site menu, the docs menu): a Prismora drawer as a native popover, so it opens
 * without JavaScript, and light dismiss, Escape and the back button close it (the router closes it on navigation).
 * One way for every sheet: a dialog named by its title, a "Close" button, and a body that stacks its parts.
 */
export function Sheet(props: { id: string; title: string; children: JSX.Element }) {
  return (
    <div
      id={props.id}
      class="pm-drawer"
      data-side="bottom"
      data-sheet
      popover="auto"
      role="dialog"
      aria-labelledby={`${props.id}-title`}
    >
      <header>
        <h2 id={`${props.id}-title`} class="pm-dialog-title">
          {props.title}
        </h2>
      </header>
      <button
        type="button"
        class="pm-button pm-dialog-close"
        data-variant="ghost"
        data-icon
        popovertarget={props.id}
        popovertargetaction="hide"
        aria-label="Close"
      >
        <Icon data={x} />
      </button>
      <div class="pm-dialog-body pm-stack pm-gap-4">{props.children}</div>
    </div>
  )
}
