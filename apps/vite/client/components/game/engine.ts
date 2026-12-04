/**
 * GLINT game engine — pure TypeScript + Canvas 2D, no external libraries.
 *
 * Sections:
 *  1. Types & constants
 *  2. Level setup   (load / respawn)
 *  3. Main update   (physics, enemies, pickups, ethics mechanics)
 *  4. Rendering     (world, actors, effects) — pseudo-3D via one-point perspective (see draw3d.ts)
 */
import { GROUND_Y, LEVELS, WORLD_H, type LevelDef, type Rect } from "./levels"
import { box3d, halo, octa, poly, rgba, shade, sphere, type Pt } from "./draw3d"
import { drawBuilding, drawBulb, drawFarBuilding, drawHero } from "./art"

/* ───────────────────────── 1. Types & constants ───────────────────────── */

export const NEON = {
  bg: "#05050c",
  cyan: "#00f0ff",
  magenta: "#ff00e5",
  lime: "#39ff14",
  yellow: "#ffe600",
  dim: "#2b2f4a",
  ink: "#0a0d1a",
  white: "#eef0ff",
}

const GRAVITY = 2000
const JUMP_V = 790
const MOVE = 320
const MAX_FALL = 1100
const COYOTE = 0.1
const JUMP_BUFFER = 0.12
const HEARTS = 3
/** Duration (s) and peak offset (world px) of the subtle shake when an enemy hits the player. */
const HIT_SHAKE = 0.22
const HIT_SHAKE_AMP = 5

/** Horizon height of the vanishing point, and how deep world blocks extrude toward it. */
const VP_Y = 230
const DEPTH = 0.06

export interface Input {
  left: boolean
  right: boolean
  jump: boolean
  share: boolean
}

export interface Hud {
  levelIndex: number
  levelName: string
  held: number
  shared: number
  flickersTotal: number
  impact: number
  hearts: number
  score: number
}

export interface LevelResult {
  levelIndex: number
  collected: number
  vaultGems: number
  shared: number
  flickersTotal: number
  kept: number
  given: number
  stomps: number
  time: number
  timeBonus: number
  score: number
  impactDelta: number
  vaultOpened: boolean
  beacon: "given" | "kept" | null
}

export type GameEvent =
  | { type: "complete"; result: LevelResult }
  | { type: "gameover" }
  | { type: "beacon"; held: number }

interface Mover extends Rect {
  bx: number
  by: number
  axis: "x" | "y"
  range: number
  speed: number
  dx: number
  dy: number
}

interface Enemy extends Rect {
  type: "crawler" | "drone"
  bx: number
  by: number
  range: number
  dir: number
  alive: boolean
  deadT: number
}

interface Gem {
  x: number
  y: number
  taken: boolean
}

interface Flicker {
  x: number
  lit: boolean
  litT: number
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  color: string
  size: number
  /** shard: falling diamond · spark: streak · dust: soft puff · ring: expanding shockwave */
  kind: "shard" | "spark" | "dust" | "ring"
  grav: number
  /** exponential air drag (per second) — gives the smooth ease-out motion */
  drag: number
  /** ring only: how far the ring expands over its life */
  grow: number
}

interface Floater {
  x: number
  y: number
  text: string
  color: string
  life: number
}

interface Building {
  x: number
  w: number
  h: number
  seeds: number[]
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

/** Tiny deterministic RNG so each level's skyline is stable. */
function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Build one parallax skyline layer. */
function makeSkyline(seed: number, until: number, minW: number, varW: number, minH: number, varH: number, gap: number) {
  const r = rng(seed)
  const list: Building[] = []
  let bx = -100
  while (bx < until) {
    const w = minW + r() * varW
    const h = minH + r() * varH
    const seeds: number[] = []
    for (let i = 0; i < 40; i++) seeds.push(r())
    list.push({ x: bx, w, h, seeds })
    bx += w + gap + r() * 40
  }
  return list
}

/* ───────────────────────────── The Game ───────────────────────────── */

export class Game {
  input: Input = { left: false, right: false, jump: false, share: false }
  impact = 0
  totalScore = 0
  levelIndex = 0
  lvl: LevelDef = LEVELS[0]
  running = false

  private impactStart = 0
  private t = 0
  private time = 0
  private prevJump = true
  private prevShare = true

  private p = { x: 0, y: 0, w: 28, h: 32, vx: 0, vy: 0, onGround: false, standOn: -1, coyote: 0, buffer: 0, facing: 1, inv: 0, squash: 0 }
  private checkpoint = { x: 0, y: 0 }
  private ground: Rect[] = []
  private platforms: Rect[] = []
  private movers: Mover[] = []
  private enemies: Enemy[] = []
  private gems: Gem[] = []
  private flickers: Flicker[] = []
  private spikes: Rect[] = []
  private vault: (Rect & { opened: boolean }) | null = null
  private buildings: Building[] = []
  private farBuildings: Building[] = []
  private particles: Particle[] = []
  private floaters: Floater[] = []
  private trail: { x: number; y: number; life: number }[] = []
  private vp: Pt = { x: 0, y: VP_Y }

  private held = 0
  private collected = 0
  private vaultGems = 0
  private shared = 0
  private stomps = 0
  private hearts = HEARTS
  private shake = 0
  private hitShake = 0
  private runPhase = 0
  private hitDir = 1
  private flash = 0
  private beaconLit = 0
  private lastHud = ""

  constructor(
    private onHud: (h: Hud) => void,
    private onEvent: (e: GameEvent) => void,
  ) {
    this.load(0)
  }

  /* ─────────────────────── 2. Level setup ─────────────────────── */

  /** Fresh run: wipes score and community impact. */
  newRun() {
    this.impact = 0
    this.totalScore = 0
    this.load(0)
  }

  /** Retry the current level, undoing its impact changes. */
  retry() {
    this.impact = this.impactStart
    this.load(this.levelIndex)
  }

