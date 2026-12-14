import type { Handle } from 'fyrqo/server'

export const handle: Handle = async ({ ctx, resolve }) => {
  ctx.locals.visitor = ctx.url.searchParams.get('name') ?? 'guest'
  const response = await resolve(ctx)
  response.headers.set('x-handled-by', 'src/hooks.ts')
  console.log(`${ctx.request.method} ${ctx.url.pathname} → ${response.status}`)
  return response
}
