import { json, sleep } from 'fyrqo/server'

const QUOTES = ['Ship HTML, not JavaScript.', 'The fastest code is the code you never send.', 'Islands load when needed.']
let served = 0

export async function GET() {
  // Slow on purpose, so the loading state shows.
  await sleep(400)
  return json({ text: QUOTES[served++ % QUOTES.length], served })
}
