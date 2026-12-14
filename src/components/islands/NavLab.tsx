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
    <div class="pm-stack pm-gap-5" data-test="nav-lab">
      <dl class="pm-dl" data-test="nav-readout" data-divided aria-live="polite">
        <div>
          <dt>state</dt>
          <dd>
            <span
              class="pm-status"
              data-test="nav-state"
              data-state={nav.state.value}
              data-tone={
                nav.state.value === 'idle'
                  ? 'neutral'
                  : nav.state.value === 'submitting'
                    ? 'warning'
                    : 'accent'
              }
              data-pulse={nav.state.value === 'idle' ? undefined : ''}
            >
              <span class="pm-status-dot" aria-hidden="true" />
              {nav.state.value}
            </span>
          </dd>
        </div>
        <div>
          <dt>going to</dt>
          <dd class="pm-font-mono pm-text-sm">{nav.to.value ? nav.to.value.pathname : '—'}</dd>
        </div>
        <div>
          <dt>progress</dt>
          <dd>
            <div class="pm-meter" data-size="sm">
              <div class="pm-meter-track">
                <div class="pm-meter-fill" style={`--pm-value:${nav.progress.value * 100}`} />
              </div>
            </div>
          </dd>
        </div>
      </dl>
      <label class="pm-check-label" data-test="nav-check">
        <input
          type="checkbox"
          class="pm-checkbox"
          checked={slow.value}
          onChange={(e) => {
            slow.value = (e.currentTarget as HTMLInputElement).checked
          }}
        />
        Slow network: add 1.5 s to every navigation
      </label>
      <div class="pm-field">
        <label for="nav-draft">Unsaved draft (type, then click a link)</label>
        <input
          id="nav-draft"
          class="pm-input"
          value={draft.value}
          placeholder="Something worth keeping…"
          onInput={(e) => {
            draft.value = (e.currentTarget as HTMLInputElement).value
          }}
        />
      </div>
      <nav class="pm-cluster" data-test="nav-lab-links" aria-label="Try a navigation">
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
