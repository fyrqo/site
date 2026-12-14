import type { Handle } from 'fyrqo/server'

export const handle: Handle = async ({ ctx, resolve }) => {
  const started = performance.now()
  ctx.locals.visitor = ctx.request.headers.get('x-visitor') ?? 'guest'
  const response = await resolve(ctx)
  response.headers.set('server-timing', `app;dur=${(performance.now() - started).toFixed(1)}`)
  response.headers.set('x-handled-by', 'src/hooks.ts')
  console.log(`${ctx.request.method} ${ctx.url.pathname} → ${response.status}`)
  return response
}
