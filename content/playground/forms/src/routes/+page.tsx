import type { PageProps, RequestContext } from 'fyrqo'
import { redirect } from 'fyrqo/server'
import '../app.css'

export const head = { title: 'Subscribe' }

export const action = async (ctx: RequestContext<'/'>) => {
  const form = await ctx.request.formData()
  const email = String(form.get('email') ?? '').trim()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Enter an email like you@example.com', email }
  return redirect(`/thanks?email=${encodeURIComponent(email)}`)
}

export default function Subscribe({ form }: PageProps<'/'>) {
  return (
    <main>
      <h1>Subscribe</h1>
      {/* novalidate: the server's check is the point here; the browser's would answer first. */}
      <form method="post" novalidate>
        <label>
          Email{' '}
          <input
            name="email"
            type="email"
            autocomplete="email"
            required
            value={form?.email ?? ''}
            aria-invalid={form?.error ? 'true' : undefined}
            aria-describedby={form?.error ? 'email-error' : undefined}
          />
        </label>{' '}
        <button type="submit">Subscribe</button>
        {form?.error ? (
          <p id="email-error" role="alert">
            {form.error}
          </p>
        ) : null}
      </form>
    </main>
  )
}
