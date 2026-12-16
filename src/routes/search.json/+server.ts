import { json } from 'fyrqo/server'
import { docs } from '../../generated/docs.ts'
import { CACHE_SHORT } from '../../lib/llms.ts'

/** The docs search index, prerendered to /search.json by the static adapter: each page, with its headings to search. */
export const GET = () =>
  json(
    docs.map(({ url, title, section, description, toc }) => ({
      url,
      title,
      section,
      description,
      headings: toc.map((h) => h.text),
    })),
    { headers: { 'cache-control': CACHE_SHORT } },
  )
