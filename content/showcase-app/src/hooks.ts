import type { Handle } from 'fyrqo/server'

export const handle: Handle = async ({ ctx, resolve }) => {
  ctx.locals.visitor = ctx.request.headers.get('x-visitor') ?? 'guest'
  const response = await resolve(ctx)
  response.headers.set('x-handled-by', 'src/hooks.ts')
  return response
}
