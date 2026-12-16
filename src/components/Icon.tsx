import type { IconData } from '@prismora/icons'

/**
 * A Prismora icon as inline SVG, the element itself (as `icon()` from `@prismora/icons` writes it), so Prismora's
 * rules for an icon inside a button, a search trigger or a nav link apply. Its size is Prismora's icon scale
 * (`size`: sm, md or lg, as `data-size`), or the one the control around it sets. Decorative unless `label` is given.
 */
export function Icon(props: { data: IconData; label?: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="pm-icon"
      data-size={props.size}
      data-icon={props.data.name}
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : 'true'}
      focusable="false"
      innerHTML={props.data.body}
    />
  )
}
