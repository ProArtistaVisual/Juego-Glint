/**
 * Level data for GLINT.
 * World units: the playfield is always WORLD_H tall; the camera scrolls horizontally.
 * Ground top sits at y = 480. Gaps in the ground are pits.
 */

export const WORLD_H = 540
export const GROUND_Y = 480

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface MoverDef {
  x: number
  y: number
  w: number
  axis: "x" | "y"
  range: number
  speed: number
}

export interface EnemyDef {
  type: "crawler" | "drone"
  x: number
  /** crawler: feet y. drone: center y. */
  y: number
  range: number
}

export interface LevelDef {
  name: string
  chapter: string
  story: string[]
  dilemma: string
  width: number
  spawn: { x: number; y: number }
  ground: [number, number][]
  platforms: [number, number, number][]
  movers: MoverDef[]
  gems: [number, number][]
  flickers: number[]
  enemies: EnemyDef[]
  spikes: [number, number][]
  vault?: { x: number; y: number }
  goalX: number
  beacon?: boolean
  enemySpeed: number
  parTime: number
}

const G = GROUND_Y

export const LEVELS: LevelDef[] = [
  {
    name: "Calle Chispa",
    chapter: "Nivel 1",
    story: [
      "La Red se apagó anoche. Nadie sabe bien por qué.",
      "Eres Glint, una chispa que todavía brilla. Las gemas de luz caídas en la calle pueden hacerte más fuerte… o encender a los Parpadeos, vecinos que se quedaron a oscuras.",
    ],
    dilemma:
      "Cada gema que guardas suma a tu puntuación. Cada gema que entregas (flecha abajo junto a un Parpadeo) enciende a alguien más. Nadie lleva la cuenta, salvo tú.",
    width: 3800,
    spawn: { x: 80, y: G - 40 },
    ground: [
      [0, 1000],
      [1300, 800],
      [2400, 700],
      [3350, 450],
    ],
    platforms: [
      [380, 380, 160],
      [620, 300, 140],
      [1500, 370, 180],
      [1760, 290, 160],
      [2550, 370, 200],
      [2850, 300, 150],
    ],
    movers: [
      { x: 1020, y: 420, w: 120, axis: "x", range: 140, speed: 1.2 },
      { x: 2190, y: 300, w: 120, axis: "y", range: 140, speed: 1.1 },
      { x: 3110, y: 420, w: 120, axis: "x", range: 110, speed: 1.3 },
    ],
    gems: [
      [220, 450], [280, 450], [460, 345], [690, 265], [880, 450], [1090, 390],
      [1230, 390], [1420, 450], [1590, 335], [1840, 255], [2020, 450], [2250, 250],
      [2650, 335], [2925, 265], [3250, 390], [3550, 450],
    ],
    flickers: [760, 1950, 3000],
    enemies: [
      { type: "crawler", x: 1450, y: G, range: 250 },
      { type: "crawler", x: 2450, y: G, range: 300 },
      { type: "drone", x: 2780, y: 380, range: 220 },
    ],
    spikes: [[600, 48]],
    goalX: 3650,
    enemySpeed: 70,
    parTime: 60,
  },
  {
    name: "La Bóveda",
    chapter: "Nivel 2",
    story: [
      "Más adentro, la luz escasea. Los Drenadores patrullan los techos y absorben lo que encuentran.",
      "En lo alto hay una bóveda: la reserva de energía del distrito. Abrirla te daría seis gemas de golpe.",
    ],
    dilemma:
      "La reserva es de todos. También está ahí, sin vigilancia, al alcance de tu mano.",
    width: 4400,
    spawn: { x: 80, y: G - 40 },
    ground: [
      [0, 700],
      [1000, 500],
      [1800, 600],
      [2750, 500],
      [3600, 800],
    ],
    platforms: [
      [300, 370, 140],
      [1100, 360, 160],
      [1300, 270, 140],
      [2000, 360, 160],
      [2200, 260, 140],
      [2900, 360, 160],
      [3100, 270, 120],
      [3800, 370, 160],
      [4000, 280, 140],
    ],
    movers: [
      { x: 720, y: 420, w: 110, axis: "x", range: 160, speed: 1.4 },
      { x: 1590, y: 280, w: 110, axis: "y", range: 160, speed: 1.3 },
      { x: 2410, y: 420, w: 110, axis: "x", range: 230, speed: 1.5 },
      { x: 3260, y: 410, w: 110, axis: "x", range: 220, speed: 1.6 },
    ],
    gems: [
      [150, 450], [370, 335], [600, 450], [800, 390], [1180, 325], [1370, 235],
      [1645, 240], [2080, 325], [2520, 390], [2980, 325], [3160, 235], [3420, 380],
      [3880, 335], [4070, 245],
    ],
    flickers: [450, 1250, 2950, 3750],
    enemies: [
      { type: "crawler", x: 1050, y: G, range: 380 },
      { type: "drone", x: 1850, y: 330, range: 400 },
      { type: "crawler", x: 2000, y: G, range: 330 },
      { type: "drone", x: 2800, y: 300, range: 350 },
      { type: "crawler", x: 3650, y: G, range: 300 },
      { type: "crawler", x: 4100, y: G, range: 200 },
    ],
    spikes: [
      [1900, 60],
      [3950, 60],
    ],
    vault: { x: 2240, y: 260 },
    goalX: 4250,
    enemySpeed: 95,
    parTime: 75,
  },
  {
    name: "El Faro",
    chapter: "Nivel 3",
    story: [
      "El Faro del Centro puede reencender la Red entera, pero solo si alguien lo alimenta.",
      "Llegas con lo que hayas juntado por el camino. Lo que hagas con ello al final es cosa tuya.",
    ],
    dilemma:
      "Al llegar al Faro podrás entregarle tus gemas o conservarlas. Ninguna opción viene marcada como la correcta.",
    width: 5000,
    spawn: { x: 80, y: G - 40 },
    ground: [
      [0, 600],
      [900, 400],
      [1650, 500],
      [2500, 400],
      [3250, 500],
      [4100, 900],
    ],
    platforms: [
      [200, 370, 140],
      [1000, 360, 140],
      [1750, 360, 160],
      [1950, 260, 140],
      [2600, 350, 140],
      [3350, 360, 160],
      [3550, 260, 140],
      [4250, 370, 160],
    ],
    movers: [
      { x: 620, y: 420, w: 110, axis: "x", range: 170, speed: 1.5 },
      { x: 1410, y: 250, w: 110, axis: "y", range: 200, speed: 1.4 },
      { x: 2160, y: 410, w: 110, axis: "x", range: 230, speed: 1.8 },
      { x: 3020, y: 260, w: 110, axis: "y", range: 180, speed: 1.6 },
      { x: 3760, y: 410, w: 110, axis: "x", range: 230, speed: 1.9 },
    ],
    gems: [
      [150, 450], [270, 335], [700, 390], [1070, 325], [1250, 440], [1465, 200],
      [1830, 325], [1965, 225], [2300, 380], [2670, 315], [3075, 220], [3430, 325],
      [3620, 225], [3900, 380], [4330, 335], [4600, 450],
    ],
    flickers: [400, 1100, 1800, 2700, 3450, 4300],
    enemies: [
      { type: "crawler", x: 950, y: G, range: 200 },
      { type: "drone", x: 1700, y: 320, range: 380 },
      { type: "crawler", x: 1700, y: G, range: 300 },
      { type: "drone", x: 2550, y: 290, range: 300 },
      { type: "crawler", x: 3300, y: G, range: 280 },
      { type: "drone", x: 3500, y: 210, range: 220 },
      { type: "crawler", x: 4150, y: G, range: 250 },
      { type: "crawler", x: 4550, y: G, range: 200 },
    ],
    spikes: [
      [1200, 50],
      [2060, 60],
      [3620, 60],
      [4450, 70],
    ],
    vault: { x: 2030, y: 260 },
    goalX: 4820,
    beacon: true,
    enemySpeed: 120,
    parTime: 90,
  },
]
