import { computed, For, Show, signal } from 'fyrqo'

const TARGETS = [
  'Bun',
  'Node',
  'Deno',
  'Static hosts',
  'Cloudflare',
  'Vercel',
  'Netlify',
  'AWS Lambda',
  'Rust server',
  'Tauri apps',
]

/** A signal, a computed list and the two control-flow components: each keystroke updates only the list. */
export function SignalsDemo() {
  const query = signal('')
  const shown = computed(() =>
    TARGETS.filter((r) => r.toLowerCase().includes(query.value.trim().toLowerCase())),
  )
  return (
    <div class="pm-stack pm-gap-3" data-test="signals-demo">
      <input
        class="pm-input"
        type="search"
        placeholder="Filter targets"
        aria-label="Filter targets"
        value={query.value}
        onInput={(e) => {
          if (e.target instanceof HTMLInputElement) query.value = e.target.value
        }}
      />
      <p class="pm-text-sm pm-muted" aria-live="polite">
        {shown.value.length} of {TARGETS.length} targets
      </p>
      <Show when={shown.value.length > 0} fallback={<p class="pm-text-sm">No target matches.</p>}>
        <div class="pm-cluster pm-gap-2">
          <For each={shown.value}>
            {(t) => (
              <span class="pm-badge" data-variant="soft">
                {t}
              </span>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
