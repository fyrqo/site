import { For } from 'fyrqo'

/**
 * Links as Prismora's plain-HTML navigation list (`ul.pm-nav-list > li.pm-nav-item > a.pm-nav-link`), the one form
 * every menu of the site uses (the site menu, the docs sidebar and sheet).
 */
export function NavList(props: {
  links: readonly { href: string; label: string }[]
  current: (href: string) => boolean
  labelledby?: string
}) {
  return (
    // biome-ignore lint/a11y/noRedundantRoles: Prismora's nav draws a labelled group's guide line on [role="list"]; the role also keeps the list a list where list-style is none (Safari).
    <ul role="list" class="pm-nav-list" aria-labelledby={props.labelledby}>
      <For each={props.links}>
        {(l) => (
          <li class="pm-nav-item">
            <a
              class="pm-nav-link"
              href={l.href}
              aria-current={props.current(l.href) ? 'page' : undefined}
            >
              <span class="pm-nav-label">{l.label}</span>
            </a>
          </li>
        )}
      </For>
    </ul>
  )
}
