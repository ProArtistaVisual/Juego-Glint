/**
 * Narrative interface: turns a level result into short, observational
 * consequences. The tone describes what happened — it never judges.
 */
import type { LevelResult } from "./engine"

export interface Consequence {
  headline: string
  lines: string[]
  question: string
}

export function levelConsequence(r: LevelResult): Consequence {
  const lit = r.shared
  const total = r.flickersTotal

  // Level 1 — sharing along the street
  if (r.levelIndex === 0) {
    if (lit === total)
      return {
        headline: "Calle Chispa vuelve a tener esquinas",
        lines: [
          `Los ${total} Parpadeos brillan otra vez. Uno de ellos ya le está mostrando el camino a otro.`,
          `Llegaste a la salida con ${r.kept} gemas propias.`,
        ],
        question: "¿La luz que regalaste sigue siendo tuya de algún modo?",
      }
    if (lit > 0)
      return {
        headline: "Algunas ventanas se encienden",
        lines: [
          `Encendiste ${lit} de ${total} Parpadeos. Los demás te vieron pasar.`,
          `Llevas ${r.kept} gemas para el camino.`,
        ],
        question: "¿Qué decidió a quién ayudaste y a quién no?",
      }
    return {
      headline: "La calle sigue a oscuras detrás de ti",
      lines: [
        `Tu bolsa pesa: ${r.kept} gemas. Los ${total} Parpadeos siguen apagados.`,
        "Nadie te lo reprocha. Nadie sabe que pasaste.",
      ],
      question: "Si nadie lo sabe, ¿cambia algo?",
    }
  }

  // Level 2 — the shared reserve
  if (r.levelIndex === 1) {
    const lines: string[] = []
    if (r.vaultOpened) {
      lines.push("La reserva del distrito quedó vacía. La próxima vez que falle un tramo de la Red, no habrá respaldo.")
    } else {
      lines.push("La reserva sigue intacta. Pasaste a su lado y nadie lo sabrá.")
    }
    lines.push(`Encendiste ${lit} de ${total} Parpadeos y conservas ${r.kept} gemas.`)
    return {
      headline: r.vaultOpened ? "Seis gemas más, una reserva menos" : "La bóveda sigue cerrada",
      lines,
      question: r.vaultOpened
        ? "¿Lo que no vigila nadie le pertenece a quien llega primero?"
        : "¿Fue fácil dejarla ahí?",
    }
  }

  // Level 3 — the beacon
  if (r.beacon === "given")
    return {
      headline: "El Faro empieza a girar",
      lines: [
        `Entregaste ${r.given} gemas. La luz alcanza hasta donde llegaron ellas.`,
        `Por el camino encendiste ${lit} de ${total} Parpadeos.`,
      ],
      question: "¿Cuánto de lo que juntaste era realmente tuyo?",
    }
  return {
    headline: "El Faro sigue quieto",
    lines: [
      `Conservas ${r.kept} gemas. Tú brillas fuerte; la ciudad, según cómo la dejaste.`,
      `Por el camino encendiste ${lit} de ${total} Parpadeos.`,
    ],
    question: "¿Brillar más que los demás es lo mismo que brillar?",
  }
}

/** Closing text for the whole run, based on the community impact meter. */
export function endingText(impact: number): { title: string; body: string } {
  if (impact >= 50)
    return {
      title: "La Red respira",
      body: "Las calles por las que pasaste quedaron encendidas. Mañana alguien caminará por ellas sin saber tu nombre.",
    }
  if (impact >= 10)
    return {
      title: "Una ciudad a medias",
      body: "Hay barrios con luz y barrios sin ella. Algunos recuerdan una chispa que se detuvo; otros, una que siguió de largo.",
    }
  if (impact > -10)
    return {
      title: "Todo sigue casi igual",
      body: "Atravesaste la ciudad y la ciudad apenas lo notó. Tu marcador habla de ti; las ventanas, de todos.",
    }
  return {
    title: "Una chispa muy brillante",
    body: "Nunca brillaste tanto. A tu alrededor, la Red está más oscura que cuando empezaste.",
  }
}
