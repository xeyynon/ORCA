import { useEffect, useRef } from 'react'
import { drawSky, type SkyColours } from '@/lib/pausedSky/draw'
import { PAIR_RATE } from '@/lib/pausedSky/orbit'
import './PausedSky.css'

const token = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim()
const colours = (el: Element): SkyColours => ({
  space: token(el, '--bg-abyss'),
  line: token(el, '--border'),
  globe: token(el, '--bg-panel'),
  ink: token(el, '--text-secondary'),
  object: token(el, '--text-secondary'),
  approach: token(el, '--risk-high'),
})

/** How far before their meeting point the followed pair starts, so the first close approach comes a few seconds in. */
const START_ANGLE = -1.1

/**
 * The paused page's picture (ported from the ORCA animation on the owner's portfolio): a catalog round a wireframe
 * globe, close pairs linked, and two objects followed round to their closest approach, once a lap. Decoration only:
 * hidden from screen readers, and the page's words say everything. It draws only while on screen and the tab is
 * visible; with reduced motion it holds still at the closest approach. Colours come from the theme tokens and are
 * read again when the theme changes.
 */
export function PausedSky() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let palette = colours(canvas)
    let raf = 0, last = 0, time = 0, inView = true, width = 0, height = 0

    const paint = () => drawSky(ctx, {
      width, height, colours: palette,
      time: reduced ? 0 : time,
      pairAngle: reduced ? 0 : START_ANGLE + time * PAIR_RATE,
    })
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      paint()
    }
    const frame = (now: number) => {
      raf = 0
      time += last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      paint()
      schedule()
    }
    const schedule = () => { if (!raf && !reduced && inView && !document.hidden) raf = requestAnimationFrame(frame) }
    const wake = () => { last = 0; schedule() }

    const sizes = new ResizeObserver(resize)
    sizes.observe(canvas)
    const view = new IntersectionObserver((entries) => { inView = entries.some((e) => e.isIntersecting); wake() })
    view.observe(canvas)
    const theme = new MutationObserver(() => { palette = colours(canvas); paint() })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    document.addEventListener('visibilitychange', wake)
    resize()
    wake()
    return () => {
      cancelAnimationFrame(raf)
      sizes.disconnect()
      view.disconnect()
      theme.disconnect()
      document.removeEventListener('visibilitychange', wake)
    }
  }, [])

  return <canvas ref={ref} className="paused-sky" aria-hidden="true" />
}
