import { TextSize } from '../components/TextSize.tsx'
import '../prefs.ts'
import '../app.css'

export default function Home() {
  return (
    <main>
      <h1>Reading settings</h1>
      <p>Switch the size, then reload: the server renders the page with it, before any script runs.</p>
      <TextSize />
    </main>
  )
}
