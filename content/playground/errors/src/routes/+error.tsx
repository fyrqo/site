import type { ErrorProps } from 'fyrqo'

export default function ErrorPage(props: ErrorProps) {
  return (
    <section>
      <h1>{props.status}</h1>
      <p>{props.message}</p>
    </section>
  )
}
