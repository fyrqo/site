import type { RequestContext } from 'fyrqo'
import { json } from 'fyrqo/server'

export async function POST(ctx: RequestContext) {
  const views = ((await ctx.kv.get<number>('views')) ?? 0) + 1
  await ctx.kv.set('views', views)
  return json({ views })
}
