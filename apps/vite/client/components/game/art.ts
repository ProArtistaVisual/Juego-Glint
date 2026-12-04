/**
 * GLINT character & scenery art — hand-built Canvas 2D drawings.
 *  - drawHero        : Glint, a lanky big-headed alien backpacker (procedural run / jump poses)
 *  - drawBulb        : collectible light bulbs (glass globe, glowing filament, screw base)
 *  - drawBuilding    : detailed near-skyline buildings (glass towers, apartments, offices)
 *  - drawFarBuilding : simpler distant towers
 */
import { box3d, halo, poly, rgba, shade, type Pt } from "./draw3d"

const CYAN = "#00f0ff"
const MAGENTA = "#ff00e5"
const YELLOW = "#ffe600"
const LIME = "#39ff14"

/* ───────────────────────────── Hero ───────────────────────────── */

export interface HeroPose {
  x: number
  y: number
  facing: number
  phase: number
  /** 0..1 horizontal speed */
  speed: number
  air: boolean
  vy: number
  stretch: number
  held: number
  t: number
}

/** Two-segment limb from (x0,y0). Angles are measured from straight down; positive = forward. */
function limb(x0: number, y0: number, a1: number, a2: number, l1: number, l2: number) {
  const kx = x0 + Math.sin(a1) * l1
  const ky = y0 + Math.cos(a1) * l1
  return [kx, ky, kx + Math.sin(a2) * l2, ky + Math.cos(a2) * l2]
}

/* ─────────── Realistic shading kit for the alien (volumes, AO, texture) ─────────── */

/** Five-step material ramp + a cyan-tinted rim colour for the back edge. */
interface Tone {
  deep: string
  dark: string
  base: string
  lit: string
  spec: string
  rim: string
}

/** Key light from the upper front; the neon city adds a cyan rim on the back edges. */
const LIGHT = { x: 0.55, y: -0.83 }
const SKIN_NEAR: Tone = { deep: "#2c3328", dark: "#66725a", base: "#b4c09f", lit: "#dbe5cb", spec: "#f4f8ec", rim: "#3f8f96" }
const SKIN_FAR: Tone = { deep: "#191d17", dark: "#3f4838", base: "#76826a", lit: "#97a389", spec: "#b3bda6", rim: "#2a6268" }
const CLOTH_NEAR: Tone = { deep: "#24180f", dark: "#4a3426", base: "#7d5d4a", lit: "#9f7f69", spec: "#b4977f", rim: "#2c5a5c" }
const CLOTH_FAR: Tone = { deep: "#160e09", dark: "#33241a", base: "#57412f", lit: "#6f5543", spec: "#7f6552", rim: "#1f4446" }
const PACK_T: Tone = { deep: "#101418", dark: "#262e36", base: "#48535e", lit: "#6c7985", spec: "#93a0ab", rim: "#2f6e76" }
const SANDAL_T: Tone = { deep: "#1a0f09", dark: "#3c2619", base: "#6a4630", lit: "#8c6249", spec: "#a87d62", rim: "#2a4c4e" }
const METAL_T: Tone = { deep: "#1b1f24", dark: "#454c55", base: "#8a939c", lit: "#c3cad1", spec: "#ffffff", rim: "#3f8f96" }

/** Linear ramp from the shadowed edge (x0,y0) to the lit edge (x1,y1). */
function toneGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, t: Tone) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, t.rim)
  g.addColorStop(0.1, t.deep)
  g.addColorStop(0.32, t.dark)
  g.addColorStop(0.6, t.base)
  g.addColorStop(0.82, t.lit)
  g.addColorStop(0.92, t.spec)
  g.addColorStop(1, t.lit)
  return g
}

/** Tapered cylinder shaded across its axis so limbs read as round volumes. Returns its path. */
function tube(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number,
  t: Tone,
  round = true,
) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy) || 0.001
  const px = -dy / len
  const py = dx / len
  const flip = px * LIGHT.x + py * LIGHT.y < 0 ? -1 : 1
  const r = Math.max(r1, r2)
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const path = new Path2D()
  if (round) {
    const a = Math.atan2(dy, dx)
    path.arc(x1, y1, r1, a + Math.PI / 2, a + Math.PI * 1.5)
    path.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2)
  } else {
    path.moveTo(x1 + px * r1, y1 + py * r1)
    path.lineTo(x2 + px * r2, y2 + py * r2)
    path.lineTo(x2 - px * r2, y2 - py * r2)
    path.lineTo(x1 - px * r1, y1 - py * r1)
  }
  path.closePath()
  ctx.fillStyle = toneGradient(ctx, mx - px * r * flip, my - py * r * flip, mx + px * r * flip, my + py * r * flip, t)
  ctx.fill(path)
  return path
}