  load(index: number) {
    const L = LEVELS[index]
    this.levelIndex = index
    this.lvl = L
    this.impactStart = this.impact
    this.running = false
    this.time = 0
    this.held = 0
    this.collected = 0
    this.vaultGems = 0
    this.shared = 0
    this.stomps = 0
    this.hearts = HEARTS
    this.beaconLit = 0
    this.particles = []
    this.floaters = []
    this.trail = []

    this.ground = L.ground.map(([x, w]) => ({ x, y: GROUND_Y, w, h: WORLD_H - GROUND_Y + 200 }))
    this.platforms = L.platforms.map(([x, y, w]) => ({ x, y, w, h: 18 }))
    this.movers = L.movers.map((m) => ({ x: m.x, y: m.y, w: m.w, h: 18, bx: m.x, by: m.y, axis: m.axis, range: m.range, speed: m.speed, dx: 0, dy: 0 }))
    this.enemies = L.enemies.map((e) =>
      e.type === "crawler"
        ? { type: e.type, x: e.x, y: e.y - 24, w: 34, h: 24, bx: e.x, by: e.y - 24, range: e.range, dir: 1, alive: true, deadT: 0 }
        : { type: e.type, x: e.x, y: e.y - 15, w: 32, h: 30, bx: e.x, by: e.y - 15, range: e.range, dir: 1, alive: true, deadT: 0 },
    )
    this.gems = L.gems.map(([x, y]) => ({ x, y, taken: false }))
    this.flickers = L.flickers.map((x) => ({ x, lit: false, litT: 0 }))
    this.spikes = L.spikes.map(([x, w]) => ({ x, y: GROUND_Y - 14, w, h: 14 }))
    this.vault = L.vault ? { x: L.vault.x, y: L.vault.y - 44, w: 56, h: 44, opened: false } : null

    // Skyline layers (parallax background). Window light reflects community impact.
    this.buildings = makeSkyline(17 + index * 101, L.width * 0.45 + 2200, 60, 90, 90, 220, 14)
    this.farBuildings = makeSkyline(911 + index * 37, L.width * 0.22 + 2200, 40, 70, 140, 200, 6)

    this.checkpoint = { ...L.spawn }
    this.respawn()
    this.emitHud(true)
  }

  start() {
    this.running = true
    this.prevJump = true
    this.prevShare = true
  }

  private respawn() {
    const p = this.p
    p.x = this.checkpoint.x
    p.y = this.checkpoint.y
    p.vx = 0
    p.vy = 0
    p.standOn = -1
    p.onGround = false
    p.inv = 1.2
  }

  /* ─────────────────────── 3. Main update ─────────────────────── */

  update(dt: number) {
    this.t += dt
    this.updateFx(dt)
    this.updateMovers()
    if (!this.running) return

    this.time += dt
    const inp = this.input
    const jumpPressed = inp.jump && !this.prevJump
    const sharePressed = inp.share && !this.prevShare
    this.prevJump = inp.jump
    this.prevShare = inp.share

    this.updatePlayer(dt, jumpPressed)
    if (!this.running) return
    this.updateEnemies(dt)
    if (!this.running) return
    this.updatePickups(sharePressed)
    this.emitHud()
  }

  private updateMovers() {
    for (const m of this.movers) {
      const off = ((Math.sin(this.t * m.speed) + 1) / 2) * m.range
      const nx = m.axis === "x" ? m.bx + off : m.bx
      const ny = m.axis === "y" ? m.by + off : m.by
      m.dx = nx - m.x
      m.dy = ny - m.y
      m.x = nx
      m.y = ny
    }
  }

  private updatePlayer(dt: number, jumpPressed: boolean) {
    const p = this.p
    const inp = this.input

    // Ride moving platforms
    if (p.standOn >= 0) {
      const m = this.movers[p.standOn]
      p.x += m.dx
      p.y += m.dy
    }

    // Horizontal acceleration
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0)
    if (dir !== 0) p.facing = dir
    const accel = p.onGround ? 3200 : 2000
    const target = dir * MOVE
    if (p.vx < target) p.vx = Math.min(target, p.vx + accel * dt)
    else if (p.vx > target) p.vx = Math.max(target, p.vx - accel * dt)

    // Jump with coyote time + buffer
    p.coyote = p.onGround ? COYOTE : p.coyote - dt
    p.buffer = jumpPressed ? JUMP_BUFFER : p.buffer - dt
    if (p.buffer > 0 && p.coyote > 0) {
      p.vy = -JUMP_V
      p.buffer = 0
      p.coyote = 0
      p.squash = -0.3
      this.burst(p.x + p.w / 2, p.y + p.h, NEON.cyan, 8, 160)
    }

    // Gravity, with shorter hops when space is released early
    let g = GRAVITY
    if (p.vy < 0 && !inp.jump) g *= 2.4
    p.vy = Math.min(MAX_FALL, p.vy + g * dt)

    // Move X then resolve
    p.x += p.vx * dt
    this.eachSolid((s, mi) => {
      if (!overlap(p, s)) return
      if (p.vx > 0) p.x = s.x - p.w
      else if (p.vx < 0) p.x = s.x + s.w
      else if (mi >= 0) p.x = this.movers[mi].dx > 0 ? s.x + s.w : s.x - p.w
    })
    p.x = clamp(p.x, 0, this.lvl.width - p.w)

    // Move Y then resolve
    const wasGround = p.onGround
    let landV = 0
    p.y += p.vy * dt
    p.onGround = false
    p.standOn = -1
    this.eachSolid((s, mi) => {
      if (!overlap(p, s)) return
      if (p.vy >= 0) {
        p.y = s.y - p.h
        if (!wasGround && p.vy > 260) landV = Math.max(landV, p.vy)
        if (!wasGround && p.vy > 500) p.squash = 0.35
        p.vy = 0
        p.onGround = true
        p.standOn = mi
      } else {
        p.y = s.y + s.h
        p.vy = 0
      }
    })

    if (landV > 0) this.landFx(p.x + p.w / 2, p.y + p.h, landV)

    p.inv -= dt
    p.squash *= 0.85
    this.runPhase += p.onGround ? Math.abs(p.vx) * dt * 0.05 : dt * 2

    // Trail
    if (Math.abs(p.vx) > 60 || Math.abs(p.vy) > 60) this.trail.push({ x: p.x, y: p.y, life: 0.25 })

    // Pits and spikes
    if (p.y > WORLD_H + 60) {
      this.hurt(true)
      return
    }
    for (const s of this.spikes) {
      if (overlap(p, { x: s.x + 4, y: s.y + 4, w: s.w - 8, h: s.h })) {
        this.hurt(false)
        return
      }
    }

    // Goal
    if (p.x + p.w > this.lvl.goalX + 24) {
      if (this.lvl.beacon) {
        this.running = false
        this.input = { left: false, right: false, jump: false, share: false }
        this.onEvent({ type: "beacon", held: this.held })
      } else {
        this.finish(null)
      }
    }
  }

