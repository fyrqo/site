import { Show } from 'fyrqo'
import { resource } from 'fyrqo/store'

export function Quote() {
  const quote = resource(() => fetch('/api/quote').then((r) => r.json() as Promise<{ text: string; served: number }>))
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
