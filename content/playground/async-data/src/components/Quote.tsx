import { Show } from 'fyrqo'
import { resource } from 'fyrqo/store'

interface Answer {
  text: string
  served: number
}

/** The endpoint's answer; an error status is an error, so the error state shows. */
async function getQuote(): Promise<Answer> {
  const response = await fetch('/api/quote')
  if (!response.ok) throw new Error(`the server answered ${response.status}`)
  return response.json()
}

export function Quote() {
  const quote = resource(getQuote)
  return (
    <section aria-busy={quote.loading.value}>
      <Show when={quote.data.value} fallback={<p>Loading…</p>}>
        {(q) => (
          <blockquote>
            {q.text} <small>(answer #{q.served})</small>
          </blockquote>
        )}
      </Show>
      <Show when={quote.error.value}>{(e) => <p role="alert">Couldn't load: {String(e)}</p>}</Show>
      <button onClick={() => void quote.refetch()}>{quote.loading.value ? 'Loading…' : 'Another one'}</button>
    </section>
  )
}
