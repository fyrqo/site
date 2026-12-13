import type { IconData } from '@prismora/icons'

/**
 * A Prismora icon as inline SVG, the element itself (as `icon()` from `@prismora/icons` writes it), so Prismora's
 * rules for an icon inside a button, a search trigger or a nav link apply. Decorative unless `label` is given.
 */
export function Icon(props: { data: IconData; label?: string; size?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={props.size ?? '1em'}
      height={props.size ?? '1em'}
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="pm-icon"
      data-icon={props.data.name}
      style="stroke-width: var(--pm-icon-stroke, 2); flex: none"
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : 'true'}
      focusable="false"
      innerHTML={props.data.body}
    />
  )
}
