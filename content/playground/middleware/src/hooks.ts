import type { Handle } from 'fyrqo/server'

export const handle: Handle = async ({ ctx, resolve }) => {
  ctx.locals.visitor = ctx.url.searchParams.get('name') ?? 'guest'
  const resolved = await resolve(ctx)
  // A copy: some responses' headers can't change (a redirect, a fetched one).
  const response = new Response(resolved.body, resolved)
  response.headers.set('x-handled-by', 'src/hooks.ts')
  console.log(`${ctx.request.method} ${ctx.url.pathname} → ${response.status}`)
  return response
}
