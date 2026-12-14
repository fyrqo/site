import { Counter } from '../components/Counter.tsx'
import '../app.css'

export const head = { title: 'Counter' }

export default function Home() {
  return (
    <main>
      <h1>Static HTML, one island</h1>
      <p>This text ships no JavaScript. The counter below does.</p>
      <Counter start={1} />
    </main>
  )
}
