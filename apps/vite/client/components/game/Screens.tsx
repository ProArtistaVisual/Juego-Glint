/**
 * Narrative interface: title, level intro (story + dilemma), beacon choice,
 * level complete (consequences), game over and the final ending.
 */
import type { ReactNode } from "react"
import { ArrowRight, Gem, RotateCcw, Sparkles, Users } from "lucide-react"
import { LEVELS } from "./levels"
import type { LevelResult } from "./engine"
import { endingText, levelConsequence } from "./story"

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-background/75 p-ds-md backdrop-blur-sm" data-oid="1f91700f41" data-oid-component-root="true" data-oid-callsite-deletable="true" data-oid-callsite-single="true" data-oid-callsite-editable="true">
      <div className="w-full max-w-2xl animate-in fade-in zoom-in-95 duration-300" data-oid="364745e0cd" data-oid-callsite-deletable="true" data-oid-callsite-editable="true">{children}</div>
    </div>
  )
}

const glow = { textShadow: "0 0 28px var(--primary)" }

export function TitleScreen({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <Overlay>
      <div className="flex flex-col gap-ds-lg" data-oid="c0494965db">
        <p className="font-label text-label uppercase text-accent" data-oid="c891aad7d3">Un arcade sobre compartir la luz</p>
        <h1 className="font-display text-[96px] leading-none text-primary md:text-[160px]" style={glow} data-oid="42694491a8" data-oid-style-dynamic="*">
          GLINT
        </h1>
        <p className="max-w-lg font-body text-lg text-foreground" data-oid="1d4ba89a8f">
          La Red de la ciudad se apagó. Eres la última chispa encendida. Recoge gemas, esquiva a los Drenadores y decide qué haces con tu luz.
        </p>
        <div className="grid grid-cols-2 gap-ds-sm md:grid-cols-4" data-oid="789328ee42">
          <div className="rounded-md border border-border bg-card p-ds-md" data-oid="039a0e3714">
            <p className="font-label text-label text-primary" data-oid="794b7bf6c0">← →</p>
            <p className="font-caption text-caption text-muted-foreground" data-oid="d49bfef0be">Moverse</p>
          </div>
          <div className="rounded-md border border-border bg-card p-ds-md" data-oid="63ffdee84d">
            <p className="font-label text-label text-accent" data-oid="9fa8dec1e6">ESPACIO</p>
            <p className="font-caption text-caption text-muted-foreground" data-oid="263d9e2929">Saltar</p>
          </div>
          <div className="rounded-md border border-border bg-card p-ds-md" data-oid="b71d11439b">
            <p className="font-label text-label text-success" data-oid="144f137851">↓</p>
            <p className="font-caption text-caption text-muted-foreground" data-oid="465af330f2">Compartir gema</p>
          </div>
          <div className="rounded-md border border-border bg-card p-ds-md" data-oid="b61df2ad71">
            <p className="font-label text-label text-secondary" data-oid="b5e32105d2">PISAR</p>
            <p className="font-caption text-caption text-muted-foreground" data-oid="be1879521a">Vence Drenadores</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-ds-lg" data-oid="6b317916e7">
          <button type="button" onClick={onStart} className="ds-button ds-button-primary inline-flex items-center gap-ds-sm shadow-[0_0_24px_var(--primary)]" data-oid="6548d4a517">
            Empezar <ArrowRight className="h-4 w-4" data-oid="5610429741" />
          </button>
          <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="873e61b83a" data-oid-text-editable="false" data-oid-text-source="text|expression:dd303f7f9664">Récord de la sesión: {best.toLocaleString("es")}</p>
        </div>
      </div>
    </Overlay>
  )
}

