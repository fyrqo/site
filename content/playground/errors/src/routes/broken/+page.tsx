import { error } from 'fyrqo/server'

export function loader() {
  throw error(503, 'The database is taking a nap')
}

export default function Broken() {
  return <h1>Never shown</h1>
}
