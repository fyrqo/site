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
      <form method="post">
        <label>
          Email <input name="email" value={form?.email ?? ''} />
        </label>{' '}
        <button type="submit">Subscribe</button>
        {form?.error ? <p role="alert">{form.error}</p> : null}
      </form>
    </main>
  )
}
