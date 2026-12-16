import { For } from 'fyrqo'
import { sizes } from '../generated/sizes.ts'

/** A size as the site writes every size: brotli KB, two decimals, measured at build time by CI's own script. */
export const kb = (n: number): string => `${n.toFixed(2)} KB`

interface Part {
  name: string
  kb: number
  /** Its budget, when it has one: the size CI fails the build above. */
  budget?: number
  note: string
}

/** What a page can load, each with its measured size and its budget (`src/generated/sizes.ts`). */
export const SIZES: Part[] = [
  { name: 'A static page', kb: 0, note: 'no script tag at all' },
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

/**
 * The sizes as Prismora meters. Each bar ends at its budget, and the budgets sit just above the sizes on purpose: any
 * growth fails the build and has to be argued for, so full bars are the point, not a warning.
 */
export function SizeMeters() {
  return (
    <div class="pm-stack pm-gap-4">
      <For each={SIZES}>
        {(s) => (
          <div class="pm-meter" data-fill="gradient">
            <div class="pm-meter-head">
              <span>{s.name}</span>
              <span class="pm-meter-value">
                <strong class="pm-text-fg">{s.kb === 0 ? '0 KB' : kb(s.kb)}</strong>
                {s.budget === undefined ? null : ` of ${kb(s.budget)}`}
              </span>
            </div>
            {s.budget === undefined ? null : (
              <div class="pm-meter-track">
                <div class="pm-meter-fill" style={`--pm-value:${(s.kb / s.budget) * 100}`} />
              </div>
            )}
            <span class="pm-caption">{s.note}</span>
          </div>
        )}
      </For>
      <p class="pm-caption">
        Each bar ends at its budget. Budgets are set just above the sizes on purpose: a change that
        grows one fails the build until it is justified.
      </p>
    </div>
  )
}
