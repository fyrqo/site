import '../app.css'
export default function Home() {
  return (
    <main>
      <h1>Notes API</h1>
      <ul>
        <li><a href="/api/notes/1">/api/notes/1</a>: a note</li>
        <li><a href="/api/notes/9">/api/notes/9</a>: 404, as a problem</li>
        <li><a href="/api/notes/abc">/api/notes/abc</a>: 400, the param is not an integer</li>
      </ul>
    </main>
  )
}