/** Sphere with an off-centre hotspot toward the key light (joints, knuckles, buttons). */
function ball(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: Tone) {
  const g = ctx.createRadialGradient(x + LIGHT.x * r * 0.45, y + LIGHT.y * r * 0.45, r * 0.05, x, y, r)
  g.addColorStop(0, t.spec)
  g.addColorStop(0.3, t.lit)
  g.addColorStop(0.62, t.base)
  g.addColorStop(0.88, t.dark)
  g.addColorStop(1, t.deep)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

/* Procedural micro-textures (skin pores, woven fabric), generated once. */
let skinPat: CanvasPattern | null = null
let clothPat: CanvasPattern | null = null

function makePattern(
  ctx: CanvasRenderingContext2D,
  size: number,
  scale: number,
  paint: (g: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas")
  c.width = size
  c.height = size
  const g = c.getContext("2d")
  if (!g) return null
  paint(g)
  const p = ctx.createPattern(c, "repeat")
  p?.setTransform(new DOMMatrix().scaleSelf(scale, scale))
  return p
}

function texturePatterns(ctx: CanvasRenderingContext2D) {
  if (!skinPat) {
    skinPat = makePattern(ctx, 48, 0.35, (g) => {
      let seed = 7
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      for (let i = 0; i < 380; i++) {
        g.fillStyle = rnd() > 0.5 ? "rgba(30,40,25,0.4)" : "rgba(255,255,240,0.3)"
        g.beginPath()
        g.arc(rnd() * 48, rnd() * 48, 0.3 + rnd() * 0.8, 0, Math.PI * 2)
        g.fill()
      }
    })
  }
  if (!clothPat) {
    clothPat = makePattern(ctx, 12, 0.5, (g) => {
      g.fillStyle = "rgba(0,0,0,0.22)"
      g.fillRect(0, 0, 12, 1.4)
      g.fillRect(0, 6, 12, 0.8)
      g.fillStyle = "rgba(255,235,210,0.12)"
      g.fillRect(0, 0, 1.4, 12)
      g.fillRect(6, 0, 0.8, 12)
      g.fillStyle = "rgba(0,0,0,0.12)"
      for (let i = 0; i < 12; i += 2) g.fillRect(i, i, 1, 1)
    })
  }
  return { skin: skinPat, cloth: clothPat }
}

function applyTexture(ctx: CanvasRenderingContext2D, path: Path2D, pat: CanvasPattern | null, alpha: number) {
  if (!pat) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.fillStyle = pat
  ctx.fill(path)
  ctx.restore()
}

/* Offscreen buffer so the whole alien silhouette gets ONE clean neon outline
   (instead of a glow on every limb stroke). Bounds are in hero-local units. */
const HERO_BOX = { left: -36, top: -68, w: 72, h: 82 }
let heroBuf: HTMLCanvasElement | null = null

export function drawHero(ctx: CanvasRenderingContext2D, o: HeroPose) {
  // Soft cyan ambient halo behind the character
  halo(ctx, o.x, o.y - 24, 40, CYAN, 0.14)

  // Contact shadow grounding the feet
  if (!o.air) {
    ctx.save()
    ctx.translate(o.x + 1, o.y + 0.6)
    ctx.scale(1, 0.2)
    const cs = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 12)
    cs.addColorStop(0, "rgba(0,0,0,0.65)")
    cs.addColorStop(1, "rgba(0,0,0,0)")
    ctx.fillStyle = cs
    ctx.beginPath()
    ctx.arc(0, 0, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const m = ctx.getTransform()
  const s = Math.max(0.5, Math.hypot(m.a, m.b))
  const bw = Math.ceil(HERO_BOX.w * s)
  const bh = Math.ceil(HERO_BOX.h * s)
  if (!heroBuf) heroBuf = document.createElement("canvas")
  if (heroBuf.width !== bw || heroBuf.height !== bh) {
    heroBuf.width = bw
    heroBuf.height = bh
  }
  const bctx = heroBuf.getContext("2d")
  if (!bctx) {
    ctx.save()
    ctx.translate(o.x, o.y)
    drawHeroBody(ctx, o)
    ctx.restore()
    return
  }
  bctx.setTransform(1, 0, 0, 1, 0, 0)
  bctx.clearRect(0, 0, bw, bh)
  bctx.setTransform(s, 0, 0, s, -HERO_BOX.left * s, -HERO_BOX.top * s)
  drawHeroBody(bctx, o)

  // Composite with a restrained cyan glow outline (blur is in device px)
  ctx.save()
  ctx.shadowColor = "rgba(0,240,255,0.75)"
  ctx.shadowBlur = 7 * s
  ctx.drawImage(heroBuf, o.x + HERO_BOX.left, o.y + HERO_BOX.top, HERO_BOX.w, HERO_BOX.h)
  ctx.shadowColor = "rgba(0,240,255,0.35)"
  ctx.shadowBlur = 2 * s
  ctx.drawImage(heroBuf, o.x + HERO_BOX.left, o.y + HERO_BOX.top, HERO_BOX.w, HERO_BOX.h)
  ctx.restore()
}

/** Draws the alien around the current origin (feet at 0,0). */
function drawHeroBody(ctx: CanvasRenderingContext2D, o: HeroPose) {
  ctx.save()
  ctx.scale(o.facing * (1 + o.stretch * 0.4), 1 - o.stretch * 0.5)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  const sp = o.speed
  const running = !o.air && sp > 0.05
  const sw = running ? Math.sin(o.phase) * 0.8 * sp : 0
  const bob = running ? -Math.abs(Math.cos(o.phase)) * 1.6 * sp : Math.sin(o.t * 2.5) * 0.4
  const hipY = -18 + bob
  const shY = -29 + bob
  const rising = o.vy < 0


  // Pose: [thigh, shin] per leg, [upper, fore] per arm (side 1 = near/front, -1 = far/back)
  const legPose = (side: number): [number, number] => {
    if (o.air) {
      if (rising) return side > 0 ? [1.05, -0.15] : [-0.35, -0.95]
      return side > 0 ? [0.45, 0.05] : [-0.2, -0.55]
    }
    if (!running) return [side * 0.08, side * 0.08 - 0.04]
    const thigh = side * sw
    const lift = Math.max(0, side * Math.cos(o.phase))
    return [thigh, thigh - (0.15 + sp * 1.15 * lift)]
  }
  const armPose = (side: number): [number, number] => {
    if (o.air) {
      if (rising) return side > 0 ? [2.5, 2.9] : [-0.9, -0.4]
      return side > 0 ? [1.6, 2.0] : [-1.3, -1.0]
    }
    if (!running) return [side * 0.12 - 0.05, side * 0.12 + 0.35]
    const up = -side * sw * 1.15
    return [up, up + 0.6 + sp * 0.7]
  }

  const tex = texturePatterns(ctx)

  /** Shadow + highlight pair along a curve: reads as a carved fold or wrinkle. */
  const emboss = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w = 0.5, a = 0.4) => {
    ctx.lineWidth = w
    ctx.strokeStyle = `rgba(28,36,24,${a})`
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx, cy, x1, y1)
    ctx.stroke()
    const ox = -LIGHT.x * 0.45
    const oy = -LIGHT.y * 0.45
    ctx.lineWidth = w * 0.8
    ctx.strokeStyle = `rgba(245,250,235,${a * 0.8})`
    ctx.beginPath()
    ctx.moveTo(x0 + ox, y0 + oy)
    ctx.quadraticCurveTo(cx + ox, cy + oy, x1 + ox, y1 + oy)
    ctx.stroke()
  }

  /* ── Legs: bony shins, knobbly knees, baggy plaid shorts, flip-flops ── */
  const drawLeg = (side: number) => {
    const near = side > 0
    const skin = near ? SKIN_NEAR : SKIN_FAR
    const cloth = near ? CLOTH_NEAR : CLOTH_FAR
    const [a1, a2] = legPose(side)
    const hx0 = side * 0.8
    const [kx, ky, fx, fy] = limb(hx0, hipY, a1, a2, 9, 9)

    // Skin volumes: thigh, shin, ankle bone, knee cap
    tube(ctx, hx0, hipY, 1.5, kx, ky, 1.2, skin)
    tube(ctx, kx, ky, 1.15, fx, fy - 0.6, 0.8, skin)
    ball(ctx, fx, fy - 0.8, 0.95, skin)
    ball(ctx, kx, ky, 1.6, skin)
    emboss(kx + 0.6, ky + 1.2, kx + 1, ky + 3.5, fx + 0.5, fy - 2.5, 0.35, 0.3)

    // Flip-flop sole with real thickness: lit top face, dark side face
    ctx.fillStyle = toneGradient(ctx, fx, fy + 1.4, fx, fy - 0.6, near ? SANDAL_T : CLOTH_FAR)
    ctx.beginPath()
    ctx.roundRect(fx - 3.2, fy - 0.5, 8.6, 1.9, 0.8)
    ctx.fill()
    ctx.fillStyle = "rgba(0,0,0,0.45)"
    ctx.fillRect(fx - 3, fy + 0.4, 8.2, 0.9)
    // Long toes resting on the sole, with a contact shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)"
    ctx.beginPath()
    ctx.ellipse(fx + 1.4, fy - 0.35, 3.4, 0.5, 0, 0, Math.PI * 2)
    ctx.fill()
    tube(ctx, fx - 1.2, fy - 1.25, 1.15, fx + 3.6, fy - 1, 0.7, skin)
    ball(ctx, fx + 4, fy - 1.05, 0.55, skin)
    ball(ctx, fx + 3.3, fy - 0.7, 0.45, skin)
    // Rubber thong strap
    tube(ctx, fx - 0.6, fy - 0.4, 0.42, fx + 2.4, fy - 2, 0.42, SANDAL_T)
    tube(ctx, fx + 2.4, fy - 2, 0.42, fx + 3.4, fy - 0.4, 0.42, SANDAL_T)

    // Shorts leg following the thigh (flat hem), woven texture, folds and stitching
    const dX = Math.sin(a1)
    const dY = Math.cos(a1)
    const sx = hx0 + dX * 6.8
    const sy = hipY + dY * 6.8
    const shorts = tube(ctx, hx0, hipY - 1.2, 3.2, sx, sy, 3.65, cloth, false)
    applyTexture(ctx, shorts, tex.cloth, near ? 1 : 0.6)
    ctx.save()
    ctx.clip(shorts)
    const pX = dY
    const pY = -dX
    emboss(hx0 + dX * 1.6 + pX, hipY + dY * 1.6 + pY, hx0 + dX * 3.5 + pX * 1.4, hipY + dY * 3.5 + pY * 1.4, hx0 + dX * 5.4 + pX * 0.4, hipY + dY * 5.4 + pY * 0.4, 0.6, 0.4)
    emboss(hx0 + dX * 3 - pX * 1.6, hipY + dY * 3 - pY * 1.6, hx0 + dX * 4.6 - pX * 1.1, hipY + dY * 4.6 - pY * 1.1, hx0 + dX * 6.2 - pX * 1.8, hipY + dY * 6.2 - pY * 1.8, 0.5, 0.35)
    // Hem: darker turned-up band and a dashed stitch line
    ctx.strokeStyle = "rgba(0,0,0,0.4)"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(sx - pX * 4, sy - pY * 4)
    ctx.lineTo(sx + pX * 4, sy + pY * 4)
    ctx.stroke()
    ctx.setLineDash([0.7, 0.6])
    ctx.strokeStyle = near ? "rgba(230,205,175,0.55)" : "rgba(200,175,150,0.3)"
    ctx.lineWidth = 0.35
    ctx.beginPath()
    ctx.moveTo(sx - dX * 1.1 - pX * 4, sy - dY * 1.1 - pY * 4)
    ctx.lineTo(sx - dX * 1.1 + pX * 4, sy - dY * 1.1 + pY * 4)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()

    // Cargo pocket on the near leg
    if (near) {
      ctx.save()
      ctx.translate(hx0 + dX * 3.8, hipY + dY * 3.8)
      ctx.rotate(-a1)
      ctx.fillStyle = "rgba(0,0,0,0.3)"
      ctx.beginPath()
      ctx.roundRect(-0.3, -1.3, 3.1, 3.4, 0.6)
      ctx.fill()
      ctx.fillStyle = toneGradient(ctx, -0.6, 2, 2.6, -1.6, CLOTH_NEAR)
      ctx.beginPath()
      ctx.roundRect(-0.6, -1.6, 3.1, 3.4, 0.6)
      ctx.fill()
      ctx.fillStyle = "rgba(0,0,0,0.28)"
      ctx.fillRect(-0.6, -1.6, 3.1, 1.1)
      ctx.fillStyle = "rgba(255,235,210,0.25)"
      ctx.fillRect(-0.6, -0.5, 3.1, 0.25)
      ctx.restore()
    }
  }

  /* ── Arms: long sinewy limbs with three slender fingers ── */
  const drawArm = (side: number) => {
    const near = side > 0
    const skin = near ? SKIN_NEAR : SKIN_FAR
    const [a1, a2] = armPose(side)
    const sx = side * 1.4
    const sy = shY + 1
    const [ex, ey, hx, hy] = limb(sx, sy, a1, a2, 8, 7.5)
    tube(ctx, ex, ey, 0.95, hx, hy, 0.72, skin)
    tube(ctx, sx, sy, 1.35, ex, ey, 1, skin)
    ball(ctx, ex, ey, 1.05, skin)
    ball(ctx, sx, sy, 1.55, skin)
    // Fingers first, then the palm over their roots
    const ha = Math.atan2(hy - ey, hx - ex)
    for (let f = -1; f <= 1; f++) {
      const fa = ha + f * 0.38
      const len = f === 0 ? 4.1 : 3.5
      const tx = hx + Math.cos(fa) * len
      const ty = hy + Math.sin(fa) * len
      tube(ctx, hx + Math.cos(fa) * 0.8, hy + Math.sin(fa) * 0.8, 0.5, tx, ty, 0.3, skin)
      ball(ctx, hx + Math.cos(fa) * 2, hy + Math.sin(fa) * 2, 0.45, skin)
      ball(ctx, tx, ty, 0.38, skin)
    }
    ball(ctx, hx, hy, 1.35, skin)
  }

  // Far limbs
  drawLeg(-1)
  drawArm(-1)

  /* ── Backpack: padded fabric, zipped pocket, flap and metal buckle ── */
  const packBob = running ? Math.sin(o.phase * 2) * 0.5 : 0
  const py = shY - 1.5 + packBob
  if (o.held > 0) halo(ctx, -7.5, py + 7, 11, YELLOW, 0.5)
  const packPath = new Path2D()
  packPath.roundRect(-11, py, 8, 13, 2.8)
  ctx.fillStyle = toneGradient(ctx, -11, 0, -3, 0, PACK_T)
  ctx.fill(packPath)
  const packAO = ctx.createLinearGradient(0, py, 0, py + 13)
  packAO.addColorStop(0, "rgba(255,255,255,0.14)")
  packAO.addColorStop(0.3, "rgba(0,0,0,0)")
  packAO.addColorStop(1, "rgba(0,0,0,0.5)")
  ctx.fillStyle = packAO
  ctx.fill(packPath)
  applyTexture(ctx, packPath, tex.cloth, 0.6)
  // Seam stitching
  ctx.setLineDash([0.6, 0.5])
  ctx.strokeStyle = "rgba(190,205,215,0.35)"
  ctx.lineWidth = 0.3
  ctx.beginPath()
  ctx.roundRect(-10.4, py + 0.6, 6.8, 11.8, 2.2)
  ctx.stroke()
  ctx.setLineDash([])
  // Front pocket with zipper teeth
  const pocket = new Path2D()
  pocket.roundRect(-11.7, py + 5.5, 5.5, 6.3, 1.8)
  ctx.fillStyle = "rgba(0,0,0,0.45)"
  ctx.fillRect(-11.2, py + 11.4, 5, 0.8)
  ctx.fillStyle = toneGradient(ctx, -11.7, py + 11.8, -6.2, py + 5.5, PACK_T)
  ctx.fill(pocket)
  applyTexture(ctx, pocket, tex.cloth, 0.5)
  ctx.strokeStyle = o.held > 0 ? rgba(YELLOW, 0.9) : "#0b0e11"
  ctx.lineWidth = 0.75
  ctx.beginPath()
  ctx.moveTo(-11.2, py + 6.7)
  ctx.lineTo(-6.6, py + 6.7)
  ctx.stroke()
  if (o.held > 0) halo(ctx, -8.9, py + 6.7, 4, YELLOW, 0.7)
  ctx.setLineDash([0.35, 0.35])
  ctx.strokeStyle = "rgba(205,215,225,0.6)"
  ctx.lineWidth = 0.5
  ctx.beginPath()
  ctx.moveTo(-11.2, py + 6.7)
  ctx.lineTo(-6.6, py + 6.7)
  ctx.stroke()
  ctx.setLineDash([])
  ball(ctx, -7, py + 7.5, 0.6, METAL_T)
  // Top flap and buckle
  const flap = new Path2D()
  flap.roundRect(-11.3, py - 0.6, 7.3, 4.2, 2)
  ctx.fillStyle = "rgba(0,0,0,0.4)"
  ctx.fillRect(-11, py + 3.4, 6.8, 0.7)
  ctx.fillStyle = toneGradient(ctx, -11.3, py + 3.6, -4, py - 0.6, PACK_T)
  ctx.fill(flap)
  ctx.fillStyle = "rgba(0,0,0,0.18)"
  ctx.fill(flap)
  ctx.fillStyle = toneGradient(ctx, -8.6, py + 4.6, -6.6, py + 2.8, METAL_T)
  ctx.fillRect(-8.6, py + 2.8, 2, 1.8)
  ctx.fillStyle = "#1b1f24"
  ctx.fillRect(-8.1, py + 3.3, 1, 0.8)

  /* ── Torso: scrawny chest, embossed ribs, little pot belly ── */
  const torso = new Path2D()
  torso.moveTo(-3.2, shY - 0.5)
  torso.quadraticCurveTo(0.5, shY - 2, 3.4, shY - 0.5)
  torso.quadraticCurveTo(2.4, shY + 4, 3.2, shY + 6.5)
  torso.quadraticCurveTo(5.6, hipY - 3, 3.4, hipY)
  torso.lineTo(-3.4, hipY)
  torso.quadraticCurveTo(-3.8, shY + 5, -3.2, shY - 0.5)
  torso.closePath()
  ctx.fillStyle = toneGradient(ctx, -4, 0, 5.2, 0, SKIN_NEAR)
  ctx.fill(torso)
  ctx.save()
  ctx.clip(torso)
  const tAO = ctx.createLinearGradient(0, shY - 1, 0, hipY)
  tAO.addColorStop(0, "rgba(15,20,12,0.45)")
  tAO.addColorStop(0.25, "rgba(15,20,12,0)")
  tAO.addColorStop(0.75, "rgba(15,20,12,0)")
  tAO.addColorStop(1, "rgba(15,20,12,0.5)")
  ctx.fillStyle = tAO
  ctx.fill(torso)
  applyTexture(ctx, torso, tex.skin, 0.55)
  // Collarbone, sternum and rib cage
  emboss(-1.8, shY + 0.7, 0.6, shY - 0.2, 2.6, shY + 0.3, 0.5, 0.45)
  emboss(1.3, shY + 1.4, 1.1, shY + 3.8, 1.4, shY + 6, 0.35, 0.3)
  for (let r = 0; r < 4; r++) {
    const ry = shY + 2.2 + r * 1.45
    emboss(-1.8, ry, 0.8, ry + 0.8, 2.8, ry - 0.1, 0.45, 0.42 - r * 0.05)
  }
  // Belly sheen and navel
  const belly = ctx.createRadialGradient(3, hipY - 3.8, 0.2, 3, hipY - 3.8, 3.2)
  belly.addColorStop(0, "rgba(248,252,240,0.45)")
  belly.addColorStop(1, "rgba(248,252,240,0)")
  ctx.fillStyle = belly
  ctx.fillRect(-1, hipY - 8, 8, 8)
  ctx.fillStyle = "rgba(25,32,22,0.7)"
  ctx.beginPath()
  ctx.ellipse(3, hipY - 3, 0.35, 0.5, 0, 0, Math.PI * 2)
  ctx.fill()
  // Cyan rim light from the neon city on the back edge
  const tRim = ctx.createLinearGradient(-4, 0, 0, 0)
  tRim.addColorStop(0, "rgba(0,240,255,0.75)")
  tRim.addColorStop(1, "rgba(0,240,255,0)")
  ctx.strokeStyle = tRim
  ctx.lineWidth = 1.4
  ctx.stroke(torso)
  ctx.restore()

  /* ── Near leg, then the waistband over both thighs ── */
  drawLeg(1)
  const waist = new Path2D()
  waist.roundRect(-4.2, hipY - 2.4, 8.8, 4.2, 1.3)
  ctx.fillStyle = toneGradient(ctx, 0, hipY + 1.8, 0, hipY - 2.4, CLOTH_NEAR)
  ctx.fill(waist)
  applyTexture(ctx, waist, tex.cloth, 1)
  ctx.fillStyle = "rgba(0,0,0,0.3)"
  ctx.fillRect(-4.2, hipY - 1.1, 8.8, 0.45)
  ctx.fillStyle = "rgba(0,0,0,0.35)"
  ctx.fillRect(-2.8, hipY - 2.4, 0.8, 1.9)
  ctx.fillRect(1.6, hipY - 2.4, 0.8, 1.9)
  emboss(3.4, hipY - 0.6, 3.1, hipY + 0.6, 3.6, hipY + 1.8, 0.4, 0.4)
  ball(ctx, 3.4, hipY - 1.6, 0.6, METAL_T)

  /* ── Backpack strap across the shoulder ── */
  ctx.lineCap = "butt"
  ctx.strokeStyle = "rgba(0,0,0,0.35)"
  ctx.lineWidth = 1.9
  ctx.beginPath()
  ctx.moveTo(-2.2, shY - 0.2)
  ctx.quadraticCurveTo(1.6, shY + 3.4, -0.4, shY + 8.9)
  ctx.stroke()
  ctx.strokeStyle = PACK_T.base
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-2.6, shY - 0.6)
  ctx.quadraticCurveTo(1.2, shY + 3, -0.8, shY + 8.5)
  ctx.stroke()
  ctx.strokeStyle = PACK_T.spec
  ctx.lineWidth = 0.35
  ctx.beginPath()
  ctx.moveTo(-2.3, shY - 0.9)
  ctx.quadraticCurveTo(1.7, shY + 2.6, -0.3, shY + 8.3)
  ctx.stroke()
  ctx.lineCap = "round"
  ctx.fillStyle = toneGradient(ctx, -1, shY + 5.6, 0.8, shY + 4.2, METAL_T)
  ctx.fillRect(-0.9, shY + 4.2, 1.8, 1.4)

  /* ── Neck with occlusion under the jaw ── */
  const neck = tube(ctx, 0.4, shY + 0.5, 1.45, 1.8, shY - 6, 1.15, SKIN_NEAR)
  ctx.save()
  ctx.clip(neck)
  const jawAO = ctx.createRadialGradient(2, shY - 5, 0.3, 2, shY - 5, 3.4)
  jawAO.addColorStop(0, "rgba(15,20,12,0.65)")
  jawAO.addColorStop(1, "rgba(15,20,12,0)")
  ctx.fillStyle = jawAO
  ctx.fill(neck)
  ctx.restore()
  emboss(1, shY - 0.4, 1.3, shY - 3, 2.1, shY - 5.2, 0.35, 0.35)

  /* ── Head: oversized bald cranium, subsurface skin, carved folds ── */
  const hx = 2.4
  const hy = shY - 13 + (running ? Math.sin(o.phase * 2) * 0.4 : 0)
  const headPath = new Path2D()
  headPath.moveTo(hx + 3.6, hy + 8.6)
  headPath.bezierCurveTo(hx + 8.6, hy + 6, hx + 9.4, hy + 1, hx + 8.6, hy - 3)
  headPath.bezierCurveTo(hx + 7.6, hy - 9, hx + 2, hy - 10.5, hx - 2.6, hy - 9.4)
  headPath.bezierCurveTo(hx - 8, hy - 8, hx - 9, hy - 2, hx - 7.4, hy + 1.6)
  headPath.bezierCurveTo(hx - 5.6, hy + 5, hx - 1, hy + 8.4, hx + 3.6, hy + 8.6)
  headPath.closePath()
  const head = ctx.createRadialGradient(hx + 3, hy - 5, 0.8, hx, hy, 13)
  head.addColorStop(0, "#f2f6ea")
  head.addColorStop(0.3, SKIN_NEAR.lit)
  head.addColorStop(0.6, SKIN_NEAR.base)
  head.addColorStop(0.85, SKIN_NEAR.dark)
  head.addColorStop(1, SKIN_NEAR.deep)
  ctx.fillStyle = head
  ctx.fill(headPath)

  ctx.save()
  ctx.clip(headPath)
  // Back-of-skull occlusion and chin underside shadow
  const skullAO = ctx.createLinearGradient(hx - 9, 0, hx + 2, 0)
  skullAO.addColorStop(0, "rgba(10,15,10,0.5)")
  skullAO.addColorStop(1, "rgba(10,15,10,0)")
  ctx.fillStyle = skullAO
  ctx.fill(headPath)
  const chinAO = ctx.createLinearGradient(0, hy + 4.5, 0, hy + 9)
  chinAO.addColorStop(0, "rgba(20,26,18,0)")
  chinAO.addColorStop(1, "rgba(20,26,18,0.45)")
  ctx.fillStyle = chinAO
  ctx.fill(headPath)
  // Subsurface warmth in the cheek
  const warm = ctx.createRadialGradient(hx + 4.5, hy + 3.2, 0.2, hx + 4.5, hy + 3.2, 4.5)
  warm.addColorStop(0, "rgba(225,175,150,0.22)")
  warm.addColorStop(1, "rgba(225,175,150,0)")
  ctx.fillStyle = warm
  ctx.fill(headPath)
  applyTexture(ctx, headPath, tex.skin, 0.5)

  // Cranial folds, temple vein and brow ridge
  emboss(hx - 6, hy - 5, hx - 2, hy - 9, hx + 3, hy - 9.4, 0.5, 0.32)
  emboss(hx - 7.6, hy - 1, hx - 5, hy - 6, hx - 1, hy - 8, 0.5, 0.28)
  ctx.strokeStyle = "rgba(95,125,85,0.35)"
  ctx.lineWidth = 0.35
  ctx.beginPath()
  ctx.moveTo(hx + 5.6, hy - 4.6)
  ctx.bezierCurveTo(hx + 4.6, hy - 5.6, hx + 4, hy - 6.4, hx + 2, hy - 7.6)
  ctx.stroke()
  ctx.strokeStyle = "rgba(20,28,18,0.32)"
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(hx - 0.5, hy - 2.1)
  ctx.quadraticCurveTo(hx + 3, hy - 3.5, hx + 7.8, hy - 1.8)
  ctx.stroke()
  ctx.strokeStyle = "rgba(245,250,235,0.5)"
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(hx - 0.5, hy - 3.3)
  ctx.quadraticCurveTo(hx + 3, hy - 4.8, hx + 7.8, hy - 3)
  ctx.stroke()
  // Cheekbone highlight and smile crease
  const cheek = ctx.createRadialGradient(hx + 5.4, hy + 2.4, 0.2, hx + 5.4, hy + 2.4, 2.4)
  cheek.addColorStop(0, "rgba(250,253,245,0.35)")
  cheek.addColorStop(1, "rgba(250,253,245,0)")
  ctx.fillStyle = cheek
  ctx.fill(headPath)
  emboss(hx + 1.2, hy + 4.4, hx + 2.4, hy + 5.8, hx + 4, hy + 5.6, 0.45, 0.42)
  // Forehead specular sheen
  const sheen = ctx.createRadialGradient(hx + 4.4, hy - 6.2, 0.1, hx + 4.4, hy - 6.2, 3)
  sheen.addColorStop(0, "rgba(255,255,255,0.55)")
  sheen.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = sheen
  ctx.fill(headPath)
  // Cyan rim light hugging the back of the skull
  const rim = ctx.createLinearGradient(hx - 9, 0, hx + 1, 0)
  rim.addColorStop(0, "rgba(0,240,255,0.85)")
  rim.addColorStop(0.35, "rgba(0,240,255,0.18)")
  rim.addColorStop(1, "rgba(0,240,255,0)")
  ctx.strokeStyle = rim
  ctx.lineWidth = 2
  ctx.stroke(headPath)

  // Ear nub with a dark canal
  ctx.save()
  ctx.translate(hx - 4.6, hy + 1.2)
  ctx.rotate(0.2)
  ctx.scale(0.62, 1)
  ball(ctx, 0, 0, 1.7, SKIN_NEAR)
  ctx.fillStyle = "rgba(20,26,18,0.65)"
  ctx.beginPath()
  ctx.arc(0.2, 0.2, 0.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Big wet almond eyes under heavy, cheeky lids
  const lidCover = o.t % 4.2 < 0.12 ? 1 : 0.42
  const eye = (ex: number, ey: number, rx: number, ry: number, rot: number) => {
    const socket = ctx.createRadialGradient(ex, ey, Math.min(rx, ry) * 0.6, ex, ey, rx * 1.7)
    socket.addColorStop(0, "rgba(25,32,22,0.55)")
    socket.addColorStop(1, "rgba(25,32,22,0)")
    ctx.fillStyle = socket
    ctx.beginPath()
    ctx.ellipse(ex, ey, rx * 1.7, ry * 1.6, rot, 0, Math.PI * 2)
    ctx.fill()

    ctx.save()
    ctx.translate(ex, ey)
    ctx.rotate(rot)
    const eyeP = new Path2D()
    eyeP.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    const eg = ctx.createRadialGradient(rx * 0.25, ry * 0.35, 0.1, 0, 0, Math.max(rx, ry) * 1.1)
    eg.addColorStop(0, "#1f4248")
    eg.addColorStop(0.5, "#0b161a")
    eg.addColorStop(1, "#020405")
    ctx.fillStyle = eg
    ctx.fill(eyeP)
    ctx.save()
    ctx.clip(eyeP)
    // Neon city reflected along the lower curve of the eye
    ctx.strokeStyle = rgba(CYAN, 0.4)
    ctx.lineWidth = ry * 0.35
    ctx.beginPath()
    ctx.ellipse(0, ry * 0.15, rx * 0.85, ry * 0.75, 0, Math.PI * 0.15, Math.PI * 0.85)
    ctx.stroke()
    // Heavy upper lid and the shadow it casts on the eyeball
    const lidY = -ry + ry * 2 * lidCover
    const lg = ctx.createLinearGradient(0, -ry, 0, lidY)
    lg.addColorStop(0, SKIN_NEAR.base)
    lg.addColorStop(0.7, SKIN_NEAR.dark)
    lg.addColorStop(1, SKIN_NEAR.deep)
    ctx.fillStyle = lg
    ctx.beginPath()
    ctx.moveTo(-rx - 1, -ry - 1)
    ctx.lineTo(rx + 1, -ry - 1)
    ctx.lineTo(rx + 1, lidY)
    ctx.quadraticCurveTo(0, lidY + ry * 0.25, -rx - 1, lidY)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = "rgba(0,0,0,0.35)"
    ctx.fillRect(-rx - 1, lidY, rx * 2 + 2, ry * 0.3)
    ctx.restore()
    if (lidCover < 1) {
      // Wet specular highlights
      ctx.fillStyle = "rgba(255,255,255,0.95)"
      ctx.beginPath()
      ctx.ellipse(rx * 0.3, lidY + ry * 0.38, rx * 0.18, ry * 0.13, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "rgba(255,255,255,0.45)"
      ctx.beginPath()
      ctx.arc(-rx * 0.35, ry * 0.45, 0.25, 0, Math.PI * 2)
      ctx.fill()
    }
    // Lid edge, lower lid and the crease above
    ctx.strokeStyle = rgba(SKIN_NEAR.lit, 0.7)
    ctx.lineWidth = 0.4
    ctx.beginPath()
    ctx.moveTo(-rx, lidY)
    ctx.quadraticCurveTo(0, lidY + ry * 0.25, rx, lidY)
    ctx.stroke()
    ctx.strokeStyle = rgba(SKIN_NEAR.lit, 0.45)
    ctx.lineWidth = 0.45
    ctx.beginPath()
    ctx.ellipse(0, 0, rx * 1.03, ry * 1.03, 0, Math.PI * 0.1, Math.PI * 0.9)
    ctx.stroke()
    ctx.strokeStyle = "rgba(30,38,26,0.45)"
    ctx.lineWidth = 0.4
    ctx.beginPath()
    ctx.ellipse(0, -ry * 0.2, rx * 1.15, ry * 1.15, 0, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()
    ctx.restore()
  }
  eye(hx + 7.2, hy + 0.2, 1.4, 1.8, -0.3)
  eye(hx + 3, hy + 0.4, 2.8, 2, -0.3)

  // Nose bridge, nostrils and a lopsided smirk with lip highlight
  ctx.strokeStyle = "rgba(245,250,235,0.5)"
  ctx.lineWidth = 0.5
  ctx.beginPath()
  ctx.moveTo(hx + 7.4, hy + 0.8)
  ctx.lineTo(hx + 7.9, hy + 3)
  ctx.stroke()
  ctx.fillStyle = "rgba(30,38,26,0.8)"
  ctx.beginPath()
  ctx.ellipse(hx + 6.9, hy + 3.6, 0.35, 0.25, 0.3, 0, Math.PI * 2)
  ctx.ellipse(hx + 7.9, hy + 3.4, 0.35, 0.25, 0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = "rgba(30,38,26,0.85)"
  ctx.lineWidth = 0.65
  ctx.beginPath()
  ctx.moveTo(hx + 4.2, hy + 5.6)
  ctx.quadraticCurveTo(hx + 6, hy + 6.6, hx + 7.8, hy + 5)
  ctx.stroke()
  ctx.strokeStyle = "rgba(245,250,235,0.5)"
  ctx.lineWidth = 0.45
  ctx.beginPath()
  ctx.moveTo(hx + 5, hy + 6.6)
  ctx.quadraticCurveTo(hx + 6.2, hy + 7.2, hx + 7.2, hy + 6.3)
  ctx.stroke()
  ctx.fillStyle = "rgba(30,38,26,0.6)"
  ctx.beginPath()
  ctx.arc(hx + 8, hy + 4.8, 0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Near arm on top
  drawArm(1)
  ctx.restore()
}

/* ───────────────────────────── Bulbs ───────────────────────────── */

export function drawBulb(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, seed: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.sin(t * 2 + seed) * 0.12)
  const pulse = 0.75 + Math.sin(t * 5 + seed) * 0.25

  halo(ctx, 0, -4, 28, YELLOW, 0.42 * pulse)

  // Rotating light rays
  ctx.save()
  ctx.globalCompositeOperation = "lighter"
  ctx.strokeStyle = rgba(YELLOW, 0.45 * pulse)
  ctx.lineWidth = 1.2
  ctx.lineCap = "round"
  ctx.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = t * 0.8 + seed + (k * Math.PI) / 4
    const r1 = 12.5
    const r2 = k % 2 === 0 ? 18 : 15.5
    ctx.moveTo(Math.cos(a) * r1, -4 + Math.sin(a) * r1)
    ctx.lineTo(Math.cos(a) * r2, -4 + Math.sin(a) * r2)
  }
  ctx.stroke()
  ctx.restore()

  // Glass globe tapering into the neck
  const ex = Math.cos(Math.PI * 0.2) * 8
  const ey = -4 + Math.sin(Math.PI * 0.2) * 8
  ctx.beginPath()
  ctx.arc(0, -4, 8, Math.PI * 0.8, Math.PI * 2.2)
  ctx.quadraticCurveTo(3.6, 3, 3.6, 6)
  ctx.lineTo(-3.6, 6)
  ctx.quadraticCurveTo(-3.6, 3, -ex, ey)
  ctx.closePath()
  const glass = ctx.createRadialGradient(-2.5, -7, 0.5, 0, -3, 10)
  glass.addColorStop(0, "rgba(255,255,240,0.98)")
  glass.addColorStop(0.45, rgba(YELLOW, 0.85))
  glass.addColorStop(1, "rgba(160,120,0,0.75)")
  ctx.shadowColor = YELLOW
  ctx.shadowBlur = 14 * pulse
  ctx.fillStyle = glass
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.strokeStyle = "rgba(255,255,255,0.55)"
  ctx.lineWidth = 0.8
  ctx.stroke()

  // Filament: support wires + coil
  ctx.strokeStyle = "#ffffff"
  ctx.shadowColor = "#fff6a0"
  ctx.shadowBlur = 6
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(-1.6, 6)
  ctx.lineTo(-2.8, -3)
  ctx.moveTo(1.6, 6)
  ctx.lineTo(2.8, -3)
  ctx.moveTo(-2.8, -3)
  for (let k = 0; k <= 6; k++) {
    const fx = -2.8 + (k * 5.6) / 6
    ctx.lineTo(fx, -3 + (k % 2 === 0 ? 0 : -1.8))
  }
  ctx.stroke()
  ctx.shadowBlur = 0

  // Glass highlight
  ctx.strokeStyle = "rgba(255,255,255,0.85)"
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(0, -4, 5.6, Math.PI * 1.1, Math.PI * 1.42)
  ctx.stroke()
  ctx.fillStyle = "rgba(255,255,255,0.9)"
  ctx.fillRect(3, -8.5, 1.2, 1.2)

  // Screw base: metal bands with threads, then the contact tip
  const metal = ctx.createLinearGradient(-4, 0, 4, 0)
  metal.addColorStop(0, "#5a6088")
  metal.addColorStop(0.4, "#d8dcf5")
  metal.addColorStop(1, "#3a3f63")
  ctx.fillStyle = metal
  ctx.beginPath()
  ctx.roundRect(-3.8, 6, 7.6, 6.4, 1)
  ctx.fill()
  ctx.strokeStyle = "rgba(5,5,12,0.55)"
  ctx.lineWidth = 0.8
  ctx.beginPath()
  for (let k = 0; k < 3; k++) {
    ctx.moveTo(-3.8, 7.8 + k * 1.9)
    ctx.lineTo(3.8, 7.1 + k * 1.9)
  }
  ctx.stroke()
  poly(ctx, [-2.6, 12.4, 2.6, 12.4, 1.4, 14.2, -1.4, 14.2], "#262a45")
  ctx.fillStyle = YELLOW
  ctx.fillRect(-0.8, 13.6, 1.6, 1.2)
  ctx.restore()
}

/* ───────────────────────────── Buildings ───────────────────────────── */

export interface SkyBuilding {
  x: number
  w: number
  h: number
  seeds: number[]
}

export function drawFarBuilding(ctx: CanvasRenderingContext2D, b: SkyBuilding, bx: number, base: number, vp: Pt) {
  const s = b.seeds
  const top = base - b.h
  if (s[3] > 0.6) {
    const cx = bx + b.w / 2
    poly(ctx, [cx - 4, top, cx, top - 26 - s[4] * 20, cx + 4, top], "#11152c")
  }
  box3d(ctx, bx, top, b.w, b.h + 40, vp, 0.05, {
    front: "#0a0c1b",
    top: "#141833",
    side: "#0c0f22",
    edge: "rgba(0,240,255,0.06)",
  })
  ctx.fillStyle = "rgba(0,240,255,0.1)"
  let i = 0
  for (let y = top + 10; y < base - 10; y += 14) {
    for (let x = bx + 6; x < bx + b.w - 6; x += 10) {
      if (s[i++ % 40] < 0.16) ctx.fillRect(x, y, 3, 4)
    }
  }
}

export function drawBuilding(
  ctx: CanvasRenderingContext2D,
  b: SkyBuilding,
  bx: number,
  base: number,
  vp: Pt,
  lit: number,
  t: number,
) {
  const s = b.seeds
  const w = b.w
  const top = base - b.h
  const kind = s[2] < 0.34 ? "glass" : s[2] < 0.67 ? "brick" : "office"
  const pal =
    kind === "glass"
      ? ["#10203f", "#060a17", "#1c3466", "#0b1530"]
      : kind === "brick"
        ? ["#1d1632", "#08060f", "#2c2350", "#120d22"]
        : ["#151a34", "#080a16", "#222a52", "#0f1329"]
  const litColor = (sd: number, a: number) => (sd < lit * 0.5 ? `rgba(255,230,0,${a})` : `rgba(57,255,20,${a * 0.7})`)

  // Office setback crown, with an optional spire
  if (kind === "office" && w > 80) {
    const cw = w * 0.6
    const cx = bx + (w - cw) / 2
    const ch = 24 + s[3] * 30
    if (s[4] > 0.45) {
      ctx.strokeStyle = "rgba(0,240,255,0.3)"
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(bx + w / 2, top - ch)
      ctx.lineTo(bx + w / 2, top - ch - 34)
      ctx.stroke()
      if (Math.sin(t * 3 + b.x) > 0.2) halo(ctx, bx + w / 2, top - ch - 35, 6, MAGENTA, 0.9)
    }
    box3d(ctx, cx, top - ch, cw, ch + 4, vp, 0.09, { front: pal[0], top: pal[2], side: pal[3], edge: "rgba(0,240,255,0.14)" })
    ctx.fillStyle = "rgba(0,240,255,0.16)"
    for (let y = top - ch + 6; y < top - 4; y += 8) ctx.fillRect(cx + 4, y, cw - 8, 2)
  }

  // Main volume
  const front = ctx.createLinearGradient(0, top, 0, base)
  front.addColorStop(0, pal[0])
  front.addColorStop(1, pal[1])
  box3d(ctx, bx, top, w, b.h + 40, vp, 0.09, { front, top: pal[2], side: pal[3], edge: "rgba(0,240,255,0.15)" })

  // Facade detail (clipped to the front face)
  ctx.save()
  ctx.beginPath()
  ctx.rect(bx, top, w, b.h)
  ctx.clip()
  ctx.lineWidth = 1
  let i = 0
  if (kind === "glass") {
    const cw = 9
    const chh = 12
    for (let y = top + 6; y < base; y += chh) {
      for (let x = bx + 3; x < bx + w - 3; x += cw) {
        const sd = s[i++ % 40]
        if (sd < lit) {
          ctx.fillStyle = litColor(sd, 0.26)
          ctx.fillRect(x, y, cw - 1.5, chh - 2)
        }
      }
    }
    ctx.strokeStyle = "rgba(0,240,255,0.1)"
    ctx.beginPath()
    for (let x = bx + 3; x < bx + w; x += cw) {
      ctx.moveTo(x - 0.75, top)
      ctx.lineTo(x - 0.75, base)
    }
    for (let y = top + 6; y < base; y += chh) {
      ctx.moveTo(bx, y - 1)
      ctx.lineTo(bx + w, y - 1)
    }
    ctx.stroke()
    // Diagonal sky reflection
    poly(ctx, [bx + w * 0.15, top, bx + w * 0.45, top, bx + w * 0.05, base, bx - w * 0.25, base], "rgba(170,235,255,0.05)")
    poly(ctx, [bx + w * 0.55, top, bx + w * 0.62, top, bx + w * 0.22, base, bx + w * 0.15, base], "rgba(170,235,255,0.04)")
  } else if (kind === "brick") {
    // Faint brick courses
    ctx.strokeStyle = "rgba(255,255,255,0.025)"
    ctx.beginPath()
    for (let y = top + 3; y < base; y += 5) {
      ctx.moveTo(bx, y)
      ctx.lineTo(bx + w, y)
    }
    ctx.stroke()
    const escape = s[5] > 0.55 && w > 70
    const maxX = escape ? bx + w - 24 : bx + w - 14
    let row = 0
    for (let wy = top + 14; wy < base - 20; wy += 22) {
      for (let wx = bx + 10; wx < maxX; wx += 16) {
        const sd = s[i % 40]
        const sd2 = s[(i * 7 + 3) % 40]
        i++
        ctx.fillStyle = "rgba(0,0,0,0.55)"
        ctx.fillRect(wx, wy, 8, 11)
        if (sd < lit) {
          const g = ctx.createLinearGradient(0, wy, 0, wy + 11)
          g.addColorStop(0, litColor(sd, 0.65))
          g.addColorStop(1, litColor(sd, 0.3))
          ctx.fillStyle = g
          ctx.fillRect(wx + 1, wy + 1, 6, 9)
          if (sd2 > 0.5) {
            ctx.fillStyle = "rgba(20,10,30,0.45)"
            ctx.fillRect(wx + 1, wy + 1, 3, 9)
          }
        }
        ctx.strokeStyle = "rgba(5,5,12,0.7)"
        ctx.beginPath()
        ctx.moveTo(wx + 4, wy + 1)
        ctx.lineTo(wx + 4, wy + 10)
        ctx.moveTo(wx + 1, wy + 5)
        ctx.lineTo(wx + 7, wy + 5)
        ctx.stroke()
        ctx.strokeStyle = "rgba(170,180,230,0.16)"
        ctx.strokeRect(wx + 0.5, wy + 0.5, 7, 10)
        ctx.fillStyle = "rgba(170,180,230,0.25)"
        ctx.fillRect(wx - 1, wy + 11, 10, 1.5)
        if (sd2 > 0.86) {
          ctx.fillStyle = "#2a2f52"
          ctx.fillRect(wx + 1, wy + 12.5, 6, 4)
          ctx.fillStyle = "rgba(0,0,0,0.5)"
          ctx.fillRect(wx + 2, wy + 13.5, 4, 0.8)
        }
      }
      // Balcony rails on alternating floors of wider blocks
      if (w > 95 && row % 2 === 1) {
        ctx.strokeStyle = "rgba(170,180,230,0.18)"
        ctx.beginPath()
        ctx.moveTo(bx + 6, wy + 16)
        ctx.lineTo(maxX, wy + 16)
        for (let rx = bx + 6; rx < maxX; rx += 4) {
          ctx.moveTo(rx, wy + 16)
          ctx.lineTo(rx, wy + 20)
        }
        ctx.moveTo(bx + 6, wy + 20)
        ctx.lineTo(maxX, wy + 20)
        ctx.stroke()
      }
      row++
    }
    // Fire escape zig-zag
    if (escape) {
      const x0 = bx + w - 20
      ctx.strokeStyle = "rgba(130,140,190,0.35)"
      ctx.beginPath()
      let flip = false
      for (let wy = top + 26; wy < base - 10; wy += 22) {
        ctx.moveTo(x0, wy)
        ctx.lineTo(x0 + 16, wy)
        ctx.moveTo(x0, wy - 5)
        ctx.lineTo(x0 + 16, wy - 5)
        ctx.moveTo(x0, wy - 5)
        ctx.lineTo(x0, wy)
        ctx.moveTo(x0 + 16, wy - 5)
        ctx.lineTo(x0 + 16, wy)
        ctx.moveTo(flip ? x0 + 2 : x0 + 14, wy)
        ctx.lineTo(flip ? x0 + 14 : x0 + 2, wy + 17)
        flip = !flip
      }
      ctx.stroke()
    }
  } else {
    // Office: continuous ribbon windows with spandrels and pilasters
    for (let y = top + 10; y < base; y += 18) {
      ctx.fillStyle = "rgba(0,0,0,0.45)"
      ctx.fillRect(bx + 4, y, w - 8, 8)
      for (let x = bx + 5; x < bx + w - 5; x += 12) {
        const sd = s[i++ % 40]
        if (sd < lit) {
          ctx.fillStyle = litColor(sd, 0.4)
          ctx.fillRect(x, y + 1, 10, 6)
        }
      }
      ctx.fillStyle = "rgba(5,5,12,0.6)"
      for (let x = bx + 4; x < bx + w - 4; x += 12) ctx.fillRect(x, y, 1, 8)
      ctx.fillStyle = "rgba(0,240,255,0.08)"
      ctx.fillRect(bx + 2, y + 11, w - 4, 1)
    }
    ctx.fillStyle = "rgba(170,190,255,0.06)"
    ctx.fillRect(bx, top, 3, b.h)
    ctx.fillRect(bx + w - 3, top, 3, b.h)
  }
  ctx.restore()

  // Parapet / cornice
  ctx.fillStyle = pal[2]
  ctx.fillRect(bx - 1.5, top - 3, w + 3, 3.5)
  ctx.fillStyle = "rgba(0,240,255,0.2)"
  ctx.fillRect(bx - 1.5, top - 3, w + 3, 1)

  // Rooftop: water tank (apartments) or HVAC boxes (others)
  if (kind === "brick" && s[6] > 0.4) {
    const tx = bx + w * (0.2 + s[9] * 0.4)
    ctx.strokeStyle = "#2a2f52"
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(tx + 3, top - 3)
    ctx.lineTo(tx + 3, top - 9)
    ctx.moveTo(tx + 13, top - 3)
    ctx.lineTo(tx + 13, top - 9)
    ctx.moveTo(tx + 3, top - 4)
    ctx.lineTo(tx + 13, top - 8)
    ctx.stroke()
    const tg = ctx.createLinearGradient(tx, 0, tx + 16, 0)
    tg.addColorStop(0, "#3a3366")
    tg.addColorStop(1, "#15122a")
    ctx.fillStyle = tg
    ctx.beginPath()
    ctx.roundRect(tx, top - 23, 16, 14, 2)
    ctx.fill()
    poly(ctx, [tx - 1, top - 23, tx + 8, top - 30, tx + 17, top - 23], "#2a2550")
    ctx.strokeStyle = "rgba(0,0,0,0.4)"
    ctx.beginPath()
    ctx.moveTo(tx, top - 18)
    ctx.lineTo(tx + 16, top - 18)
    ctx.moveTo(tx, top - 13)
    ctx.lineTo(tx + 16, top - 13)
    ctx.stroke()
  } else if (s[6] > 0.5) {
    const hx = bx + w * (0.15 + s[9] * 0.5)
    box3d(ctx, hx, top - 9, 14, 6, vp, 0.04, { front: "#1a1f3d", top: "#2a3366", side: "#11152c" })
    ctx.fillStyle = "rgba(0,0,0,0.5)"
    ctx.fillRect(hx + 2, top - 7, 10, 1)
  }

  // Antenna with blinking tip
  if (s[0] > 0.62) {
    const ax = bx + w * (0.3 + s[1] * 0.4)
    ctx.strokeStyle = "rgba(0,240,255,0.28)"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(ax, top - 3)
    ctx.lineTo(ax, top - 26)
    ctx.moveTo(ax - 4, top - 16)
    ctx.lineTo(ax + 4, top - 16)
    ctx.moveTo(ax - 3, top - 21)
    ctx.lineTo(ax + 3, top - 21)
    ctx.stroke()
    if (Math.sin(t * 2 + b.x) > 0) {
      ctx.fillStyle = "rgba(255,0,229,0.85)"
      ctx.fillRect(ax - 1.5, top - 29, 3, 3)
    }
  }

  // Vertical neon sign hanging off the corner
  if (s[7] > 0.74 && b.h > 150) {
    const col = s[8] > 0.66 ? MAGENTA : s[8] > 0.33 ? CYAN : LIME
    const sx = bx + 4
    const sy = top + 22
    const on = Math.sin(t * 9 + b.x) > -0.92
    ctx.fillStyle = "#2a2f52"
    ctx.fillRect(sx - 4, sy + 6, 4, 2)
    ctx.fillRect(sx - 4, sy + 44, 4, 2)
    ctx.fillStyle = "#0b0d1c"
    ctx.fillRect(sx - 14, sy, 11, 52)
    if (on) halo(ctx, sx - 8.5, sy + 26, 30, col, 0.22)
    ctx.strokeStyle = on ? col : rgba(col, 0.25)
    ctx.lineWidth = 1.2
    ctx.strokeRect(sx - 13.5, sy + 0.5, 10, 51)
    ctx.fillStyle = on ? rgba(col, 0.9) : rgba(col, 0.2)
    for (let k = 0; k < 4; k++) {
      const gy = sy + 5 + k * 12
      ctx.fillRect(sx - 11, gy, 5, 1.5)
      ctx.fillRect(sx - 11, gy + 3, 1.5, 4)
      ctx.fillRect(sx - 7.5, gy + 3 + (k % 2) * 2, 1.5, 4 - (k % 2) * 2)
      ctx.fillRect(sx - 11, gy + 7, 5, 1.5)
    }
  }
}
