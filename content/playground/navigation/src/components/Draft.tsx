import { signal } from 'fyrqo'
import { beforeNavigate } from 'fyrqo/navigation'

export function Draft() {
  const draft = signal('')
  // A guard runs before each navigation away while this island is on the page.
  beforeNavigate(() => !draft.value.trim() || confirm('Leave your unsaved draft?'))
  return (
    <label>
      Draft <input value={draft.value} onInput={(e) => (draft.value = e.currentTarget.value)} />
    </label>
  )
}
