// Raio-X: resumo de cada partida analisada (erros por fase, peça usada no erro, vantagens desperdiçadas).
// Guardado no estado (e sincronizado) para somar as partidas e mostrar tendências.
import type { GameAnalysis } from './analysis'
import type { Color } from './chess'

export type Phase = 'o' | 'm' | 'e'
export const PHASE_NAME: Record<Phase, string> = { o: 'Abertura', m: 'Meio-jogo', e: 'Final' }
export const PIECE_NAME: Record<string, string> = { p: 'Peão', n: 'Cavalo', b: 'Bispo', r: 'Torre', q: 'Dama', k: 'Rei' }

export type GameInsight = {
  id: string
  /** quando foi analisada (AAAA-MM-DD) */
  date: string
  color: Color
  result: 'win' | 'loss' | 'draw' | '?'
  /** sua precisão (0–100) */
  acc: number
  opening: string | null
  /** seus lances por fase */
  moves: Record<Phase, number>
  /** seus erros + capivaradas por fase */
  errors: Record<Phase, number>
  /** só as capivaradas, por fase */
  blunders: Record<Phase, number>
  /** peça movida nos seus erros e capivaradas */
  pieces: Record<string, number>
  /** chances perdidas (havia tática e você não viu) */
  misses: number
  /** sua maior vantagem numa partida que você não venceu (para treinar a conversão) */
  wasted: { fen: string; cp: number; move: number } | null
}

const VALUES: Record<string, number> = { n: 3, b: 3, r: 5, q: 9 }

/** Abertura até o lance 10; final quando sobra pouco material (sem contar peões e reis). */
export function phaseOf(fen: string, moveNumber: number): Phase {
  let mat = 0
  for (const ch of fen.split(' ')[0]) mat += VALUES[ch.toLowerCase()] ?? 0
  if (mat <= 26) return 'e'
  return moveNumber <= 10 ? 'o' : 'm'
}

/** Identificador estável da partida (pelos lances). */
export function gameId(pgn: string): string {
  const body = pgn.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()
  let h = 5381
  for (let i = 0; i < body.length; i++) h = ((h << 5) + h + body.charCodeAt(i)) | 0
  return 'a' + (h >>> 0).toString(36) + body.length.toString(36)
}

export function buildInsight(a: GameAnalysis, color: Color, id: string, date: string): GameInsight {
  const zero = (): Record<Phase, number> => ({ o: 0, m: 0, e: 0 })
  const moves = zero()
  const errors = zero()
  const blunders = zero()
  const pieces: Record<string, number> = {}
  let misses = 0
  let wasted: GameInsight['wasted'] = null
  const sign = color === 'w' ? 1 : -1
  const res = a.headers.Result
  const result: GameInsight['result'] = res === '1/2-1/2' ? 'draw' : res === '1-0' ? (color === 'w' ? 'win' : 'loss') : res === '0-1' ? (color === 'b' ? 'win' : 'loss') : '?'
  for (const p of a.plies) {
    if (p.color !== color) continue
    const ph = phaseOf(p.fenBefore, p.moveNumber)
    moves[ph] += 1
    if (p.cls === 'mistake' || p.cls === 'blunder') {
      errors[ph] += 1
      if (p.cls === 'blunder') blunders[ph] += 1
      const piece = pieceAt(p.fenBefore, p.uci.slice(0, 2))
      if (piece) pieces[piece] = (pieces[piece] ?? 0) + 1
    }
    if (p.cls === 'miss') misses += 1
    const mine = sign * p.evalBefore
    if (result !== 'win' && mine >= 300 && mine < 9000 && (!wasted || mine > wasted.cp)) wasted = { fen: p.fenBefore, cp: mine, move: p.moveNumber }
  }
  return { id, date, color, result, acc: Math.round(a.accuracy[color]), opening: a.opening, moves, errors, blunders, pieces, misses, wasted }
}

function pieceAt(fen: string, sq: string): string | null {
  const rows = fen.split(' ')[0].split('/')
  const r = rows[8 - Number(sq[1])]
  if (!r) return null
  let file = 0
  const want = sq.charCodeAt(0) - 97
  for (const ch of r) {
    if (/\d/.test(ch)) file += Number(ch)
    else {
      if (file === want) return ch.toLowerCase()
      file += 1
    }
  }
  return null
}

export type InsightTotals = {
  games: number
  acc: number
  wins: number
  draws: number
  losses: number
  moves: Record<Phase, number>
  errors: Record<Phase, number>
  blunders: Record<Phase, number>
  /** erros a cada 10 lances, por fase */
  rate: Record<Phase, number>
  pieces: [string, number][]
  misses: number
  wasted: GameInsight[]
  worst: Phase | null
}

export function totals(list: GameInsight[]): InsightTotals {
  const z = (): Record<Phase, number> => ({ o: 0, m: 0, e: 0 })
  const t: InsightTotals = { games: list.length, acc: 0, wins: 0, draws: 0, losses: 0, moves: z(), errors: z(), blunders: z(), rate: z(), pieces: [], misses: 0, wasted: [], worst: null }
  const pieces: Record<string, number> = {}
  for (const g of list) {
    t.acc += g.acc
    if (g.result === 'win') t.wins++
    else if (g.result === 'draw') t.draws++
    else if (g.result === 'loss') t.losses++
    for (const ph of ['o', 'm', 'e'] as Phase[]) {
      t.moves[ph] += g.moves[ph]
      t.errors[ph] += g.errors[ph]
      t.blunders[ph] += g.blunders[ph]
    }
    for (const [k, v] of Object.entries(g.pieces)) pieces[k] = (pieces[k] ?? 0) + v
    t.misses += g.misses
    if (g.wasted) t.wasted.push(g)
  }
  t.acc = list.length ? Math.round(t.acc / list.length) : 0
  let worstRate = -1
  for (const ph of ['o', 'm', 'e'] as Phase[]) {
    t.rate[ph] = t.moves[ph] ? Math.round((t.errors[ph] / t.moves[ph]) * 100) / 10 : 0
    // só conta a fase se houve lances suficientes para comparar
    if (t.moves[ph] >= 8 && t.rate[ph] > worstRate) {
      worstRate = t.rate[ph]
      t.worst = ph
    }
  }
  if (worstRate <= 0) t.worst = null
  t.pieces = Object.entries(pieces).sort((a, b) => b[1] - a[1])
  return t
}
