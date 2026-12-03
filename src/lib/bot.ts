// Adversários de força ajustável. Nos níveis baixos o bot escolhe entre os melhores
// lances com um pouco de aleatoriedade (como um humano), e às vezes erra feio.
import { Chess } from './chess'
import { engine, lineToCp } from './engine'

export type BotLevel = {
  level: number
  name: string
  approx: number
  depth: number
  multipv: number
  /** "Temperatura" em centipeões: quanto maior, mais aleatório */
  temp: number
  /** Chance de jogar um lance aleatório (erro grosseiro) */
  blunder: number
  skill: number
  movetime?: number
}

export const BOT_LEVELS: BotLevel[] = [
  { level: 1, name: 'Novato', approx: 500, depth: 4, multipv: 10, temp: 380, blunder: 0.15, skill: 0 },
  { level: 2, name: 'Iniciante', approx: 800, depth: 5, multipv: 8, temp: 200, blunder: 0.07, skill: 2 },
  { level: 3, name: 'Casual', approx: 1000, depth: 6, multipv: 6, temp: 120, blunder: 0.035, skill: 4 },
  { level: 4, name: 'Clube', approx: 1200, depth: 8, multipv: 5, temp: 70, blunder: 0.015, skill: 7 },
  { level: 5, name: 'Intermediário', approx: 1400, depth: 9, multipv: 4, temp: 42, blunder: 0.006, skill: 10 },
  { level: 6, name: 'Desafiante', approx: 1600, depth: 10, multipv: 3, temp: 25, blunder: 0, skill: 12 },
  { level: 7, name: 'Forte', approx: 1800, depth: 12, multipv: 2, temp: 12, blunder: 0, skill: 15 },
  { level: 8, name: 'Mestre', approx: 2200, depth: 14, multipv: 1, temp: 0, blunder: 0, skill: 20, movetime: 1500 },
]

export async function botMove(fen: string, lvl: BotLevel, tag = 'bot'): Promise<string | null> {
  const game = new Chess(fen)
  const legal = game.moves({ verbose: true })
  if (!legal.length) return null

  // Erro grosseiro ocasional (só nos níveis baixos)
  if (lvl.blunder > 0 && Math.random() < lvl.blunder) {
    const m = legal[Math.floor(Math.random() * legal.length)]
    return m.from + m.to + (m.promotion ?? '')
  }

  const res = await engine.search(fen, {
    depth: lvl.depth,
    multipv: Math.min(lvl.multipv, legal.length),
    skill: lvl.skill,
    movetime: lvl.movetime,
    tag,
  })
  if (lvl.temp <= 0 || res.lines.length <= 1) return res.bestMove ?? res.lines[0]?.pv[0] ?? null

  // Softmax sobre as avaliações: lances piores têm menos chance, mas podem sair.
  const cands = res.lines.filter((l) => l.pv.length)
  const scores = cands.map((l) => lineToCp(l))
  const max = Math.max(...scores)
  // A partir do nível 3, o bot sempre vê um mate em 1 a favor
  if (lvl.level >= 3) {
    const m1 = cands.find((l) => l.mate === 1)
    if (m1) return m1.pv[0]
  }
  const weights = scores.map((s) => Math.exp((s - max) / lvl.temp))
  const total = weights.reduce((a, b) => a + b, 0)
  let r = Math.random() * total
  for (let i = 0; i < cands.length; i++) {
    r -= weights[i]
    if (r <= 0) return cands[i].pv[0]
  }
  return cands[0].pv[0]
}

export function levelByNumber(n: number): BotLevel {
  return BOT_LEVELS.find((l) => l.level === n) ?? BOT_LEVELS[2]
}

/** Nível sugerido para começar, a partir do rating informado. */
export function suggestedLevel(rating: number): number {
  let best = BOT_LEVELS[0]
  for (const l of BOT_LEVELS) if (l.approx <= rating + 100) best = l
  return best.level
}
