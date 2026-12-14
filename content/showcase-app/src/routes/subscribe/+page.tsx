import type { PageProps, RequestContext } from 'fyrqo'
import { redirect } from 'fyrqo/server'

export const head = { title: 'Subscribe' }

export const action = async (ctx: RequestContext<'/subscribe'>) => {
  const form = await ctx.request.formData()
  const email = String(form.get('email') ?? '')
  if (!email.includes('@')) return { error: 'Enter a valid email', email }
  return redirect('/posts/hello')
}

export default function Subscribe({ form }: PageProps<'/subscribe'>) {
  return (
    <form method="post">
      <input name="email" type="email" value={form?.email ?? ''} required />
      {form?.error ? <p role="alert">{form.error}</p> : null}
      <button type="submit">Subscribe</button>
    </form>
  )
}
