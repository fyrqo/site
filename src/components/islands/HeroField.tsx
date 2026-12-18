import { onMount } from 'fyrqo'

/**
 * The home hero's background: heat ribbons. Thin lines of ember and rose light drift like heat
 * haze over a forge, brightest behind the art and fading out behind the text; now and then a spark
 * runs along one, as a request runs through an app. The pointer bends the ribbons near it.
 * Paused off-screen and in hidden tabs, at most 30 frames a second; one still frame when reduced motion is preferred.
 * Its colours are the theme's accent and secondary, read from the page.
 */

const LINES = 26
const STEP = 14
type Rgb = readonly [number, number, number]
let EMBER: Rgb = [255, 106, 0]
let ROSE: Rgb = [255, 45, 117]

/** A CSS colour (any syntax the browser knows, oklch included) as sRGB: painted on one pixel and read back. */
function rgbOf(colour: string): Rgb | undefined {
  const c = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
  if (!c || !colour) return undefined
  c.fillStyle = colour
  c.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0] = c.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

/** The minimum time between two frames: about 30 a second is enough for slow ribbons. */
const FRAME_MS = 33

interface Runner {
  line: number
  x: number
  speed: number
}

const tint = (t: number, a: number): string => {
  const c = EMBER.map((v, i) => Math.round(v + ((ROSE[i] ?? v) - v) * t))
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`
}

export function HeroField() {
  let canvas: HTMLCanvasElement | undefined
  onMount(() => {
    const el = canvas
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return undefined
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const runners: Runner[] = []
    let w = 0
    let h = 0
    let time = Math.random() * 100
    let frame = 0
    let visible = true
    let last = performance.now()
    let light = false
    let pointer = { x: 0, y: 0, pull: 0 }
    let target = 0

    const scheme = matchMedia('(prefers-color-scheme: dark)')
    // The colour mode the page is in: the theme's choice (data-mode), else the system's. And the theme's colours.
    const readMode = (): void => {
      const mode = document.documentElement.dataset.mode
      light = mode === 'light' || mode === 'dark' ? mode === 'light' : !scheme.matches
      const css = getComputedStyle(document.documentElement)
      EMBER = rgbOf(css.getPropertyValue('--pm-color-accent-solid').trim()) ?? EMBER
      ROSE = rgbOf(css.getPropertyValue('--pm-color-secondary-solid').trim()) ?? ROSE
    }
    const resize = (): void => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      w = el.clientWidth
      h = el.clientHeight
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      readMode()
    }

    /** The y of ribbon `i` at x: a sum of slow waves, bent away from the pointer. */
    const yAt = (i: number, x: number): number => {
      const k = i / (LINES - 1)
      const u = x / Math.max(w, 1)
      let y =
        h * (0.18 + 0.64 * k) +
        Math.sin(u * 5.2 + time * 0.35 + k * 2.4) * h * 0.07 +
        Math.sin(u * 11.7 - time * 0.22 + k * 5.1) * h * 0.025 +
        Math.sin(u * 2.1 + time * 0.12 + i) * h * 0.05
      if (pointer.pull > 0.01) {
        const dx = x - pointer.x
        const dy = y - pointer.y
        const d2 = dx * dx + dy * dy
        y += (dy / Math.sqrt(d2 + 1)) * 46 * pointer.pull * Math.exp(-d2 / 9000)
      }
      return y
    }
    /** How bright the ribbons are at x: dim behind the copy, full behind the art. */
    const weight = (x: number): number => {
      const u = x / Math.max(w, 1)
      return 0.18 + 0.82 * Math.min(1, Math.max(0, (u - 0.2) / 0.45))
    }

    const draw = (): void => {
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter'
      for (let i = 0; i < LINES; i++) {
        const k = i / (LINES - 1)
        const g = ctx.createLinearGradient(0, 0, w, 0)
        const a = (light ? 0.24 : 0.42) * (0.55 + 0.45 * Math.sin(time * 0.4 + i * 0.9) ** 2)
        g.addColorStop(0, tint(k, 0))
        g.addColorStop(0.35, tint(k, a * weight(w * 0.35)))
        g.addColorStop(0.75, tint(1 - k, a))
        g.addColorStop(1, tint(1 - k, a * 0.4))
        ctx.strokeStyle = g
        ctx.lineWidth = 1.1
        ctx.beginPath()
        for (let x = 0; x <= w + STEP; x += STEP) {
          const y = yAt(i, x)
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      for (const r of runners) {
        const y = yAt(r.line, r.x)
        const k = r.line / (LINES - 1)
        const a = weight(r.x)
        const glow = ctx.createRadialGradient(r.x, y, 0, r.x, y, 26)
        glow.addColorStop(0, tint(k, 0.9 * a))
        glow.addColorStop(0.25, tint(k, 0.35 * a))
        glow.addColorStop(1, tint(k, 0))
        ctx.fillStyle = glow
        ctx.fillRect(r.x - 26, y - 26, 52, 52)
        // The trail: the ribbon lit for a stretch behind the spark.
        ctx.strokeStyle = tint(k, 0.55 * a)
        ctx.lineWidth = 1.6
        ctx.beginPath()
        for (let t = 0; t <= 10; t++) {
          const x = r.x - t * 9
          if (t === 0) ctx.moveTo(x, yAt(r.line, x))
          else ctx.lineTo(x, yAt(r.line, x))
        }
        ctx.stroke()
      }
      ctx.globalCompositeOperation = 'source-over'
    }
    const step = (dt: number): void => {
      time += dt
      pointer.pull += (target - pointer.pull) * Math.min(1, dt * 4)
      if (runners.length < 4 && Math.random() < dt * 0.9)
        runners.push({
          line: Math.floor(Math.random() * LINES),
          x: -30,
          speed: 160 + Math.random() * 220,
        })
      for (let i = runners.length - 1; i >= 0; i--) {
        const r = runners[i]
        if (!r) continue
        r.x += r.speed * dt
        if (r.x > w + 120) runners.splice(i, 1)
      }
    }
    const loop = (now: number): void => {
      if (now - last >= FRAME_MS) {
        step(Math.min((now - last) / 1000, 0.05))
        last = now
        draw()
      }
      frame = visible && !document.hidden ? requestAnimationFrame(loop) : 0
    }
    const start = (): void => {
      if (frame || still.matches || !visible || document.hidden) return
      last = performance.now()
      frame = requestAnimationFrame(loop)
    }

    resize()
    if (still.matches) draw()
    else start()

    const ro = new ResizeObserver(() => {
      resize()
      if (still.matches) draw()
    })
    ro.observe(el)
    const host: HTMLElement = el.closest<HTMLElement>('.pm-hero') ?? el
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting
      // The same section contains the animated SVG. Its transforms otherwise force layout on every frame.
      host.toggleAttribute('data-offscreen', !visible)
      start()
    })
    io.observe(el)
    // The pointer anywhere over the hero bends the ribbons (the canvas itself lets pointer events through).
    const move = (e: PointerEvent): void => {
      const b = el.getBoundingClientRect()
      pointer = { ...pointer, x: e.clientX - b.left, y: e.clientY - b.top }
      target = 1
    }
    const leave = (): void => {
      target = 0
    }
    const onMotion = (): void => {
      if (still.matches) {
        cancelAnimationFrame(frame)
        frame = 0
        runners.length = 0
        draw()
      } else start()
    }
    // Light and dark mode: additive glow on dark pages, plain strokes on light ones.
    const mo = new MutationObserver(() => {
      readMode()
      if (still.matches) draw()
    })
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode', 'class'],
    })
    scheme.addEventListener('change', readMode)
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', start)
    still.addEventListener('change', onMotion)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      io.disconnect()
      host.removeAttribute('data-offscreen')
      mo.disconnect()
      scheme.removeEventListener('change', readMode)
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', start)
      still.removeEventListener('change', onMotion)
    }
  })
  return (
    <div class="hero-field" aria-hidden="true">
      <canvas
        ref={(el: HTMLElement) => {
          if (el instanceof HTMLCanvasElement) canvas = el
        }}
      />
    </div>
  )
}
