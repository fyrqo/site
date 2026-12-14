/**
 * The store between the home demo's two islands: a wire through it, with a pulse each time the store changes
 * (art.css, driven by the meter island's data-beat). Decorative: the badge and caption beside it say what it is.
 */
export function StoreWire() {
  return (
    <svg class="isl-wire" viewBox="0 0 144 24" aria-hidden="true">
      <path class="isl-wire-base" d="M2 12 H142" />
      <path class="isl-wire-pulse" d="M2 12 H142" pathLength="100" />
      <circle class="isl-wire-node" cx="72" cy="12" r="8" />
      <circle class="isl-wire-core" cx="72" cy="12" r="3" />
    </svg>
  )
}
