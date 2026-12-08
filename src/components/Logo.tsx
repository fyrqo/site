/** The Fyrqo spark: three settled shards and one lifted, lit shard (an island). */
const SPARK =
  'M27.7 33.7V12.7Q20.2 26.2 6.7 33.7ZM27.7 36.3V57.3Q20.2 43.8 6.7 36.3ZM30.3 36.3V57.3Q37.8 43.8 51.3 36.3Z'
const ISLAND = 'M34 30V9Q41.5 22.5 55 30Z'

export function Logo() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="fyrqo-g" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#FF8A00" />
          <stop offset="0.5" stop-color="#FF6A00" />
          <stop offset="1" stop-color="#FF2D75" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#fyrqo-g)" />
      <path fill="#fff" fill-opacity="0.6" d={SPARK} />
      <path fill="#fff" d={ISLAND} />
    </svg>
  )
}
