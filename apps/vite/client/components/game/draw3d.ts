/**
 * Tiny 3D drawing kit for Canvas 2D — no libraries.
 *
 * - `box3d`  : one-point-perspective extruded box (front face + the side faces the camera can see)
 * - `octa`   : real rotating faceted solid (octahedron / bipyramid) with per-face lighting
 * - `sphere` : radially shaded ball
 * - `shade`  : lighten / darken a neon toward white or the void
 */

export interface Pt {
  x: number
  y: number
}

type V3 = [number, number, number]

export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgba(hex: string, a: number) {
  const [r, g, b] = rgb(hex)
  return `rgba(${r},${g},${b},${a})`
}

/** k > 0 lightens toward white, k < 0 darkens toward the near-black void. */
export function shade(hex: string, k: number, a = 1) {
  const [r, g, b] = rgb(hex)
  const t = Math.min(1, Math.abs(k))
  const target = k > 0 ? [255, 255, 255] : [5, 5, 12]
  const m = (c: number, i: number) => Math.round(c + (target[i] - c) * t)
  return `rgba(${m(r, 0)},${m(g, 1)},${m(b, 2)},${a})`
}

/** Project a front-plane point back toward the vanishing point by depth d (0..1). */
export function back(x: number, y: number, vp: Pt, d: number): Pt {
  return { x: vp.x + (x - vp.x) * (1 - d), y: vp.y + (y - vp.y) * (1 - d) }
}

export function poly(
  ctx: CanvasRenderingContext2D,
  pts: number[],
  fill?: string | CanvasGradient,
  stroke?: string,
) {
  ctx.beginPath()
  ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  ctx.closePath()
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.stroke()
  }
}

export interface BoxStyle {
  front: string | CanvasGradient
  top: string | CanvasGradient
  side: string | CanvasGradient
  bottom?: string | CanvasGradient
  edge?: string
}

/** Extruded box seen in one-point perspective. Only faces visible from the vanishing point are drawn. */
export function box3d(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vp: Pt,
  d: number,
  s: BoxStyle,
) {
  const a = back(x, y, vp, d)
  const b = back(x + w, y + h, vp, d)
  if (y > vp.y) poly(ctx, [x, y, x + w, y, b.x, a.y, a.x, a.y], s.top, s.edge)
  if (y + h < vp.y) poly(ctx, [x, y + h, x + w, y + h, b.x, b.y, a.x, b.y], s.bottom ?? s.side, s.edge)
  if (x > vp.x) poly(ctx, [x, y, a.x, a.y, a.x, b.y, x, y + h], s.side, s.edge)
  if (x + w < vp.x) poly(ctx, [x + w, y, b.x, a.y, b.x, b.y, x + w, y + h], s.side, s.edge)
  ctx.fillStyle = s.front
  ctx.fillRect(x, y, w, h)
  if (s.edge) {
    ctx.strokeStyle = s.edge
    ctx.strokeRect(x, y, w, h)
  }
}

/** Soft neon halo (cheap alternative to shadowBlur). */
export function halo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hex: string, a = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, rgba(hex, a))
  g.addColorStop(1, rgba(hex, 0))
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

export function sphere(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hex: string) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r)
  g.addColorStop(0, shade(hex, 0.8))
  g.addColorStop(0.45, shade(hex, 0))
  g.addColorStop(1, shade(hex, -0.7))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

const LIGHT: V3 = (() => {
  const v: V3 = [-0.45, -0.75, 0.55]
  const l = Math.hypot(...v)
  return [v[0] / l, v[1] / l, v[2] / l]
})()

/**
 * Rotating bipyramid (sides=4 → octahedron gem). Faces are depth-sorted and lit individually.
 * tilt: how much z pushes down on screen (camera slightly above).
 */
export function octa(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  hh: number,
  angle: number,
  hex: string,
  tilt = 0.3,
  sides = 4,
) {
  const top: V3 = [0, -hh, 0]
  const bot: V3 = [0, hh, 0]
  const eq: V3[] = []
  for (let i = 0; i < sides; i++) {
    const a = angle + (i * Math.PI * 2) / sides
    eq.push([Math.cos(a) * r, 0, Math.sin(a) * r])
  }
  const faces: { v: V3[]; z: number; l: number }[] = []
  for (let i = 0; i < sides; i++) {
    const e1 = eq[i]
    const e2 = eq[(i + 1) % sides]
    for (const apex of [top, bot]) {
      const c: V3 = [(apex[0] + e1[0] + e2[0]) / 3, (apex[1] + e1[1] + e2[1]) / 3, (apex[2] + e1[2] + e2[2]) / 3]
      const u: V3 = [e1[0] - apex[0], e1[1] - apex[1], e1[2] - apex[2]]
      const w: V3 = [e2[0] - apex[0], e2[1] - apex[1], e2[2] - apex[2]]
      let n: V3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0) n = [-n[0], -n[1], -n[2]]
      const nl = Math.hypot(...n) || 1
      const l = (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / nl
      faces.push({ v: [apex, e1, e2], z: c[2], l })
    }
  }
  faces.sort((a, b) => a.z - b.z)
  ctx.lineWidth = 0.75
  ctx.lineJoin = "round"
  for (const f of faces) {
    const pts: number[] = []
    for (const v of f.v) pts.push(cx + v[0], cy + v[1] + v[2] * tilt)
    poly(ctx, pts, shade(hex, f.l * 0.75 - 0.15), shade(hex, 0.55, 0.6))
  }
}
