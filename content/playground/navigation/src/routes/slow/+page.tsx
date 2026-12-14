import { sleep } from 'fyrqo/server'

export async function loader() {
  return sleep(1200, { at: new Date().toLocaleTimeString() })
}

export default function Slow(props: { data: { at: string } }) {
  return <h1>Loaded at {props.data.at}</h1>
}
