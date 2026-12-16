import { For } from 'fyrqo'
import { GRADIENT, ISLAND, SPARK } from '../lib/brand.ts'

/**
 * The Fyrqo mark. The brand's own colours, not the theme's: the mark is the same file everywhere. `id` names its
 * gradient, so two logos on a page (header and footer) each have their own.
 */
export function Logo(props: { id: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={props.id} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <For each={GRADIENT}>
            {([offset, colour]) => <stop offset={offset} stop-color={colour} />}
          </For>
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${props.id})`} />
      <path fill="#fff" fill-opacity="0.6" d={SPARK} />
      <path fill="#fff" d={ISLAND} />
    </svg>
  )
}
