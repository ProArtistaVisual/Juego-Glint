import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react"
import type { MouseEvent, PointerEvent } from "react"
import type { Input } from "./engine"

type Key = keyof Input

/** On-screen buttons for touch devices. */
export function TouchControls({ set }: { set: (k: Key, v: boolean) => void }) {
  const bind = (k: Key) => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault()
      ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
      set(k, true)
    },
    onPointerUp: () => set(k, false),
    onPointerCancel: () => set(k, false),
    onPointerLeave: () => set(k, false),
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  })

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between p-ds-lg select-none touch-none" data-oid="2cbf73289c" data-oid-component-root="true" data-oid-callsite-deletable="true" data-oid-callsite-single="true">
      <div className="flex gap-ds-md" data-oid="af2dd4240f">
        <button type="button" aria-label="Izquierda" data-oid="55d31843de" {...bind("left")} className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-primary bg-card/70 text-primary active:bg-primary active:text-primary-foreground" data-oid-component="55d31843de" data-oid-attr-dynamic="placeholder">
          <ArrowLeft className="h-7 w-7" data-oid="98c5dc724d" />
        </button>
        <button type="button" aria-label="Derecha" data-oid="414bade87e" {...bind("right")} className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-primary bg-card/70 text-primary active:bg-primary active:text-primary-foreground" data-oid-component="414bade87e" data-oid-attr-dynamic="placeholder">
          <ArrowRight className="h-7 w-7" data-oid="fac27cc4c1" />
        </button>
      </div>
      <div className="flex items-end gap-ds-md" data-oid="ceb5eb1f40">
        <button type="button" aria-label="Compartir gema" data-oid="7d717752df" {...bind("share")} className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-success bg-card/70 text-success active:bg-success active:text-success-foreground" data-oid-component="7d717752df" data-oid-attr-dynamic="placeholder">
          <ArrowDown className="h-6 w-6" data-oid="4b130c885d" />
        </button>
        <button type="button" aria-label="Saltar" data-oid="8d19997bb2" {...bind("jump")} className="pointer-events-auto flex h-20 w-20 items-center justify-center rounded-full border-2 border-accent bg-card/70 text-accent active:bg-accent active:text-accent-foreground" data-oid-component="8d19997bb2" data-oid-attr-dynamic="placeholder">
          <ArrowUp className="h-8 w-8" data-oid="600c47cf00" />
        </button>
      </div>
    </div>
  )
}
