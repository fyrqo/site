import { json } from 'fyrqo/server'
import { docs } from '../../generated/docs.ts'

/** The docs search index, prerendered to /search.json by the static adapter. */
export const GET = () =>
  json(
    docs.map(({ slug, title, section, description, text }) => ({
      slug,
      title,
      section,
      description,
      text,
    })),
    { headers: { 'cache-control': 'public, max-age=300' } },
  )
