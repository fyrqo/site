/**
 * The link preview card of every page (`og` in fyrqo.config.ts): drawn at build time, 1200 × 630.
 * Laid out by satori, so every box with more than one child is `display:flex`.
 */
interface Card {
  title: string
  description: string
  path: string
}

/**
 * Titles carry the brand ("Routing · Fyrqo", "Routing · Fyrqo 0.6", "Fyrqo: ship HTML…"); the card shows it once,
 * in its header, and an older docs version in its badge.
 */
const pageTitle = (title: string): string => {
  const rest = title.replace(/\s*[·|–—]\s*Fyrqo(?:\s+\d+\.\d+)?\s*$/, '').replace(/^Fyrqo:\s*/, '')
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

const clip = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text

export default function OgCard(card: Card) {
  const title = pageTitle(card.title)
  const size = title.length <= 28 ? 88 : title.length <= 52 ? 70 : 56
  // Older docs (`/docs/v0.6/…`) say which version they describe.
  const minor = /^\/docs\/v(\d+\.\d+)\//.exec(card.path)?.[1]
  const section = minor ? `Docs ${minor}` : card.path.startsWith('/docs') ? 'Docs' : ''
  return (
    <div style="display:flex;width:100%;height:100%;background:#120b08;color:#fff6ef;font-family:Inter">
      <div style="display:flex;position:absolute;top:-220px;right:-160px;width:720px;height:720px;border-radius:9999px;background:radial-gradient(circle, rgba(255,106,26,0.42), rgba(255,45,117,0.10) 55%, rgba(18,11,8,0) 72%)" />
      <div style="display:flex;flex-direction:column;justify-content:space-between;flex-grow:1;margin:68px 80px">
        <div style="display:flex;align-items:center;gap:18px">
          <svg
            width="56"
            height="56"
            viewBox="5 7 52 52"
            fill="#ff7a1a"
            role="img"
            aria-label="Fyrqo"
          >
            <path
              fill-opacity="0.6"
              d="M27.7 33.7V12.7Q20.2 26.2 6.7 33.7ZM27.7 36.3V57.3Q20.2 43.8 6.7 36.3ZM30.3 36.3V57.3Q37.8 43.8 51.3 36.3Z"
            />
            <path d="M34 30V9Q41.5 22.5 55 30Z" />
          </svg>
          <div style="display:flex;font-family:Space Grotesk;font-size:40px;font-weight:700;letter-spacing:-0.02em">
            Fyrqo
          </div>
          {section ? (
            <div style="display:flex;margin-left:8px;padding:6px 16px;border-radius:9999px;border:2px solid rgba(255,122,26,0.55);color:#ffb37a;font-size:24px">
              {section}
            </div>
          ) : null}
        </div>
        <div style="display:flex;flex-direction:column;gap:22px">
          <div
            style={`display:flex;font-family:Space Grotesk;font-size:${size}px;font-weight:700;line-height:1.05;letter-spacing:-0.03em`}
          >
            {clip(title, 90)}
          </div>
          {card.description ? (
            <div style="display:flex;font-size:30px;line-height:1.4;color:rgba(255,246,239,0.74)">
              {clip(card.description, 170)}
            </div>
          ) : null}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:24px;color:rgba(255,246,239,0.55)">
          <div style="display:flex;width:120px;height:6px;border-radius:3px;background:linear-gradient(90deg, #ff7a1a, #ff2d75)" />
          <div style="display:flex">www.fyrqo.com{card.path === '/' ? '' : card.path}</div>
        </div>
      </div>
    </div>
  )
}