export function StoryScreen({ levelIndex, impact, onEnter }: { levelIndex: number; impact: number; onEnter: () => void }) {
  const L = LEVELS[levelIndex]
  return (
    <Overlay>
      <div className="flex flex-col gap-ds-lg rounded-lg border border-border bg-card p-ds-xl" data-oid="92c2e1fadd">
        <div className="flex items-center justify-between gap-ds-md" data-oid="36d97c4652">
          <p className="font-label text-label uppercase text-accent" data-oid="c804961ea1">{L.chapter}</p>
          <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="066efacdcd" data-oid-text-editable="false" data-oid-text-source="text|expression:e90b1e846ff7">Impacto actual: {impact > 0 ? `+${impact}` : impact}</p>
        </div>
        <h2 className="font-display text-[56px] leading-none text-primary" style={glow} data-oid="91d449ac7b" data-oid-style-dynamic="*">
          {L.name}
        </h2>
        <div className="flex flex-col gap-ds-sm" data-oid="671cd33155">
          {L.story.map((line, i) => (
            <p key={i} className="font-body text-body text-foreground" data-oid="2835cce0fc" data-oid-shared="true" data-oid-instance-targetable="true">
              {line}
            </p>
          ))}
        </div>
        <div className="rounded-md border-l-4 border-secondary bg-muted p-ds-md" data-oid="429954887d">
          <p className="font-label text-label uppercase text-secondary" data-oid="2c2a1ead4b">El dilema</p>
          <p className="mt-ds-xs font-body text-body text-foreground" data-oid="b3689da881">{L.dilemma}</p>
        </div>
        <div className="flex items-center gap-ds-md" data-oid="387db54cd2">
          <button type="button" onClick={onEnter} className="ds-button ds-button-primary inline-flex items-center gap-ds-sm" data-oid="b4827037cb">
            Entrar <ArrowRight className="h-4 w-4" data-oid="d1688f6b2e" />
          </button>
          <p className="font-caption text-caption text-muted-foreground" data-oid="cf8478c063">o pulsa Espacio</p>
        </div>
      </div>
    </Overlay>
  )
}

export function BeaconScreen({ held, onChoose }: { held: number; onChoose: (give: boolean) => void }) {
  return (
    <Overlay>
      <div className="flex flex-col gap-ds-lg rounded-lg border border-accent bg-card p-ds-xl shadow-[0_0_40px_var(--accent)]" data-oid="3d68b493b1">
        <p className="font-label text-label uppercase text-accent" data-oid="0c66f2baaf">El Faro</p>
        <h2 className="font-heading text-heading font-bold text-foreground" data-oid="140dac7a07" data-oid-text-editable="false" data-oid-text-source="text|expression:2c034395963e|text">Tienes {held} gemas. El Faro está apagado.</h2>
        <p className="font-body text-body text-muted-foreground" data-oid="3dcbe0dff2">
          Si lo alimentas, su luz llegará a barrios que nunca vas a ver. Si te las quedas, cada una vale 100 puntos para ti.
        </p>
        <div className="grid gap-ds-md md:grid-cols-2" data-oid="f2cef46de8">
          <button type="button" onClick={() => onChoose(true)} className="flex flex-col items-start gap-ds-xs rounded-lg border-2 border-success bg-muted p-ds-lg text-left hover:bg-success/15" data-oid="6ea802e8e7">
            <span className="flex items-center gap-ds-sm font-label text-label uppercase text-success" data-oid="d73f12ac14">
              <Users className="h-4 w-4" data-oid="a5cd30db0f" /> Entregar al Faro
            </span>
            <span className="font-caption text-caption text-muted-foreground" data-oid="f53d6bb1a3" data-oid-text-editable="false" data-oid-text-source="text|expression:8e3495c53028|text">+{held * 4} impacto · 0 puntos por gemas</span>
          </button>
          <button type="button" onClick={() => onChoose(false)} className="flex flex-col items-start gap-ds-xs rounded-lg border-2 border-accent bg-muted p-ds-lg text-left hover:bg-accent/15" data-oid="29e41331e4">
            <span className="flex items-center gap-ds-sm font-label text-label uppercase text-accent" data-oid="60e6597589">
              <Gem className="h-4 w-4" data-oid="89a6241535" /> Conservarlas
            </span>
            <span className="font-caption text-caption text-muted-foreground" data-oid="34ff78d9b9" data-oid-text-editable="false" data-oid-text-source="text|expression:1db9e2eb3909|text">+{(held * 100).toLocaleString("es")} puntos · el Faro sigue quieto</span>
          </button>
        </div>
      </div>
    </Overlay>
  )
}

