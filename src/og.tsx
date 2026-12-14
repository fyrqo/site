/**
 * The link preview card of every page (`og` in fyrqo.config.ts): drawn at build time, 1200 × 630.
 * Laid out by satori, so every box with more than one child is `display:flex`.
 */
import { BRAND, ISLAND, SPARK } from './lib/brand.ts'
import { SITE } from './lib/site.ts'

/** A brand colour (`#RRGGBB`) at `alpha`, as satori reads it. */
const alpha = (hex: string, a: number): string => {
  const n = Number.parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}
const HOST = new URL(SITE).host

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
    <div
      style={`display:flex;width:100%;height:100%;background:${BRAND.ink};color:${BRAND.paper};font-family:Inter`}
    >
      <div
        style={`display:flex;position:absolute;top:-220px;right:-160px;width:720px;height:720px;border-radius:9999px;background:radial-gradient(circle, ${alpha(BRAND.flame, 0.42)}, ${alpha(BRAND.magenta, 0.1)} 55%, ${alpha(BRAND.ink, 0)} 72%)`}
      />
      <div style="display:flex;flex-direction:column;justify-content:space-between;flex-grow:1;margin:68px 80px">
        <div style="display:flex;align-items:center;gap:18px">
          <svg
            width="56"
            height="56"
            viewBox="5 7 52 52"
            fill={BRAND.ember}
            role="img"
            aria-label="Fyrqo"
          >
            <path fill-opacity="0.6" d={SPARK} />
            <path d={ISLAND} />
          </svg>
          <div style="display:flex;font-family:Space Grotesk;font-size:40px;font-weight:700;letter-spacing:-0.02em">
            Fyrqo
          </div>
          {section ? (
            <div
              style={`display:flex;margin-left:8px;padding:6px 16px;border-radius:9999px;border:2px solid ${alpha(BRAND.ember, 0.55)};color:${BRAND.ember};font-size:24px`}
            >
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
            <div
              style={`display:flex;font-size:30px;line-height:1.4;color:${alpha(BRAND.paper, 0.74)}`}
            >
              {clip(card.description, 170)}
            </div>
          ) : null}
        </div>
        <div
          style={`display:flex;align-items:center;justify-content:space-between;font-size:24px;color:${alpha(BRAND.paper, 0.55)}`}
        >
          <div
            style={`display:flex;width:120px;height:6px;border-radius:3px;background:linear-gradient(90deg, ${BRAND.ember}, ${BRAND.magenta})`}
          />
          <div style="display:flex">
            {HOST}
            {card.path === '/' ? '' : card.path}
          </div>
        </div>
      </div>
    </div>
  )
}
