import type { ErrorProps } from 'fyrqo'
import { ErrorHero, LOST } from '../components/ErrorHero.tsx'

export const head = { title: 'Page not found · Fyrqo' }

/** Not found: the sentence for a reader, and the reason under it only when a page gave one of its own. */
export default function NotFound(props: ErrorProps) {
  const own = props.message && !/^not found$/i.test(props.message) ? ` ${props.message}` : ''
  return (
    <ErrorHero
      eyebrow="404"
      title={LOST}
      lead={`The page you're looking for doesn't exist, or it moved.${own}`}
      action={{ href: '/docs', label: 'Read the docs' }}
    />
  )
}
