import { Await, Suspense } from 'fyrqo'
import { defer, sleep } from 'fyrqo/server'

export function loader() {
  return {
    title: 'Release stats',
    stats: defer(sleep(300, { downloads: 1200 })),
  }
}

export default function Stream(props: { data: ReturnType<typeof loader> }) {
  return (
    <>
      <h1>{props.data.title}</h1>
      <Suspense fallback={<p>Loading stats…</p>}>
        <Await value={props.data.stats}>{(s) => <p>{s.downloads} downloads</p>}</Await>
      </Suspense>
    </>
  )
}
