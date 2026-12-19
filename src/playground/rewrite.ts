/**
 * The preview's HTML, rewritten as the server worker sends it: root-relative links pointed at the preview's prefix,
 * cut between chunks only where no tag is split, and the console bridge's tag. Pure functions, tested on their own.
 */
import { PREVIEW, RUNTIME, RUNTIME_ROOT } from './protocol.ts'

/** A root-relative path of the app: not `//host`, not the playground's runtime, not already in the preview. */
const APP_PATH = `\\/(?!\\/|${RUNTIME_ROOT.slice(1)}/|${PREVIEW.slice(1)}/)`
/** URL attributes whose root-relative value is a page or file of the app (srcset's candidates each). */
const URL_ATTRIBUTE = new RegExp(
  `(\\s(?:href|src|action|formaction|poster|data)=["'])${APP_PATH}`,
  'g',
)
const SRCSET = /(\s(?:srcset|imagesrcset)=["'])([^"']*)/g
const SRCSET_URL = new RegExp(`(^|,\\s*)${APP_PATH}`, 'g')
const REFRESH = new RegExp(
  `(<meta\\s[^>]*http-equiv=["']?refresh["']?[^>]*content=["'][^"']*url=)${APP_PATH}`,
  'gi',
)
/** Elements whose text is not markup: a link written in their text stays as it is. */
const RAW_TEXT = /<(script|style|textarea|pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi

/**
 * Points root-relative links of a page at the preview's prefix, so a document navigation stays in it: URL attributes,
 * srcset candidates and a refresh meta, outside script, style, pre and code. Links made in the browser are kept in by
 * the console bridge, and a page that still gets out is brought back by the host.
 */
export function prefixLinks(html: string, base: string): string {
  const prefix = (text: string) =>
    text
      .replace(URL_ATTRIBUTE, (_, attr: string) => `${attr}${base}/`)
      .replace(
        SRCSET,
        (_, attr: string, list: string) =>
          `${attr}${list.replace(SRCSET_URL, (_m, sep: string) => `${sep}${base}/`)}`,
      )
      .replace(REFRESH, (_, head: string) => `${head}${base}/`)
  let out = ''
  let at = 0
  for (const m of html.matchAll(RAW_TEXT)) {
    const start = m.index ?? 0
    const [open = ''] = /^<[^>]*>/.exec(m[0]) ?? []
    out += prefix(html.slice(at, start)) + prefix(open) + m[0].slice(open.length)
    at = start + m[0].length
  }
  return out + prefix(html.slice(at))
}

/** How much of a page may wait for the rest of a tag cut across chunks. */
const CARRY_LIMIT = 4096

/**
 * Where a chunk of HTML can be cut so no tag is split: before the last `<` that has no `>` after it (a tag still
 * open), or before an element of raw text still open; the end when neither.
 */
export function safeCut(text: string): number {
  const lt = text.lastIndexOf('<')
  const open = lt >= 0 && text.indexOf('>', lt) < 0 ? lt : text.length
  const raw = /<(script|style|textarea|pre|code)\b[^>]*>(?![\s\S]*<\/\1>)/i.exec(text)
  const cut = raw ? Math.min(raw.index, open) : open
  return text.length - cut > CARRY_LIMIT ? text.length : cut
}

/** The console bridge's tag: first thing in `<head>`, with the session's base and the cookies the page can read. */
export function bridgeTag(base: string, cookies: string): string {
  const attr = (v: string) => v.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  return `<script src="${RUNTIME}/client/console-bridge.js" data-base="${attr(base)}" data-cookies="${attr(cookies)}"></script>`
}
