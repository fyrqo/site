import { useNavigation } from 'fyrqo/navigation'

export function NavState() {
  const nav = useNavigation()
  return (
    <p aria-live="polite">
      Navigation: <strong>{nav.state.value}</strong>
    </p>
  )
}
