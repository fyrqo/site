import { Problem, problem, route, s } from 'fyrqo/openapi'
import { json } from 'fyrqo/server'

const Note = s.object({ id: s.integer(), text: s.string() }).named('Note')
const NOTES: Record<number, string> = { 1: 'Ship the playground', 2: 'Write the RFC' }

export const GET = route(
  {
    summary: 'Get a note',
    params: s.object({ id: s.integer().min(1) }),
    responses: { 200: Note, 404: Problem },
  },
  async (_ctx, { params }) => {
    const text = NOTES[params.id]
    if (!text) return problem(404, { detail: `No note ${params.id}` })
    return json({ id: params.id, text })
  },
)
