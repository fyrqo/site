import {
  alertOctagon,
  alertTriangle,
  badgeInfo,
  type IconData,
  icon,
  info,
  lightbulb,
} from '@prismora/icons'

/** GitHub's alert kinds (`> [!NOTE]`), the ones the docs and pages use. */
export type CalloutKind = 'NOTE' | 'TIP' | 'WARNING' | 'IMPORTANT' | 'CAUTION'

/** Each kind as a Prismora alert: its tone, its title and its icon. One table for the docs and the pages. */
export const CALLOUTS: Record<CalloutKind, { tone: string; title: string; icon: IconData }> = {
  NOTE: { tone: 'info', title: 'Note', icon: info },
  TIP: { tone: 'success', title: 'Tip', icon: lightbulb },
  WARNING: { tone: 'warning', title: 'Warning', icon: alertTriangle },
  IMPORTANT: { tone: 'accent', title: 'Important', icon: badgeInfo },
  CAUTION: { tone: 'danger', title: 'Caution', icon: alertOctagon },
}

/** Whether a word is an alert kind. */
export const isCalloutKind = (word: string): word is CalloutKind => Object.hasOwn(CALLOUTS, word)

/** A callout as Prismora's plain-HTML alert (no script): the markup the Callout component renders too. */
export function callout(kind: CalloutKind, body: string, title = CALLOUTS[kind].title): string {
  const c = CALLOUTS[kind]
  return `<div class="pm-alert" data-tone="${c.tone}" role="note"><span class="pm-alert-icon">${icon(c.icon)}</span><p class="pm-alert-title">${title}</p><div class="pm-alert-body">${body}</div></div>`
}
