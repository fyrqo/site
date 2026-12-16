import { Await, type PageProps, Suspense } from 'fyrqo'
import { defer, sleep } from 'fyrqo/server'
import '../app.css'

export function loader() {
  return {
    title: 'Release stats',
    stats: defer(sleep(1500, { downloads: 1200 })),
  }
}

export default function Stats({ data }: PageProps<'/'>) {
  return (
    <main>
      <h1>{data.title}</h1>
      <Suspense fallback={<p>Loading stats… (the rest of the page is already here)</p>}>
        <Await value={data.stats}>{(s) => <p>{s.downloads} downloads</p>}</Await>
      </Suspense>
    </main>
  )
}
