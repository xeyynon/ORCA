/**
 * Draws one frame of the paused page's sky: the catalog round a wireframe globe, the close pairs linked and weighted
 * by tier, and two objects followed round their orbits with a ring round the gap as they near their closest
 * approach. Ported from the owner's portfolio (xeyynon/portfolio, components/worlds/orca/draw.ts), showing the
 * finished picture instead of building it up in four steps.
 */
import { CATALOG, PAIR_PATHS, distance, grid, hidden, nearPairs, pairPlace, place, tierOf, type Vec } from './orbit'

/** Colours, read from ORCA's theme tokens by the component, so the sky follows dark and light. */
export type SkyColours = { space: string; line: string; globe: string; ink: string; object: string; approach: string }

type Frame = {
  width: number
  height: number
  /** Seconds, for the orbits that never stop. 0 holds the sky still. */
  time: number
  /** The followed pair's angle round its orbits; 0 is their closest approach. */
  pairAngle: number
  colours: SkyColours
}

export function drawSky(ctx: CanvasRenderingContext2D, frame: Frame): void {
  const { width: w, height: h, time, pairAngle, colours: c } = frame
  const radius = Math.min(w, h) * 0.27
  const cx = w / 2
  const cy = h / 2
  const px = (v: Vec): [number, number] => [cx + v[0] * radius, cy - v[1] * radius]

  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = c.space
  ctx.fillRect(0, 0, w, h)

  // The globe: a disc, the grid on its near side, and its rim.
  ctx.fillStyle = c.globe
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = c.line
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const line of grid(time * 0.05)) {
    let pen = false
    for (const p of line) {
      if (p[2] < 0) { pen = false; continue }
      const [x, y] = px(p)
      if (pen) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
      pen = true
    }
  }
  ctx.stroke()
  ctx.strokeStyle = c.ink
  ctx.globalAlpha = 0.5
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.globalAlpha = 1

  // The catalog, every object on its orbit; close pairs linked, heavier for a higher tier.
  const places = CATALOG.map((body) => place(body, time))
  const pairs = nearPairs(places)
  const candidate = new Set<number>()
  for (const [i, j] of pairs) { candidate.add(i); candidate.add(j) }
  ctx.strokeStyle = c.approach
  for (const [i, j] of pairs) {
    const tier = tierOf(i, j)
    ctx.lineWidth = 1 + tier * 0.55
    ctx.globalAlpha = 0.35 + tier * 0.1
    ctx.beginPath()
    ctx.moveTo(...px(places[i]))
    ctx.lineTo(...px(places[j]))
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = c.object
  places.forEach((p, i) => {
    if (hidden(p)) return
    const far = p[2] < 0 ? 0.55 : 1
    ctx.globalAlpha = far * (candidate.has(i) ? 1 : 0.4)
    const [x, y] = px(p)
    ctx.beginPath()
    ctx.arc(x, y, candidate.has(i) ? 1.9 : 1.4, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.globalAlpha = 1

  // The two followed objects, their orbits, and the gap between them as they near their closest approach.
  ctx.strokeStyle = c.approach
  ctx.lineWidth = 1
  ctx.globalAlpha = 0.45
  for (const path of PAIR_PATHS) {
    ctx.beginPath()
    let pen = false
    for (const p of path) {
      if (hidden(p)) { pen = false; continue }
      const [x, y] = px(p)
      if (pen) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
      pen = true
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  const a = pairPlace(0, pairAngle)
  const b = pairPlace(1, pairAngle)
  const gap = distance(a, b)
  const [ax, ay] = px(a)
  const [bx, by] = px(b)
  if (!hidden(a) && !hidden(b) && gap < 2.2) {
    const near = 1 - gap / 2.2
    ctx.globalAlpha = 0.35 + 0.65 * near
    ctx.strokeStyle = c.ink
    ctx.lineWidth = 1
    ctx.setLineDash([3, 4])
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx, by)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = c.approach
    ctx.lineWidth = 1 + near
    ctx.beginPath()
    ctx.arc((ax + bx) / 2, (ay + by) / 2, (gap * radius) / 2 + 7, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  for (const [x, y, v] of [[ax, ay, a], [bx, by, b]] as const) {
    if (hidden(v)) continue
    ctx.fillStyle = c.space
    ctx.strokeStyle = c.approach
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(x, y, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = c.approach
    ctx.beginPath()
    ctx.arc(x, y, 1.6, 0, Math.PI * 2)
    ctx.fill()
  }
}
