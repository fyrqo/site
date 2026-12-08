import { type IconData, icon } from '@prismora/icons'

/** A Prismora icon as inline SVG. Decorative unless `label` is given. */
export function Icon(props: { data: IconData; label?: string; size?: string }) {
  return (
    <span
      class="icon"
      innerHTML={icon(props.data, {
        ...(props.label ? { label: props.label } : {}),
        ...(props.size ? { size: props.size } : {}),
      })}
    />
  )
}
