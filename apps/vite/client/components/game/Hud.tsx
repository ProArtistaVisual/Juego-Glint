import { Gem, Heart, Trophy, Users } from "lucide-react"
import type { Hud as HudState } from "./engine"

/** In-game heads-up display: gem counter, community impact meter, hearts, score. */
export function Hud({ hud, best }: { hud: HudState; best: number }) {
  const pct = Math.abs(hud.impact) / 2
  const positive = hud.impact >= 0
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-ds-sm p-ds-md md:p-ds-lg" data-oid="46abd47fcd" data-oid-component-root="true" data-oid-callsite-deletable="true" data-oid-callsite-single="true">
      <div className="flex flex-col gap-ds-xs" data-oid="c90f7b359d">
        <p className="font-label text-label uppercase text-muted-foreground" data-oid="6a8574a14e" data-oid-text-editable="false" data-oid-text-source="text|expression:eec9136258de|text">Nivel {hud.levelIndex + 1} / 3</p>
        <h2 className="font-heading text-xl font-bold text-foreground md:text-heading" data-oid="a502ec4d54">{hud.levelName}</h2>
      </div>

      <div className="flex flex-wrap items-center gap-ds-sm md:gap-ds-md" data-oid="07e100de4c">
        <div className="flex items-center gap-ds-sm rounded-md border border-border bg-card/80 px-ds-md py-ds-sm" data-oid="5056db033c">
          <Gem className="h-5 w-5 text-accent" data-oid="4457d9ffc1" />
          <span className="font-label text-xl font-bold text-accent" data-oid="864a585c90">{hud.held}</span>
          <span className="font-caption text-caption uppercase text-muted-foreground" data-oid="7f010553e8">gemas</span>
        </div>

        <div className="flex min-w-[220px] flex-col gap-ds-xs rounded-md border border-border bg-card/80 px-ds-md py-ds-sm" data-oid="4ffeb36c66">
          <div className="flex items-center justify-between gap-ds-sm" data-oid="46900ab120">
            <span className="flex items-center gap-ds-xs font-caption text-caption uppercase text-muted-foreground" data-oid="f778da6967">
              <Users className="h-3.5 w-3.5" data-oid="5342a78449" /> Impacto comunidad
            </span>
            <output
              data-positive={positive}
              className="font-label text-label text-secondary data-[positive=true]:text-success" data-oid="49a0b3b8e7"
            >
              {hud.impact > 0 ? `+${hud.impact}` : hud.impact}
            </output>
          </div>
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted" data-oid="16835ccf61">
            <div className="absolute inset-y-0 left-1/2 w-px bg-muted-foreground" data-oid="a0f3e8718e" />
            <div
              data-positive={positive}
              className="absolute inset-y-0 bg-secondary transition-all duration-300 data-[positive=true]:bg-success"
              style={positive ? { left: "50%", width: `${pct}%` } : { right: "50%", width: `${pct}%` }} data-oid="5ff56f8e93" data-oid-style-dynamic="*"
            />
          </div>
          <p className="font-caption text-caption text-muted-foreground" data-oid="6a1be2c461" data-oid-text-editable="false" data-oid-text-source="text|expression:3f9c5d299474|text|expression:581c3438ed42">
            Parpadeos encendidos {hud.shared}/{hud.flickersTotal}
          </p>
        </div>

        <div className="flex items-center gap-ds-xs rounded-md border border-border bg-card/80 px-ds-md py-ds-sm" data-oid="b0df59e175">
          {[0, 1, 2].map((i) => (
            <Heart
              key={i}
              data-on={i < hud.hearts}
              className="h-5 w-5 text-muted-foreground data-[on=true]:fill-secondary data-[on=true]:text-secondary" data-oid="4de91dbc6b" data-oid-shared="true" data-oid-instance-targetable="true"
            />
          ))}
        </div>

        <div className="flex flex-col items-end rounded-md border border-border bg-card/80 px-ds-md py-ds-sm" data-oid="3cb053f2b7">
          <span className="font-label text-lg font-bold text-primary" data-oid="2fc0465121">{hud.score.toLocaleString("es")}</span>
          <span className="flex items-center gap-ds-xs font-caption text-caption uppercase text-muted-foreground" data-oid="9d74689aa9" data-oid-text-editable="false">
            <Trophy className="h-3 w-3" data-oid="d287cdd590" /> Récord {best.toLocaleString("es")}
          </span>
        </div>
      </div>
    </div>
  )
}
