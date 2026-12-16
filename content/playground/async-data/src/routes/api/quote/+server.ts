import { json, sleep } from 'fyrqo/server'

const QUOTES = ['Ship HTML, not JavaScript.', 'The fastest code is the code you never send.', 'Islands load when needed.']
let served = 0

export async function GET() {
  // Slow on purpose, so the loading state shows.
  await sleep(400)
  served++
  // Every fourth answer is an error, so the error state shows too.
  if (served % 4 === 0) return json({ title: 'Busy, try again' }, { status: 503 })
  return json({ text: QUOTES[served % QUOTES.length], served })
}
