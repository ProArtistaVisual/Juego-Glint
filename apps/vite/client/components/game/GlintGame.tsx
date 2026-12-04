/**
 * GLINT shell: owns the canvas, the main loop, keyboard input and the
 * phase machine that switches between narrative screens and play.
 */
import { useCallback, useEffect, useRef, useState } from "react"
import { Game, type GameEvent, type Hud as HudState, type Input, type LevelResult } from "./engine"
import { LEVELS } from "./levels"
import { Hud } from "./Hud"
import { TouchControls } from "./TouchControls"
import { BeaconScreen, CompleteScreen, EndScreen, GameOverScreen, StoryScreen, TitleScreen } from "./Screens"

type Phase = "title" | "story" | "playing" | "beacon" | "complete" | "gameover" | "end"

const BEST_KEY = "glint-best"

const KEYMAP: Record<string, keyof Input> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "jump",
  ArrowUp: "jump",
  KeyW: "jump",
  ArrowDown: "share",
  KeyS: "share",
}

function readBest() {
  try {
    return Number(sessionStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

export function GlintGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<Game | null>(null)
  const [phase, setPhase] = useState<Phase>("title")
  const [hud, setHud] = useState<HudState | null>(null)
  const [result, setResult] = useState<LevelResult | null>(null)
  const [results, setResults] = useState<LevelResult[]>([])
  const [beaconHeld, setBeaconHeld] = useState(0)
  const [best, setBest] = useState(readBest)
  const [isTouch, setIsTouch] = useState(false)

  /* ── Start: create the engine once ── */
  if (!gameRef.current) {
    gameRef.current = new Game(
      (h) => setHud(h),
      (e: GameEvent) => handleEvent.current(e),
    )
  }
  const game = gameRef.current

  const saveBest = useCallback((score: number) => {
    setBest((b) => {
      const nb = Math.max(b, score)
      try {
        sessionStorage.setItem(BEST_KEY, String(nb))
      } catch {
        /* storage unavailable */
      }
      return nb
    })
  }, [])

  // Engine events → phase changes
  const handleEvent = useRef<(e: GameEvent) => void>(() => {})
  handleEvent.current = (e) => {
    if (e.type === "complete") {
      setResult(e.result)
      setResults((rs) => [...rs.filter((r) => r.levelIndex !== e.result.levelIndex), e.result])
      saveBest(game.totalScore)
      setPhase("complete")
    } else if (e.type === "gameover") {
      setPhase("gameover")
    } else if (e.type === "beacon") {
      setBeaconHeld(e.held)
      setPhase("beacon")
    }
  }

  /* ── Phase actions ── */
  const startRun = useCallback(() => {
    game.newRun()
    setResults([])
    setPhase("story")
  }, [game])

  const enterLevel = useCallback(() => {
    game.start()
    setPhase("playing")
  }, [game])

  const nextLevel = useCallback(() => {
    if (game.levelIndex >= LEVELS.length - 1) {
      setPhase("end")
      return
    }
    game.load(game.levelIndex + 1)
    setPhase("story")
  }, [game])

  const retry = useCallback(() => {
    game.retry()
    game.start()
    setPhase("playing")
  }, [game])

  const quit = useCallback(() => {
    game.newRun()
    setPhase("title")
  }, [game])

  /* ── Keyboard ── */
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = KEYMAP[e.code]
      if (k) e.preventDefault()
      if (phaseRef.current === "playing") {
        if (k) game.input[k] = true
        return
      }
      if (e.repeat || (e.code !== "Space" && e.code !== "Enter")) return
      if (phaseRef.current === "title") startRun()
      else if (phaseRef.current === "story") enterLevel()
      else if (phaseRef.current === "complete") nextLevel()
      else if (phaseRef.current === "gameover") retry()
    }
    const up = (e: KeyboardEvent) => {
      const k = KEYMAP[e.code]
      if (k) game.input[k] = false
    }
    const blur = () => {
      game.input = { left: false, right: false, jump: false, share: false }
    }
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", blur)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", blur)
    }
  }, [game, startRun, enterLevel, nextLevel, retry])

  /* ── Main loop: resize, update, render ── */
  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches)
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    let w = 0
    let h = 0
    let dpr = 1
    const resize = () => {
      const r = canvas.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = r.width
      h = r.height
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      if (document.visibilityState === "hidden") return
      game.update(dt)
      game.render(ctx, w, h, dpr)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [game])

  const setTouch = useCallback(
    (k: keyof Input, v: boolean) => {
      game.input[k] = v
    },
    [game],
  )

  return (
    <div className="relative h-screen w-full overflow-hidden bg-background" data-oid="71d858eec0" data-oid-component-root="true" data-oid-callsite-deletable="true" data-oid-callsite-single="true" data-oid-text-editable="false" data-oid-text-source="element:canvas|element:div|expression:5a8e2fe6a520|expression:d232e7c631d5|expression:083270076173|expression:dda98b751e67|expression:c8acd27cfccf|expression:09ee76d14da3|expression:8b87c45418d6|expression:3cb6b1be9a85|expression:118de49df260">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full touch-none" aria-label="GLINT, juego de plataformas" data-oid="ea22e87f0c" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,var(--background)_100%)]" data-oid="c914297bfd" />

      {phase === "playing" && hud && <Hud hud={hud} best={best} />}
      {phase === "playing" && isTouch && <TouchControls set={setTouch} />}
      {phase === "playing" && !isTouch && (
        <p className="pointer-events-none absolute bottom-ds-md left-1/2 z-10 -translate-x-1/2 font-caption text-caption uppercase text-muted-foreground" data-oid="69aee7e0c4">
          ← → moverse · espacio saltar · ↓ compartir gema
        </p>
      )}

      {phase === "title" && <TitleScreen best={best} onStart={startRun} />}
      {phase === "story" && <StoryScreen levelIndex={game.levelIndex} impact={game.impact} onEnter={enterLevel} />}
      {phase === "beacon" && <BeaconScreen held={beaconHeld} onChoose={(give) => game.resolveBeacon(give)} />}
      {phase === "complete" && result && <CompleteScreen result={result} total={game.totalScore} best={best} onNext={nextLevel} />}
      {phase === "gameover" && <GameOverScreen onRetry={retry} onQuit={quit} />}
      {phase === "end" && <EndScreen results={results} impact={game.impact} total={game.totalScore} best={best} onAgain={startRun} />}
    </div>
  )
}