  private updateEnemies(dt: number) {
    const p = this.p
    const speed = this.lvl.enemySpeed
    for (const e of this.enemies) {
      if (!e.alive) {
        e.deadT += dt
        continue
      }
      const v = e.type === "drone" ? speed * 1.15 : speed
      e.x += e.dir * v * dt
      if (e.x > e.bx + e.range) e.dir = -1
      if (e.x < e.bx) e.dir = 1
      if (e.type === "drone") e.y = e.by + Math.sin(this.t * 3 + e.bx) * 22

      if (!overlap(p, e)) continue
      if (p.vy > 0 && p.y + p.h - e.y < 20) {
        // Stomp!
        e.alive = false
        p.vy = -560
        this.stomps++
        this.burst(e.x + e.w / 2, e.y + e.h / 2, NEON.magenta, 18, 260)
        this.float(e.x + e.w / 2, e.y - 10, "+50", NEON.magenta)
        this.shake = Math.max(this.shake, 0.12)
      } else if (p.inv <= 0) {
        this.hurt(false, e.x + e.w / 2)
        if (!this.running) return
      }
    }
  }

  private updatePickups(sharePressed: boolean) {
    const p = this.p
    const cx = p.x + p.w / 2
    const cy = p.y + p.h / 2

    // Gems
    for (const g of this.gems) {
      if (g.taken) continue
      if (Math.abs(g.x - cx) < 24 && Math.abs(g.y - cy) < 28) {
        g.taken = true
        this.held++
        this.collected++
        this.gemFx(g.x, g.y)
        this.float(g.x, g.y - 16, "+1", NEON.yellow)
      }
    }

    // Flickers: share a gem (impact) — also act as checkpoints once passed
    for (const f of this.flickers) {
      if (p.x > f.x + 40 && this.checkpoint.x < f.x) this.checkpoint = { x: f.x, y: GROUND_Y - 40 }
      const near = Math.abs(f.x + 12 - cx) < 64 && cy > GROUND_Y - 120
      if (!near || f.lit || !sharePressed) continue
      if (this.held > 0) {
        f.lit = true
        f.litT = 0
        this.held--
        this.shared++
        this.impact = clamp(this.impact + 8, -100, 100)
        this.burst(f.x + 12, GROUND_Y - 30, NEON.lime, 24, 240)
        this.float(f.x + 12, GROUND_Y - 70, "+8 comunidad", NEON.lime)
      } else {
        this.float(f.x + 12, GROUND_Y - 70, "sin gemas", NEON.white)
      }
    }

    // Vault: a private windfall drawn from the shared reserve
    const v = this.vault
    if (v && !v.opened && overlap(p, v)) {
      v.opened = true
      this.held += 6
      this.vaultGems = 6
      this.impact = clamp(this.impact - 20, -100, 100)
      this.burst(v.x + v.w / 2, v.y + v.h / 2, NEON.yellow, 30, 300)
      this.float(v.x + v.w / 2, v.y - 14, "+6 gemas", NEON.yellow)
      this.float(v.x + v.w / 2, v.y - 36, "-20 comunidad", NEON.magenta)
      this.shake = 0.25
    }
  }

  private hurt(fell: boolean, fromX?: number) {
    const p = this.p
    if (!fell && p.inv > 0) return
    this.hearts--
    if (fromX === undefined) this.shake = 0.35
    this.flash = 0.4
    const pcx = p.x + p.w / 2
    const dir = fromX !== undefined ? Math.sign(pcx - fromX) || -p.facing : fell ? 0 : -p.facing
    if (fromX !== undefined) {
      // Enemy contact: short damped shake pushed in the knockback direction
      this.hitShake = HIT_SHAKE
      this.hitDir = dir || 1
    }
    this.hitFx(pcx, Math.min(p.y + p.h / 2, WORLD_H - 20), dir)
    if (this.hearts <= 0) {
      this.running = false
      this.emitHud(true)
      this.onEvent({ type: "gameover" })
      return
    }
    if (fell) this.respawn()
    else {
      p.vy = -420
      p.vx = (dir || -p.facing) * 340
      p.inv = 1.3
    }
    this.emitHud(true)
  }

  /** Called by the UI after the player decides at the beacon. */
  resolveBeacon(give: boolean) {
    this.finish(give ? "given" : "kept")
  }

  private finish(beacon: "given" | "kept" | null) {
    this.running = false
    const given = beacon === "given" ? this.held : 0
    if (given > 0) {
      this.impact = clamp(this.impact + given * 4, -100, 100)
      this.beaconLit = 1
    }
    const kept = this.held - given
    const timeBonus = Math.max(0, Math.round((this.lvl.parTime - this.time) * 10))
    const score = kept * 100 + this.stomps * 50 + timeBonus
    this.totalScore += score
    this.emitHud(true)
    this.onEvent({
      type: "complete",
      result: {
        levelIndex: this.levelIndex,
        collected: this.collected,
        vaultGems: this.vaultGems,
        shared: this.shared,
        flickersTotal: this.flickers.length,
        kept,
        given,
        stomps: this.stomps,
        time: this.time,
        timeBonus,
        score,
        impactDelta: this.impact - this.impactStart,
        vaultOpened: !!this.vault?.opened,
        beacon,
      },
    })
  }

  private eachSolid(fn: (s: Rect, moverIndex: number) => void) {
    for (const s of this.ground) fn(s, -1)
    for (const s of this.platforms) fn(s, -1)
    this.movers.forEach((m, i) => fn(m, i))
  }

  private emitHud(force = false) {
    const h: Hud = {
      levelIndex: this.levelIndex,
      levelName: this.lvl.name,
      held: this.held,
      shared: this.shared,
      flickersTotal: this.flickers.length,
      impact: this.impact,
      hearts: this.hearts,
      score: this.totalScore + this.stomps * 50,
    }
    const key = JSON.stringify(h)
    if (!force && key === this.lastHud) return
    this.lastHud = key
    this.onHud(h)
  }

  /* ─────────────────────── Effects ─────────────────────── */