export function CompleteScreen({ result, total, best, onNext }: { result: LevelResult; total: number; best: number; onNext: () => void }) {
  const c = levelConsequence(result)
  const last = result.levelIndex === LEVELS.length - 1
  const delta = result.impactDelta
  return (
    <Overlay>
      <div className="flex flex-col gap-ds-lg rounded-lg border border-border bg-card p-ds-xl" data-oid="4443988f74">
        <div className="flex items-center justify-between" data-oid="185db64577">
          <p className="font-label text-label uppercase text-success" data-oid="523ca92aff" data-oid-text-editable="false" data-oid-text-source="text|expression:97787e02f6ea|text">Nivel {result.levelIndex + 1} completado</p>
          <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="2a15bcfca1" data-oid-text-editable="false" data-oid-text-source="expression:d37c1c5365a5|text">{result.time.toFixed(1)} s</p>
        </div>
        <h2 className="font-heading text-[36px] font-bold leading-tight text-foreground" data-oid="518f9a40ab">{c.headline}</h2>
        <div className="flex flex-col gap-ds-xs" data-oid="197c937c48">
          {c.lines.map((line, i) => (
            <p key={i} className="font-body text-body text-muted-foreground" data-oid="fae84b14ad" data-oid-shared="true" data-oid-instance-targetable="true">
              {line}
            </p>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-ds-sm md:grid-cols-4" data-oid="8e0f3515c4">
          <div className="rounded-md bg-muted p-ds-md" data-oid="2ed9d8c888">
            <p className="font-label text-2xl font-bold text-accent" data-oid="6aec710e90">{result.collected + result.vaultGems}</p>
            <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="2fdb5a082e">Recogidas</p>
          </div>
          <div className="rounded-md bg-muted p-ds-md" data-oid="5605062e73">
            <p className="font-label text-2xl font-bold text-success" data-oid="f3a9a1d354">{result.shared + result.given}</p>
            <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="d730237f9a">Compartidas</p>
          </div>
          <div className="rounded-md bg-muted p-ds-md" data-oid="d41428fc85">
            <p data-positive={delta >= 0} className="font-label text-2xl font-bold text-secondary data-[positive=true]:text-success" data-oid="31baba03df">
              {delta > 0 ? `+${delta}` : delta}
            </p>
            <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="de5851ad45">Impacto</p>
          </div>
          <div className="rounded-md bg-muted p-ds-md" data-oid="6d7fb936a6">
            <p className="font-label text-2xl font-bold text-primary" data-oid="cd34c0750e">{result.score.toLocaleString("es")}</p>
            <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="704b99f5f6">Puntos</p>
          </div>
        </div>

        <p className="font-caption text-caption text-muted-foreground" data-oid="4fcfd0c8f0" data-oid-text-editable="false" data-oid-text-source="expression:1b944429aa65|text|expression:4b41ef79221a|text|expression:25a48d73c4a5|text|expression:9f4da596dcd0|text|expression:dd303f7f9664">
          {result.kept} gemas × 100 · {result.stomps} Drenadores × 50 · bonus tiempo {result.timeBonus} — Total {total.toLocaleString("es")} · Récord {best.toLocaleString("es")}
        </p>

        <p className="border-t border-border pt-ds-md font-body text-lg italic text-foreground" data-oid="2e0aa30bde">{c.question}</p>

        <button type="button" onClick={onNext} className="ds-button ds-button-primary inline-flex items-center gap-ds-sm self-start" data-oid="2a1103d3c3" data-oid-text-editable="false">
          {last ? "Ver el final" : "Siguiente nivel"} <ArrowRight className="h-4 w-4" data-oid="4c08d07e8c" />
        </button>
      </div>
    </Overlay>
  )
}

export function GameOverScreen({ onRetry, onQuit }: { onRetry: () => void; onQuit: () => void }) {
  return (
    <Overlay>
      <div className="flex flex-col items-start gap-ds-lg rounded-lg border border-secondary bg-card p-ds-xl shadow-[0_0_32px_var(--secondary)]" data-oid="37fc8b4803">
        <p className="font-label text-label uppercase text-secondary" data-oid="3c9b0892f0">Sin energía</p>
        <h2 className="font-display text-[56px] leading-none text-foreground" data-oid="64978b58ff">Tu luz se apagó</h2>
        <p className="font-body text-body text-muted-foreground" data-oid="fd02773141">Los Drenadores no perdonan. El nivel vuelve a empezar como lo encontraste.</p>
        <div className="flex flex-wrap gap-ds-md" data-oid="c70221781e">
          <button type="button" onClick={onRetry} className="ds-button ds-button-primary inline-flex items-center gap-ds-sm" data-oid="ebd3b65c6c">
            <RotateCcw className="h-4 w-4" data-oid="04e4b34f19" /> Una más
          </button>
          <button type="button" onClick={onQuit} className="ds-button ds-button-secondary" data-oid="5b5231839b">
            Volver al inicio
          </button>
        </div>
      </div>
    </Overlay>
  )
}

export function EndScreen({ results, impact, total, best, onAgain }: { results: LevelResult[]; impact: number; total: number; best: number; onAgain: () => void }) {
  const e = endingText(impact)
  const kept = results.reduce((s, r) => s + r.kept, 0)
  const shared = results.reduce((s, r) => s + r.shared + r.given, 0)
  return (
    <Overlay>
      <div className="flex flex-col gap-ds-lg rounded-lg border border-primary bg-card p-ds-xl shadow-[0_0_40px_var(--primary)]" data-oid="d55d6bf89e">
        <p className="flex items-center gap-ds-sm font-label text-label uppercase text-accent" data-oid="0247391192">
          <Sparkles className="h-4 w-4" data-oid="806320a311" /> Fin del recorrido
        </p>
        <h2 className="font-display text-[64px] leading-none text-primary" style={glow} data-oid="c67b5b9465" data-oid-style-dynamic="*">
          {e.title}
        </h2>
        <p className="font-body text-lg text-foreground" data-oid="97c341d039">{e.body}</p>
        <div className="grid grid-cols-2 gap-ds-sm md:grid-cols-4" data-oid="6e8f64fc09">
          <div className="rounded-md bg-muted p-ds-md" data-oid="dbb8f2ad25">
            <p className="font-label text-2xl font-bold text-primary" data-oid="3ed8d86d0e">{total.toLocaleString("es")}</p>
            <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="28a38ccdcf">Tu puntuación</p>
          </div>
          <div className="rounded-md bg-muted p-ds-md" data-oid="fae8c727bb">
            <p data-positive={impact >= 0} className="font-label text-2xl font-bold text-secondary data-[positive=true]:text-success" data-oid="29c7948c40">
              {impact > 0 ? `+${impact}` : impact}
            </p>
            <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="f455a6d445">Impacto comunidad</p>
          </div>
          <div className="rounded-md bg-muted p-ds-md" data-oid="dce93bc0ec">
            <p className="font-label text-2xl font-bold text-accent" data-oid="04bcf266e7">{kept}</p>
            <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="5e985ae6fa">Gemas guardadas</p>
          </div>
          <div className="rounded-md bg-muted p-ds-md" data-oid="d506ee37b8">
            <p className="font-label text-2xl font-bold text-success" data-oid="db33203264">{shared}</p>
            <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="e1953ca121">Gemas compartidas</p>
          </div>
        </div>
        <p className="font-caption text-caption uppercase text-muted-foreground" data-oid="5dc27807fa" data-oid-text-editable="false" data-oid-text-source="text|expression:dd303f7f9664">Récord de la sesión: {best.toLocaleString("es")}</p>
        <p className="font-body text-body italic text-muted-foreground" data-oid="0a6cb7f122">Dos números. Tú decides cuál de ellos era el marcador.</p>
        <button type="button" onClick={onAgain} className="ds-button ds-button-primary inline-flex items-center gap-ds-sm self-start" data-oid="eb015817ca">
          <RotateCcw className="h-4 w-4" data-oid="4451858976" /> Jugar otra vez
        </button>
      </div>
    </Overlay>
  )
}
