import type { PageProps } from 'fyrqo'
import { sleep } from 'fyrqo/server'

export async function loader() {
  return sleep(1200, { at: new Date().toLocaleTimeString() })
}

export default function Slow({ data }: PageProps<'/slow'>) {
  return <h1>Loaded at {data.at}</h1>
}
