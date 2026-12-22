import { Lexer } from 'marked'

interface Part {
  name: string
  body: string
}

/**
 * The generated reference has one H2 per import. Use Markdown tokens so a heading inside a code
 * fence is never a boundary. Each import becomes the page title, so promote its other headings.
 */
export function apiSections(markdown: string) {
  const intro: Part = { name: '', body: '' }
  const imports: Part[] = []
  let current = intro
  for (const token of Lexer.lex(markdown)) {
    if (token.type === 'heading' && token.depth === 2) {
      const name = /^`(fyrqo(?:\/[a-z0-9-]+)*)`$/.exec(token.text)?.[1]
      if (!name || imports.some((p) => p.name === name))
        throw new Error(`Unexpected or duplicate API import heading: ${token.text}`)
      current = { name, body: '' }
      imports.push(current)
    } else {
      current.body += current !== intro && token.type === 'heading' ? token.raw.slice(1) : token.raw
    }
  }
  if (!imports.length) throw new Error('The API reference is missing its import headings')
  return { intro: intro.body, imports }
}

interface ImportPage {
  title: string
  url: string
  toc: { id: string; text: string }[]
  apiAnchor: string
}

/** Every old fragment is still a real link to the signature, including when JavaScript is off. */
export function apiIndex(pages: ImportPage[], escapeHtml: (text: string) => string): string {
  const rows = pages.map(({ title, url, apiAnchor, toc }) => {
    const links = toc.map(
      ({ id, text }) => `<a id="${id}" href="${url}#${id}">${escapeHtml(text)}</a>`,
    )
    const detail = links.length
      ? `<details><summary>Jump to a signature</summary><p>${links.join(', ')}</p></details>`
      : ''
    return `<li><a id="${apiAnchor}" href="${url}"><code>${title}</code></a>${detail}</li>`
  })
  return `<ul data-api-index>${rows.join('')}</ul>`
}