  private burst(x: number, y: number, color: string, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const s = speed * (0.3 + Math.random() * 0.7)
      const life = 0.4 + Math.random() * 0.4
      this.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, color, size: 2 + Math.random() * 3, grav: 500 })
    }
  }

  private emit(pt: Partial<Particle> & { x: number; y: number }) {
    if (this.particles.length > 700) return
    const life = pt.life ?? 0.6
    this.particles.push({ vx: 0, vy: 0, color: NEON.white, size: 3, kind: "shard", grav: 0, drag: 0, grow: 0, ...pt, life, max: life })
  }

  /** Gem pickup: golden shockwave, radial sparks and shards that drift upward. */
  private gemFx(x: number, y: number) {
    this.emit({ x, y, kind: "ring", color: NEON.yellow, size: 4, grow: 28, life: 0.38 })
    this.emit({ x, y, kind: "ring", color: NEON.white, size: 2, grow: 14, life: 0.24 })
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3
      const s = 170 + Math.random() * 130
      this.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, kind: "spark", color: i % 3 === 0 ? NEON.white : NEON.yellow, size: 1.6, drag: 7, life: 0.35 + Math.random() * 0.2 })
    }
    for (let i = 0; i < 7; i++) {
      this.emit({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 80, vy: -60 - Math.random() * 90, kind: "shard", color: NEON.yellow, size: 2 + Math.random() * 1.8, grav: -30, drag: 2.5, life: 0.7 + Math.random() * 0.35 })
    }
  }

  /** Landing: dust puffs roll out along the ground, scaled by impact speed. */
  private landFx(x: number, y: number, v: number) {
    const t = clamp((v - 260) / 800, 0, 1)
    const n = 4 + Math.round(t * 9)
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        this.emit({
          x: x + side * Math.random() * 8,
          y: y - 2,
          vx: side * (50 + Math.random() * 170 * (0.5 + t)),
          vy: -(10 + Math.random() * 55 * (0.5 + t)),
          kind: "dust",
          color: NEON.cyan,
          size: 1.8 + Math.random() * 3 * (0.5 + t),
          grav: 140,
          drag: 5,
          life: 0.35 + Math.random() * 0.35,
        })
      }
    }
    if (t > 0.35) {
      for (let i = 0; i < 6; i++) {
        const side = i % 2 === 0 ? -1 : 1
        this.emit({ x, y: y - 1, vx: side * (180 + Math.random() * 160), vy: -20 - Math.random() * 40, kind: "spark", color: NEON.white, size: 1.2, grav: 300, drag: 6, life: 0.25 + Math.random() * 0.15 })
      }
    }
  }

  /** Damage: magenta shockwave plus a spray of sparks thrown away from the attacker. */
  private hitFx(x: number, y: number, dir: number) {
    this.emit({ x, y, kind: "ring", color: NEON.magenta, size: 6, grow: 44, life: 0.42 })
    this.emit({ x, y, kind: "ring", color: NEON.white, size: 3, grow: 22, life: 0.22 })
    for (let i = 0; i < 20; i++) {
      const a = dir === 0 ? Math.random() * Math.PI * 2 : (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 2.4 - dir * 0.3
      const s = 220 + Math.random() * 220
      this.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, kind: "spark", color: i % 4 === 0 ? NEON.white : NEON.magenta, size: 1.8, grav: 320, drag: 4, life: 0.35 + Math.random() * 0.25 })
    }
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2
      const s = 80 + Math.random() * 140
      this.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, kind: "shard", color: NEON.magenta, size: 2 + Math.random() * 2.5, grav: 600, drag: 1, life: 0.6 + Math.random() * 0.3 })
    }
  }

  private float(x: number, y: number, text: string, color: string) {
    this.floaters.push({ x, y, text, color, life: 1 })
  }

  private updateFx(dt: number) {
    for (const pt of this.particles) {
      const damp = Math.exp(-pt.drag * dt)
      pt.vx *= damp
      pt.vy = pt.vy * damp + pt.grav * dt
      pt.x += pt.vx * dt
      pt.y += pt.vy * dt
      pt.life -= dt
    }
    this.particles = this.particles.filter((pt) => pt.life > 0)
    for (const f of this.floaters) {
      f.y -= 40 * dt
      f.life -= dt
    }
    this.floaters = this.floaters.filter((f) => f.life > 0)
    for (const tr of this.trail) tr.life -= dt
    this.trail = this.trail.filter((tr) => tr.life > 0)
    for (const f of this.flickers) if (f.lit) f.litT += dt
    this.shake = Math.max(0, this.shake - dt)
    this.hitShake = Math.max(0, this.hitShake - dt)
    this.flash = Math.max(0, this.flash - dt)
  }

  /* ─────────────────────── 4. Rendering ─────────────────────── */

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number, dpr: number) {
    // Fit the 540-unit-tall world; on narrow portrait screens fit width instead and letterbox.
    const scale = Math.min(vh / WORLD_H, vw / 560)
    const oy = (vh - WORLD_H * scale) / 2
    const viewW = vw / scale
    const p = this.p
    const camX = viewW >= this.lvl.width ? 0 : clamp(p.x - viewW * 0.38, 0, this.lvl.width - viewW)
    // Vanishing point sits at the centre of the view, so blocks reveal their sides as they scroll past.
    this.vp = { x: camX + viewW / 2, y: VP_Y }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = NEON.bg
    ctx.fillRect(0, 0, vw, vh)

    let sx = 0
    let sy = 0
    if (this.shake > 0) {
      sx = (Math.random() - 0.5) * 14 * this.shake
      sy = (Math.random() - 0.5) * 14 * this.shake
    }
    if (this.hitShake > 0) {
      // Smooth damped oscillation (no random jitter) so it stays subtle
      const k = this.hitShake / HIT_SHAKE
      const e = HIT_SHAKE - this.hitShake
      const amp = HIT_SHAKE_AMP * k * k
      sx += Math.sin(e * 55) * amp * this.hitDir
      sy += Math.cos(e * 70) * amp * 0.4
    }
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, (sx - camX * scale) * dpr, (sy + oy) * dpr)

    this.drawBackground(ctx, camX, viewW)
    this.drawWorld(ctx, camX, viewW)
    this.drawActors(ctx)
    this.drawFx(ctx)

    // Hit flash
    if (this.flash > 0) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = `rgba(255,0,229,${this.flash * 0.35})`
      ctx.fillRect(0, 0, vw, vh)
    }
  }

  private drawBackground(ctx: CanvasRenderingContext2D, camX: number, viewW: number) {
    ctx.save()
    ctx.translate(camX, 0)
    const vp = { x: viewW / 2, y: VP_Y - 40 }

    // Faint horizon haze
    const haze = ctx.createLinearGradient(0, 120, 0, GROUND_Y)
    haze.addColorStop(0, "rgba(0,240,255,0)")
    haze.addColorStop(1, "rgba(0,240,255,0.07)")
    ctx.fillStyle = haze
    ctx.fillRect(0, 120, viewW, GROUND_Y - 120)

    // Back-wall grid (parallax 0.12)
    ctx.strokeStyle = "rgba(0,240,255,0.035)"
    ctx.lineWidth = 1
    const off = -((camX * 0.12) % 60)
    ctx.beginPath()
    for (let x = off; x < viewW + 60; x += 60) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, GROUND_Y)
    }
    for (let y = 0; y < GROUND_Y; y += 60) {
      ctx.moveTo(0, y)
      ctx.lineTo(viewW, y)
    }
    ctx.stroke()

    // Far towers (parallax 0.22) — flat-shaded volumes
    const baseFar = GROUND_Y - 10
    for (const b of this.farBuildings) {
      const bx = b.x - camX * 0.22
      if (bx > viewW + 30 || bx + b.w < -30) continue
      drawFarBuilding(ctx, b, bx, baseFar, vp)
    }

    // Near skyline (parallax 0.45) — lit windows grow with community impact
    const litRatio = clamp((this.impact + 25) / 125, 0.04, 0.95)
    const base = GROUND_Y + 10
    for (const b of this.buildings) {
      const bx = b.x - camX * 0.45
      if (bx > viewW + 30 || bx + b.w < -30) continue
      // Glass towers, apartments and offices with detailed facades (see art.ts)
      drawBuilding(ctx, b, bx, base, vp, litRatio, this.t)
    }
    ctx.restore()
  }

  private drawWorld(ctx: CanvasRenderingContext2D, camX: number, viewW: number) {
    const visible = (r: Rect) => r.x + r.w > camX - 60 && r.x < camX + viewW + 60
    const vp = this.vp

    // Ground blocks: extruded slabs with a perspective top deck, panel seams and a neon lip
    ctx.save()
    ctx.lineWidth = 1
    for (const g of this.ground) {
      if (!visible(g)) continue
      const front = ctx.createLinearGradient(0, g.y, 0, WORLD_H)
      front.addColorStop(0, "#161c3a")
      front.addColorStop(1, "#06070f")
      const sideG = ctx.createLinearGradient(0, g.y, 0, WORLD_H)
      sideG.addColorStop(0, "#0f1430")
      sideG.addColorStop(1, "#05050c")
      box3d(ctx, g.x, g.y, g.w, WORLD_H - g.y + 60, vp, DEPTH, {
        front,
        top: "#1d2654",
        side: sideG,
        edge: "rgba(0,240,255,0.22)",
      })
      // Deck lines converging to the vanishing point
      ctx.strokeStyle = "rgba(0,240,255,0.12)"
      ctx.beginPath()
      const start = Math.max(g.x, Math.floor((camX - 40) / 48) * 48)
      const end = Math.min(g.x + g.w, camX + viewW + 40)
      for (let x = Math.ceil(start / 48) * 48; x <= end; x += 48) {
        ctx.moveTo(x, g.y)
        ctx.lineTo(vp.x + (x - vp.x) * (1 - DEPTH), vp.y + (g.y - vp.y) * (1 - DEPTH))
      }
      ctx.stroke()
      // Front panel seams, ledge and rivets
      ctx.strokeStyle = "rgba(0,240,255,0.08)"
      ctx.beginPath()
      for (let x = Math.ceil(start / 96) * 96; x < end; x += 96) {
        if (x <= g.x) continue
        ctx.moveTo(x, g.y + 20)
        ctx.lineTo(x, WORLD_H)
      }
      ctx.moveTo(g.x, g.y + 20)
      ctx.lineTo(g.x + g.w, g.y + 20)
      ctx.stroke()
      ctx.fillStyle = "rgba(0,240,255,0.35)"
      for (let x = Math.ceil(start / 48) * 48 + 24; x < end - 4; x += 48) ctx.fillRect(x - 1, g.y + 9, 2, 2)
      // Neon lip
      ctx.shadowColor = NEON.cyan
      ctx.shadowBlur = 12
      ctx.strokeStyle = NEON.cyan
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(g.x, g.y + 1)
      ctx.lineTo(g.x + g.w, g.y + 1)
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.lineWidth = 1
    }

    // Static platforms: thick beveled girders
    for (const s of this.platforms) {
      if (!visible(s)) continue
      const front = ctx.createLinearGradient(0, s.y, 0, s.y + s.h)
      front.addColorStop(0, "#1c2448")
      front.addColorStop(1, "#090c19")
      box3d(ctx, s.x, s.y, s.w, s.h, vp, DEPTH, {
        front,
        top: "#28336a",
        side: "#0d1128",
        bottom: "#070915",
        edge: "rgba(0,240,255,0.25)",
      })
      // Bevel + end caps
      ctx.fillStyle = "rgba(0,240,255,0.1)"
      ctx.fillRect(s.x + 2, s.y + 3, s.w - 4, 2)
      ctx.fillStyle = "rgba(0,240,255,0.45)"
      ctx.fillRect(s.x + 5, s.y + s.h / 2 - 1, 3, 3)
      ctx.fillRect(s.x + s.w - 8, s.y + s.h / 2 - 1, 3, 3)
      ctx.shadowColor = NEON.cyan
      ctx.shadowBlur = 10
      ctx.strokeStyle = NEON.cyan
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(s.x, s.y + 1)
      ctx.lineTo(s.x + s.w, s.y + 1)
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.lineWidth = 1
    }

    // Moving platforms: glassy cyan hover-slabs with thrusters
    for (const m of this.movers) {
      if (!visible(m)) continue
      const thr = 0.6 + Math.sin(this.t * 22 + m.bx) * 0.2
      halo(ctx, m.x + 14, m.y + m.h + 6, 16 * thr, NEON.cyan, 0.45)
      halo(ctx, m.x + m.w - 14, m.y + m.h + 6, 16 * thr, NEON.cyan, 0.45)
      const front = ctx.createLinearGradient(0, m.y, 0, m.y + m.h)
      front.addColorStop(0, "rgba(0,240,255,0.6)")
      front.addColorStop(1, "rgba(0,120,140,0.35)")
      box3d(ctx, m.x, m.y, m.w, m.h, vp, DEPTH, {
        front,
        top: "rgba(140,250,255,0.55)",
        side: "rgba(0,150,170,0.5)",
        bottom: "rgba(0,90,110,0.55)",
        edge: "rgba(200,255,255,0.5)",
      })
      ctx.fillStyle = "rgba(255,255,255,0.35)"
      ctx.fillRect(m.x + 3, m.y + 3, m.w - 6, 2)
      ctx.fillStyle = NEON.bg
      for (let i = 0; i < 3; i++) {
        const a = (Math.sin(this.t * 6 - i) + 1) / 2
        ctx.globalAlpha = 0.4 + a * 0.6
        ctx.fillRect(m.x + m.w / 2 - 14 + i * 12, m.y + m.h / 2, 4, 4)
      }
      ctx.globalAlpha = 1
      ctx.shadowColor = NEON.cyan
      ctx.shadowBlur = 14
      ctx.strokeStyle = NEON.cyan
      ctx.strokeRect(m.x + 0.5, m.y + 0.5, m.w - 1, m.h - 1)
      ctx.shadowBlur = 0
    }

    // Spikes: two-faced pyramids lit from the left
    for (const s of this.spikes) {
      if (!visible(s)) continue
      halo(ctx, s.x + s.w / 2, s.y + s.h, s.w * 0.6, NEON.magenta, 0.25)
      const base = s.y + s.h
      for (let x = s.x; x < s.x + s.w - 1; x += 12) {
        poly(ctx, [x, base, x + 6, s.y - 2, x + 6, base - 3], shade(NEON.magenta, 0.25))
        poly(ctx, [x + 6, base - 3, x + 6, s.y - 2, x + 12, base], shade(NEON.magenta, -0.45))
        poly(ctx, [x, base, x + 6, base - 3, x + 12, base], shade(NEON.magenta, -0.7))
      }
      ctx.fillStyle = "rgba(255,255,255,0.85)"
      for (let x = s.x; x < s.x + s.w - 1; x += 12) ctx.fillRect(x + 5, s.y - 1, 2, 2)
    }

    // Vault: armoured reserve safe
    const v = this.vault
    if (v && visible(v)) {
      ctx.lineWidth = 1
      if (!v.opened) {
        const pulse = 0.6 + Math.sin(this.t * 4) * 0.4
        halo(ctx, v.x + v.w / 2, v.y + v.h / 2, 60, NEON.yellow, 0.12 + pulse * 0.1)
        const front = ctx.createLinearGradient(0, v.y, 0, v.y + v.h)
        front.addColorStop(0, shade(NEON.yellow, -0.55))
        front.addColorStop(1, shade(NEON.yellow, -0.82))
        box3d(ctx, v.x, v.y, v.w, v.h, vp, DEPTH * 1.6, {
          front,
          top: shade(NEON.yellow, -0.3),
          side: shade(NEON.yellow, -0.75),
          edge: rgba(NEON.yellow, 0.6),
        })
        ctx.strokeStyle = rgba(NEON.yellow, 0.35)
        ctx.strokeRect(v.x + 4, v.y + 4, v.w - 8, v.h - 8)
        // Rotating wheel lock
        const cx = v.x + v.w / 2
        const cy = v.y + v.h / 2
        sphere(ctx, cx, cy, 11, NEON.yellow)
        ctx.strokeStyle = shade(NEON.yellow, -0.8)
        ctx.lineWidth = 2
        ctx.beginPath()
        for (let k = 0; k < 3; k++) {
          const a = this.t * 1.5 + (k * Math.PI) / 3
          ctx.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9)
          ctx.lineTo(cx - Math.cos(a) * 9, cy - Math.sin(a) * 9)
        }
        ctx.stroke()
        ctx.lineWidth = 1
        ctx.shadowColor = NEON.yellow
        ctx.shadowBlur = 10 + pulse * 10
        ctx.strokeStyle = NEON.yellow
        ctx.strokeRect(v.x + 0.5, v.y + 0.5, v.w - 1, v.h - 1)
        ctx.shadowBlur = 0
        ctx.fillStyle = NEON.yellow
        ctx.font = "700 9px 'Space Mono', monospace"
        ctx.textAlign = "center"
        ctx.fillText("RESERVA", v.x + v.w / 2, v.y - 12)
      } else {
        box3d(ctx, v.x, v.y, v.w, v.h, vp, DEPTH * 1.6, {
          front: "#0c0e1c",
          top: "#1a1d33",
          side: "#090b16",
          edge: "rgba(43,47,74,0.9)",
        })
        ctx.strokeStyle = NEON.dim
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(v.x + 6, v.y + 6)
        ctx.lineTo(v.x + v.w * 0.45, v.y + v.h * 0.55)
        ctx.lineTo(v.x + v.w - 6, v.y + v.h - 6)
        ctx.stroke()
        ctx.lineWidth = 1
      }
    }

    // Collectibles: glowing light bulbs
    for (const g of this.gems) {
      if (g.taken || g.x < camX - 30 || g.x > camX + viewW + 30) continue
      const bob = Math.sin(this.t * 3 + g.x * 0.05) * 4
      drawBulb(ctx, g.x, g.y + bob, this.t, g.x)
      // Sparkle
      const sp = Math.max(0, Math.sin(this.t * 4 + g.x))
      if (sp > 0.85) {
        ctx.fillStyle = "rgba(255,255,255,0.9)"
        ctx.fillRect(g.x - 5, g.y + bob - 9, 6, 1)
        ctx.fillRect(g.x - 2.5, g.y + bob - 11.5, 1, 6)
      }
    }

    // Flickers (community members): cone bodies with spherical heads
    const cx = this.p.x + this.p.w / 2
    for (const f of this.flickers) {
      if (f.x < camX - 60 || f.x > camX + viewW + 60) continue
      const fx = f.x + 12
      const fy = GROUND_Y
      const color = f.lit ? NEON.lime : NEON.dim
      const hop = f.lit ? Math.abs(Math.sin(f.litT * 5)) * Math.max(0, 1 - f.litT) * 14 : 0
      if (f.lit) {
        const grad = ctx.createRadialGradient(fx, fy - 20, 4, fx, fy - 20, 90)
        grad.addColorStop(0, "rgba(57,255,20,0.22)")
        grad.addColorStop(1, "rgba(57,255,20,0)")
        ctx.fillStyle = grad
        ctx.fillRect(fx - 92, fy - 110, 184, 110)
      }
      // Base disc
      ctx.fillStyle = f.lit ? rgba(NEON.lime, 0.35) : "rgba(43,47,74,0.6)"
      ctx.beginPath()
      ctx.ellipse(fx, fy, 12, 3, 0, 0, Math.PI * 2)
      ctx.fill()
      // Cone body: light left face, dark right face
      const by = fy - hop
      poly(ctx, [fx - 10, by, fx, by - 24, fx, by + 1], shade(color, f.lit ? 0.15 : 0.15))
      poly(ctx, [fx, by + 1, fx, by - 24, fx + 10, by], shade(color, -0.45))
      if (!f.lit) {
        ctx.strokeStyle = "rgba(120,130,180,0.5)"
        ctx.lineWidth = 1
        poly(ctx, [fx - 10, by, fx, by - 24, fx + 10, by], undefined, "rgba(120,130,180,0.5)")
      }
      // Head
      if (f.lit) halo(ctx, fx, by - 32, 18, NEON.lime, 0.5)
      sphere(ctx, fx, by - 32, 7, color)

      if (!f.lit && Math.abs(fx - cx) < 64 && this.running) {
        const blink = 0.6 + Math.sin(this.t * 6) * 0.4
        ctx.fillStyle = this.held > 0 ? `rgba(57,255,20,${blink})` : "rgba(238,240,255,0.55)"
        ctx.font = "700 10px 'Space Mono', monospace"
        ctx.textAlign = "center"
        ctx.fillText(this.held > 0 ? "↓ COMPARTIR" : "NECESITA LUZ", fx, fy - 54)
      }
    }

    // Goal: portal gate, or the Beacon tower on the final level
    const gx = this.lvl.goalX
    if (gx > camX - 160 && gx < camX + viewW + 160) {
      ctx.save()
      ctx.lineWidth = 1
      if (this.lvl.beacon) {
        const lit = this.beaconLit
        const col = lit ? NEON.yellow : NEON.cyan
        const lx = gx + 26
        const ly = GROUND_Y - 214
        // Light beam cone
        const a = this.t * (lit ? 2 : 0.4)
        const ex = lx + Math.cos(a) * 260
        const ey = ly + Math.sin(a) * 50
        const beam = ctx.createLinearGradient(lx, ly, ex, ey)
        beam.addColorStop(0, rgba(col, lit ? 0.45 : 0.18))
        beam.addColorStop(1, rgba(col, 0))
        poly(ctx, [lx, ly, ex - Math.sin(a) * 40, ey + Math.cos(a) * 40, ex + Math.sin(a) * 40, ey - Math.cos(a) * 40], beam)
        // Tapered tower: lit left face, dark right face, ring bands
        poly(ctx, [gx, GROUND_Y, gx + 19, ly + 12, lx, ly + 12, lx, GROUND_Y], shade(col, -0.55))
        poly(ctx, [lx, GROUND_Y, lx, ly + 12, gx + 33, ly + 12, gx + 52, GROUND_Y], shade(col, -0.8))
        ctx.strokeStyle = rgba(col, 0.5)
        ctx.beginPath()
        for (let k = 1; k < 6; k++) {
          const yy = GROUND_Y - k * 32
          const half = 26 - (k * 32 * 7) / 188
          ctx.moveTo(lx - half, yy)
          ctx.lineTo(lx + half, yy)
        }
        ctx.stroke()
        ctx.shadowColor = col
        ctx.shadowBlur = 14
        ctx.strokeStyle = col
        ctx.lineWidth = 2
        poly(ctx, [gx, GROUND_Y, gx + 19, ly + 12, gx + 33, ly + 12, gx + 52, GROUND_Y], undefined, col)
        ctx.shadowBlur = 0
        // Lamp
        halo(ctx, lx, ly, 46, col, lit ? 0.6 : 0.3)
        sphere(ctx, lx, ly, 14, col)
      } else {
        const top = GROUND_Y - 120
        const fill = (Math.sin(this.t * 3) + 1) / 2
        // Portal field
        const field = ctx.createLinearGradient(0, top, 0, GROUND_Y)
        field.addColorStop(0, `rgba(57,255,20,${0.05 + fill * 0.08})`)
        field.addColorStop(1, `rgba(57,255,20,${0.2 + fill * 0.15})`)
        ctx.fillStyle = field
        ctx.fillRect(gx + 10, top, 36, 120)
        ctx.strokeStyle = rgba(NEON.lime, 0.35)
        ctx.beginPath()
        for (let k = 0; k < 4; k++) {
          const yy = GROUND_Y - ((this.t * 40 + k * 30) % 120)
          ctx.moveTo(gx + 12, yy)
          ctx.lineTo(gx + 44, yy)
        }
        ctx.stroke()
        const pillar = {
          front: shade(NEON.lime, -0.6),
          top: shade(NEON.lime, -0.2),
          side: shade(NEON.lime, -0.82),
          edge: rgba(NEON.lime, 0.5),
        }
        box3d(ctx, gx, top, 10, 120, vp, DEPTH * 1.4, pillar)
        box3d(ctx, gx + 46, top, 10, 120, vp, DEPTH * 1.4, pillar)
        box3d(ctx, gx - 6, top - 12, 68, 12, vp, DEPTH * 1.4, pillar)
        ctx.shadowColor = NEON.lime
        ctx.shadowBlur = 14
        ctx.strokeStyle = NEON.lime
        ctx.lineWidth = 2
        ctx.strokeRect(gx - 6, top - 12, 68, 12)
        ctx.shadowBlur = 0
        ctx.fillStyle = NEON.lime
        ctx.font = "700 10px 'Space Mono', monospace"
        ctx.textAlign = "center"
        ctx.fillText("SALIDA", gx + 28, top - 22)
      }
      ctx.restore()
    }
    ctx.restore()
  }

  private drawActors(ctx: CanvasRenderingContext2D) {
    // Enemies — "Drenadores" that soak up light
    for (const e of this.enemies) {
      if (!e.alive) continue
      ctx.save()
      ctx.translate(e.x + e.w / 2, e.y + e.h / 2)
      if (e.type === "crawler") {
        const step = Math.sin(this.t * 14 + e.bx) * 3
        // Floor reflection
        ctx.fillStyle = "rgba(255,0,229,0.2)"
        ctx.beginPath()
        ctx.ellipse(0, 12, 20, 3.5, 0, 0, Math.PI * 2)
        ctx.fill()
        // Legs (three per side, alternating)
        ctx.strokeStyle = shade(NEON.magenta, -0.35)
        ctx.lineWidth = 2
        ctx.lineCap = "round"
        ctx.beginPath()
        for (let k = 0; k < 3; k++) {
          const lx = -10 + k * 10
          const s = (k % 2 === 0 ? step : -step) * 0.8
          ctx.moveTo(lx, 4)
          ctx.lineTo(lx - 4 + s, 12)
        }
        ctx.stroke()
        // Shell dome with radial shading
        const dome = ctx.createRadialGradient(-6, -6, 1, 0, 2, 20)
        dome.addColorStop(0, shade(NEON.magenta, 0.55))
        dome.addColorStop(0.45, shade(NEON.magenta, -0.1))
        dome.addColorStop(1, shade(NEON.magenta, -0.75))
        ctx.shadowColor = NEON.magenta
        ctx.shadowBlur = 12
        ctx.fillStyle = dome
        ctx.beginPath()
        ctx.ellipse(0, 6, 17, 15 + step * 0.15, 0, Math.PI, Math.PI * 2)
        ctx.closePath()
        ctx.fill()
        ctx.shadowBlur = 0
        // Shell plates
        ctx.strokeStyle = "rgba(255,255,255,0.22)"
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.ellipse(0, 6, 11, 10, 0, Math.PI * 1.05, Math.PI * 1.95)
        ctx.moveTo(0, -9)
        ctx.lineTo(0, 6)
        ctx.stroke()
        // Dorsal spikes
        for (let k = -1; k <= 1; k++) {
          const sx = k * 8
          const sy = -6 - (k === 0 ? 3 : 0) + Math.abs(k) * 2
          poly(ctx, [sx - 3, sy + 3, sx, sy - 5, sx, sy + 3], shade(NEON.magenta, 0.4))
          poly(ctx, [sx, sy + 3, sx, sy - 5, sx + 3, sy + 3], shade(NEON.magenta, -0.5))
        }
        // Belly band
        ctx.fillStyle = shade(NEON.magenta, -0.85)
        ctx.fillRect(-17, 4, 34, 4)
        // Glowing eyes
        halo(ctx, e.dir * 7, 1, 10, NEON.magenta, 0.5)
        sphere(ctx, -4 + e.dir * 5, 1, 2.6, "#ffd6fb")
        sphere(ctx, 4 + e.dir * 5, 1, 2.6, "#ffd6fb")
      } else {
        const ringA = 0.25
        const tiltR = Math.sin(this.t * 2) * 0.2
        ctx.rotate(tiltR)
        halo(ctx, 0, 0, 30, NEON.magenta, 0.3)
        // Back half of the orbit ring
        ctx.strokeStyle = rgba(NEON.magenta, 0.35)
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(0, 0, 24, 24 * ringA, 0, Math.PI, Math.PI * 2)
        ctx.stroke()
        // Faceted core
        octa(ctx, 0, 0, 13, 15, this.t * 1.8 + e.bx, NEON.magenta, 0.28)
        // Front half of the ring + orbiting node
        ctx.strokeStyle = rgba(NEON.magenta, 0.85)
        ctx.beginPath()
        ctx.ellipse(0, 0, 24, 24 * ringA, 0, 0, Math.PI)
        ctx.stroke()
        const oa = this.t * 3 + e.bx
        const ox = Math.cos(oa) * 24
        const oy = Math.sin(oa) * 24 * ringA
        if (Math.sin(oa) > 0) sphere(ctx, ox, oy, 3, NEON.magenta)
        // Eye
        sphere(ctx, e.dir * 3, 1, 3.6, "#ffd6fb")
      }
      ctx.restore()
    }

    // Trail: fading afterimages of the runner
    for (const tr of this.trail) {
      ctx.fillStyle = `rgba(0,240,255,${tr.life * 0.35})`
      ctx.beginPath()
      ctx.ellipse(tr.x + this.p.w / 2, tr.y + this.p.h / 2 - 3, 5, 14, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Glint, the hero: a small human runner made of light (see art.ts)
    const p = this.p
    if (p.inv > 0 && this.running && Math.floor(this.t * 16) % 2 === 0) return
    const stretch = p.onGround ? p.squash : clamp(-p.vy / 2600, -0.25, 0.25)
    const w = p.w * (1 + stretch)
    const footX = p.x + p.w / 2
    const footY = p.y + p.h
    if (p.onGround) {
      ctx.fillStyle = "rgba(0,240,255,0.28)"
      ctx.beginPath()
      ctx.ellipse(footX, footY + 1, w * 0.7, 3.5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    drawHero(ctx, {
      x: footX,
      y: footY,
      facing: p.facing,
      phase: this.runPhase,
      speed: clamp(Math.abs(p.vx) / MOVE, 0, 1),
      air: !p.onGround,
      vy: p.vy,
      stretch,
      held: this.held,
      t: this.t,
    })
  }

  private drawFx(ctx: CanvasRenderingContext2D) {
    ctx.save()
    ctx.globalCompositeOperation = "lighter"
    ctx.lineCap = "round"
    for (const pt of this.particles) {
      const k = Math.max(0, pt.life / pt.max)
      const fade = k * k * (3 - 2 * k) // smoothstep fade-out
      ctx.globalAlpha = fade
      if (pt.kind === "ring") {
        ctx.strokeStyle = pt.color
        ctx.lineWidth = 0.6 + 2.6 * k
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, pt.size + pt.grow * (1 - k * k * k), 0, Math.PI * 2)
        ctx.stroke()
        continue
      }
      if (pt.kind === "spark") {
        ctx.strokeStyle = pt.color
        ctx.lineWidth = pt.size
        ctx.beginPath()
        ctx.moveTo(pt.x, pt.y)
        ctx.lineTo(pt.x - pt.vx * 0.035, pt.y - pt.vy * 0.035)
        ctx.stroke()
        continue
      }
      if (pt.kind === "dust") {
        ctx.globalAlpha = fade * 0.45
        ctx.fillStyle = pt.color
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, pt.size * (1.7 - k * 0.7), 0, Math.PI * 2)
        ctx.fill()
        continue
      }
      ctx.fillStyle = pt.color
      const s = pt.size * (0.6 + k * 0.6)
      // Tiny diamonds read as shards
      ctx.beginPath()
      ctx.moveTo(pt.x, pt.y - s)
      ctx.lineTo(pt.x + s * 0.7, pt.y)
      ctx.lineTo(pt.x, pt.y + s)
      ctx.lineTo(pt.x - s * 0.7, pt.y)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
    ctx.globalCompositeOperation = "source-over"
    ctx.globalAlpha = 1
    ctx.textAlign = "center"
    ctx.font = "700 12px 'Space Mono', monospace"
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.min(1, f.life * 1.5)
      ctx.fillStyle = "rgba(5,5,12,0.8)"
      ctx.fillText(f.text, f.x + 1, f.y + 1)
      ctx.fillStyle = f.color
      ctx.fillText(f.text, f.x, f.y)
    }
    ctx.globalAlpha = 1
  }
}
