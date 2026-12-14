import { For } from 'fyrqo'
import { sizes } from '../generated/sizes.ts'

/** Brotli KB, measured at build time by the same script that gates CI. */
export const kb = (n: number, digits = 2): string => `${n.toFixed(digits)} KB`

/** What a page can load, each with its measured size and its budget (`src/generated/sizes.ts`). */
export const SIZES = [
  { name: 'A static page', kb: 0, budget: sizes.loader.budget, note: 'no script tag at all' },
  {
    name: 'Island loader',
    kb: sizes.loader.kb,
    budget: sizes.loader.budget,
    note: 'inlined on pages with islands',
  },
  {
    name: 'Runtime: signals + DOM',
    kb: sizes.runtime.kb,
    budget: sizes.runtime.budget,
    note: 'loaded once with the first island, then cached',
  },
  {
    name: 'Global store + persistence',
    kb: sizes.store.kb,
    budget: sizes.store.budget,
    note: 'only when an island uses one',
  },
  {
    name: 'Client navigation (opt-in)',
    kb: sizes.router.kb,
    budget: sizes.router.budget,
    note: 'router, page diffing, navigation state and +loading',
  },
]

/** The sizes as Prismora meters, each drawn against its budget. */
export function SizeMeters() {
  return (
    <For each={SIZES}>
      {(s) => (
        <div class="pm-meter" data-fill="gradient" data-reveal>
          <div class="pm-meter-head">
            <span>{s.name}</span>
            <span class="pm-meter-value">
              <strong class="pm-text-fg">{s.kb === 0 ? '0 KB' : kb(s.kb)}</strong>
              {s.kb === 0 ? null : ` / ${kb(s.budget)}`}
            </span>
          </div>
          <div class="pm-meter-track">
            <div
              class="pm-meter-fill"
              style={`--pm-value:${Math.max((s.kb / s.budget) * 100, 1.2)}`}
            />
          </div>
          <span class="pm-caption">{s.note}</span>
        </div>
      )}
    </For>
  )
}
