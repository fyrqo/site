/**
 * Where each docs page lives. The installed Fyrqo release is at `/docs/<page>` (its introduction at `/docs`);
 * each older minor is at `/docs/v<minor>/<page>`, its introduction included: a URL may not end in `v0.6`,
 * because the client router and static file servers read `.6` as a file extension.
 * Shared by the content build (scripts/build-content.ts) and the docs routes.
 */

/** The URL of docs page `id` (its file name, `signals`) in the latest docs, or in older minor `minor`. */
export function docUrl(id: string, minor?: string): string {
  if (minor === undefined) return id === 'introduction' ? '/docs' : `/docs/${id}`
  return `/docs/v${minor}/${id}`
}

/** The older minor a docs URL belongs to (`/docs/v0.6/signals` → `0.6`), or undefined for the latest docs. */
export function minorOf(pathname: string): string | undefined {
  return /^\/docs\/v(\d+\.\d+)(?:\/|$)/.exec(pathname)?.[1]
}

/**
 * A link written in docs of an older minor, pointed at that minor: `/docs/islands#x` → `/docs/v0.6/islands#x`,
 * `/docs` → `/docs/v0.6/introduction`. Other links are kept.
 */
export function versionHref(href: string, minor: string): string {
  const m = /^\/docs(?:\/([^#?]*))?([#?].*)?$/.exec(href)
  if (!m) return href
  const path = (m[1] ?? '').replace(/\/+$/, '')
  if (minorOf(href) !== undefined) return href
  return `${docUrl(path || 'introduction', minor)}${m[2] ?? ''}`
}

/**
 * Points every docs link of a Markdown page at older minor `minor`: inline links (`[a](/docs/x)`) and link
 * definitions (`[a]: /docs/x`). Fenced code is left as written.
 */
export function versionLinks(markdown: string, minor: string): string {
  let fence: string | undefined
  return markdown
    .split('\n')
    .map((line) => {
      const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
      // A fence opens on any marker line; it closes (CommonMark) only on a line that is nothing but a marker of the
      // same character, at least as long: a "```ts" inside a "````md" example does not close it.
      if (marker && fence === undefined) {
        fence = marker
        return line
      }
      if (
        marker &&
        fence !== undefined &&
        line.trim() === marker &&
        marker[0] === fence[0] &&
        marker.length >= fence.length
      ) {
        fence = undefined
        return line
      }
      if (fence !== undefined) return line
      // Inline code (`[a](/docs/x)` written as an example) is left as written: only the text between code spans moves.
      return line
        .split(/(`+[^`]*`+)/)
        .map((part, i) =>
          i % 2 === 1
            ? part
            : part.replace(
                /(\]\(\s*<?)(\/docs[^)\s>]*)/g,
                (_, head: string, href: string) => head + versionHref(href, minor),
              ),
        )
        .join('')
        .replace(
          /^(\s*\[[^\]]+\]:\s*<?)(\/docs\S*?)(?=>|\s|$)/,
          (_, head: string, href: string) => {
            return head + versionHref(href, minor)
          },
        )
    })
    .join('\n')
}
