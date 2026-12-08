import { signal } from 'fyrqo'
import { beforeNavigate, useNavigation } from 'fyrqo/navigation'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Live view of the client router's navigation state, with two guards:
 * a simulated slow network, and an unsaved-changes check.
 */
export function NavLab() {
  const nav = useNavigation()
  const slow = signal(false)
  const draft = signal('')

  // Guards run before every navigation away from this page, and are removed with the island.
  beforeNavigate(async () => {
    if (draft.value.trim() && !confirm('You have an unsaved draft. Leave this page?')) return false
    if (slow.value) await wait(1500)
    return true
  })

  return (
    <div class="nav-lab">
      <dl class="nav-readout" aria-live="polite">
        <div>
          <dt>state</dt>
          <dd class="nav-state" data-state={nav.state.value}>
            {nav.state.value}
          </dd>
        </div>
        <div>
          <dt>going to</dt>
          <dd>{nav.to.value ? nav.to.value.pathname : '—'}</dd>
        </div>
        <div>
          <dt>progress</dt>
          <dd>
            <span class="nav-meter" style={{ '--p': String(nav.progress.value) }} />
          </dd>
        </div>
      </dl>
      <div class="nav-lab-controls">
        <label class="nav-check">
          <input
            type="checkbox"
            checked={slow.value}
            onChange={(e) => {
              slow.value = (e.currentTarget as HTMLInputElement).checked
            }}
          />
          Slow network: add 1.5 s to every navigation
        </label>
        <label class="nav-draft">
          <span>Unsaved draft (type, then click a link)</span>
          <input
            class="pm-input"
            value={draft.value}
            placeholder="Something worth keeping…"
            onInput={(e) => {
              draft.value = (e.currentTarget as HTMLInputElement).value
            }}
          />
        </label>
      </div>
      <nav class="nav-lab-links" aria-label="Try a navigation">
        <a class="pm-button" data-variant="soft" href="/docs/navigation">
          Docs: Navigation
        </a>
        <a class="pm-button" data-variant="soft" href="/docs/loading-states">
          Docs: Loading states
        </a>
        <a class="pm-button" data-variant="outline" href="/brand">
          Brand page
        </a>
        <a class="pm-button" data-variant="outline" href="/missing-page">
          A 404
        </a>
      </nav>
    </div>
  )
}
