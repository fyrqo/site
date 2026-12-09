'use island'
import { onMount } from 'fyrqo'

/**
 * The home hero's background: Fyrqo's model drawn as a field. A quiet grid of dots is the static HTML;
 * a few cells ignite as islands (ember → rose), and each throws off sparks that rise and fade. The
 * pointer ignites the cells it passes. Paused off-screen and in hidden tabs; one still frame when
 * reduced motion is preferred.
 */

const GAP = 26
const EMBER = [255, 106, 0] as const
const ROSE = [255, 45, 117] as const

interface Cell {
  x: number
  y: number
  heat: number
  /** 0 → 1 → 0 over an island's life; 0 = plain dot. */
  life: number
  speed: number
}
interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  ttl: number
  size: number
}

const mix = (t: number): string => {
  const c = EMBER.map((v, i) => Math.round(v + ((ROSE[i] ?? v) - v) * t))
  return `${c[0]},${c[1]},${c[2]}`
}

export function HeroField() {
  let canvas: HTMLCanvasElement | undefined
  onMount(() => {
    const el = canvas
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return undefined
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let cells: Cell[] = []
    const sparks: Spark[] = []
    let cols = 0
    let w = 0
    let h = 0
    let dot = '128,128,128'
    // Light text on a dark page reads fainter at the same alpha.
    let dotAlpha = 0.16
    let frame = 0
    let visible = true
    let last = performance.now()
    let pointer: { x: number; y: number } | null = null

    const readColours = (): void => {
      const c = getComputedStyle(el).color.match(/\d+(\.\d+)?/g)
      if (c && c.length >= 3) {
        dot = `${c[0]},${c[1]},${c[2]}`
        dotAlpha = Number(c[0]) > 128 ? 0.26 : 0.16
      }
    }
    const resize = (): void => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      w = el.clientWidth
      h = el.clientHeight
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cols = Math.ceil(w / GAP) + 1
      const rows = Math.ceil(h / GAP) + 1
      const old = cells
      cells = []
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++)
          cells.push({
            x: c * GAP + (r % 2) * (GAP / 2),
            y: r * GAP,
            heat: 0,
            life: old[r * cols + c]?.life ?? 0,
            speed: 0,
          })
      readColours()
    }
    const ignite = (cell: Cell, speed = 0.35 + Math.random() * 0.4): void => {
      if (cell.speed > 0) return
      cell.speed = speed
      cell.heat = Math.random()
    }
    const step = (dt: number): void => {
      // A few new islands each second, more towards the right where the hero art sits.
      if (Math.random() < dt * 2.2) {
        const c = cells[Math.floor(Math.random() * cells.length)]
        if (c && Math.random() < 0.35 + (0.65 * c.x) / Math.max(w, 1)) ignite(c)
      }
      if (pointer) {
        const p = pointer
        for (const c of cells) if (Math.hypot(c.x - p.x, c.y - p.y) < GAP * 1.6) ignite(c, 1.4)
      }
      for (const c of cells) {
        if (c.speed === 0) continue
        c.life += c.speed * dt * (c.life < 1 && c.speed > 0 ? 1 : -1)
        if (c.life >= 1) {
          c.life = 1
          c.speed = -Math.abs(c.speed) * 0.6
        }
        if (c.life <= 0 && c.speed < 0) {
          c.life = 0
          c.speed = 0
        }
        if (c.life > 0.6 && Math.random() < dt * 3 * c.life && sparks.length < 160)
          sparks.push({
            x: c.x,
            y: c.y,
            vx: (Math.random() - 0.5) * 14,
            vy: -18 - Math.random() * 30,
            age: 0,
            ttl: 1.2 + Math.random() * 1.6,
            size: 0.8 + Math.random() * 1.4,
          })
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        if (!s) continue
        s.age += dt
        s.vx += Math.sin((s.y + s.age * 40) / 23) * dt * 10
        s.x += s.vx * dt
        s.y += s.vy * dt
        if (s.age > s.ttl) sparks.splice(i, 1)
      }
    }
    const draw = (): void => {
      ctx.clearRect(0, 0, w, h)
      for (const c of cells) {
        if (c.life <= 0) {
          ctx.fillStyle = `rgba(${dot},${dotAlpha})`
          ctx.fillRect(c.x - 0.75, c.y - 0.75, 1.5, 1.5)
          continue
        }
        const rgb = mix(c.heat)
        const r = 1 + c.life * 3
        const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r * 5)
        glow.addColorStop(0, `rgba(${rgb},${0.35 * c.life})`)
        glow.addColorStop(1, `rgba(${rgb},0)`)
        ctx.fillStyle = glow
        ctx.fillRect(c.x - r * 5, c.y - r * 5, r * 10, r * 10)
        ctx.fillStyle = `rgba(${rgb},${0.5 + 0.5 * c.life})`
        ctx.beginPath()
        ctx.roundRect(c.x - r, c.y - r, r * 2, r * 2, r * 0.45)
        ctx.fill()
      }
      for (const s of sparks) {
        const k = 1 - s.age / s.ttl
        ctx.fillStyle = `rgba(${mix(1 - k)},${k * 0.9})`
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.size * k + 0.3, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    const loop = (now: number): void => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      step(dt)
      draw()
      frame = visible && !document.hidden ? requestAnimationFrame(loop) : 0
    }
    const start = (): void => {
      if (frame || still.matches || !visible || document.hidden) return
      last = performance.now()
      frame = requestAnimationFrame(loop)
    }
    const stillFrame = (): void => {
      // A calm picture: a handful of lit islands, no motion.
      for (const c of cells) c.life = 0
      for (let i = 0; i < cells.length / 40; i++) {
        const c = cells[Math.floor(Math.random() * cells.length)]
        if (c) {
          c.life = 0.5 + Math.random() * 0.5
          c.heat = Math.random()
        }
      }
      draw()
    }

    resize()
    if (still.matches) stillFrame()
    else {
      for (let i = 0; i < 60; i++) step(0.05)
      start()
    }

    const ro = new ResizeObserver(() => {
      resize()
      if (still.matches) stillFrame()
    })
    ro.observe(el)
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting
      start()
    })
    io.observe(el)
    const host: HTMLElement = el.closest<HTMLElement>('.home-hero') ?? el
    const move = (e: PointerEvent): void => {
      const b = el.getBoundingClientRect()
      pointer = { x: e.clientX - b.left, y: e.clientY - b.top }
    }
    const leave = (): void => {
      pointer = null
    }
    const onVisibility = (): void => start()
    const onMotion = (): void => {
      if (still.matches) {
        cancelAnimationFrame(frame)
        frame = 0
        stillFrame()
      } else start()
    }
    // Light and dark mode change the dot colour (the canvas draws with its CSS colour).
    const mo = new MutationObserver(() => {
      readColours()
      if (still.matches) draw()
    })
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode', 'class'],
    })
    const scheme = matchMedia('(prefers-color-scheme: dark)')
    scheme.addEventListener('change', readColours)
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', onVisibility)
    still.addEventListener('change', onMotion)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      io.disconnect()
      mo.disconnect()
      scheme.removeEventListener('change', readColours)
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', onVisibility)
      still.removeEventListener('change', onMotion)
    }
  })
  return (
    <div class="hero-field" aria-hidden="true">
      <canvas ref={(el: HTMLElement) => (canvas = el as HTMLCanvasElement)} />
    </div>
  )
}
