import type { PageProps, RequestContext } from 'fyrqo'
import '../app.css'

export const loader = ({ locals }: RequestContext<'/'>) => ({ visitor: String(locals.visitor) })

export default function Home({ data }: PageProps<'/'>) {
  return (
    <main>
      <h1>Hello, {data.visitor}</h1>
      <p>
        src/hooks.ts put the visitor in locals before the loader ran: <a href="/?name=Ada">be Ada</a>. In the
        terminal, the server line for each request is the hook's console.log.
      </p>
    </main>
  )
}
