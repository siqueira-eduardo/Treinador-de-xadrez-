// Análise de partidas com o Stockfish: avaliação de cada posição, melhor lance,
// e classificação dos seus lances (imprecisão, erro, capivarada).
import { Chess, moveAccuracy, uciLineToSan, winPercent, type Color } from './chess'
import { engine, lineToCp } from './engine'

export type MoveClass = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

export type AnalyzedPly = {
  ply: number
  moveNumber: number
  color: Color
  san: string
  uci: string
  fenBefore: string
  fenAfter: string
  /** Avaliação (ponto de vista das brancas) antes e depois do lance */
  evalBefore: number
  evalAfter: number
  bestUci: string | null
  bestSan: string | null
  bestLine: string[]
  winDrop: number
  accuracy: number
  cls: MoveClass
}

export type GameAnalysis = {
  plies: AnalyzedPly[]
  startFen: string
  accuracy: { w: number; b: number }
  counts: Record<Color, Record<'inaccuracy' | 'mistake' | 'blunder', number>>
  headers: Record<string, string>
}

export const CLASS_LABEL: Record<MoveClass, string> = {
  best: 'Melhor lance',
  good: 'Bom',
  inaccuracy: 'Imprecisão',
  mistake: 'Erro',
  blunder: 'Capivarada',
}

export const CLASS_SYMBOL: Record<MoveClass, string> = {
  best: '★',
  good: '',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
}

export function parseGame(pgn: string): { game: Chess; headers: Record<string, string> } {
  const game = new Chess()
  game.loadPgn(pgn)
  const headers = game.getHeaders() as Record<string, string>
  return { game, headers }
}

type Options = {
  depth?: number
  tag?: string
  onProgress?: (done: number, total: number) => void
}

async function evaluate(fen: string, depth: number, tag: string): Promise<{ cp: number; best: string | null; pv: string[] }> {
  const g = new Chess(fen)
  if (g.isCheckmate()) return { cp: g.turn() === 'w' ? -10000 : 10000, best: null, pv: [] }
  if (g.isDraw() || g.isStalemate()) return { cp: 0, best: null, pv: [] }
  const r = await engine.search(fen, { depth, movetime: 4000, tag })
  const line = r.lines[0]
  const stmCp = line ? lineToCp(line) : 0
  const cp = g.turn() === 'w' ? stmCp : -stmCp
  return { cp, best: r.bestMove, pv: line?.pv ?? (r.bestMove ? [r.bestMove] : []) }
}

export async function analyzeGame(pgn: string, opts: Options = {}): Promise<GameAnalysis> {
  const depth = opts.depth ?? 12
  const tag = opts.tag ?? 'analysis'
  const { game, headers } = parseGame(pgn)
  const history = game.history({ verbose: true })
  const startFen = history.length ? history[0].before : game.fen()
  const fens = [startFen, ...history.map((m) => m.after)]

  const evals: { cp: number; best: string | null; pv: string[] }[] = []
  for (let i = 0; i < fens.length; i++) {
    evals.push(await evaluate(fens[i], depth, tag))
    opts.onProgress?.(i + 1, fens.length)
  }

  const plies: AnalyzedPly[] = history.map((m, i) => {
    const color = m.color as Color
    const sign = color === 'w' ? 1 : -1
    const before = evals[i].cp
    const after = evals[i + 1].cp
    const winBefore = winPercent(sign * before)
    const winAfter = winPercent(sign * after)
    const drop = Math.max(0, winBefore - winAfter)
    const uci = m.from + m.to + (m.promotion ?? '')
    const bestUci = evals[i].best
    const bestLine = uciLineToSan(fens[i], evals[i].pv, 6)
    let cls: MoveClass
    if (bestUci && bestUci === uci) cls = 'best'
    else if (drop >= 30) cls = 'blunder'
    else if (drop >= 20) cls = 'mistake'
    else if (drop >= 10) cls = 'inaccuracy'
    else cls = 'good'
    return {
      ply: i,
      moveNumber: Math.floor(i / 2) + 1,
      color,
      san: m.san,
      uci,
      fenBefore: fens[i],
      fenAfter: fens[i + 1],
      evalBefore: before,
      evalAfter: after,
      bestUci,
      bestSan: bestLine[0] ?? null,
      bestLine,
      winDrop: drop,
      accuracy: moveAccuracy(drop),
      cls,
    }
  })

  const acc = (c: Color) => {
    const xs = plies.filter((p) => p.color === c)
    if (!xs.length) return 0
    return Math.round((xs.reduce((a, p) => a + p.accuracy, 0) / xs.length) * 10) / 10
  }
  const count = (c: Color) => ({
    inaccuracy: plies.filter((p) => p.color === c && p.cls === 'inaccuracy').length,
    mistake: plies.filter((p) => p.color === c && p.cls === 'mistake').length,
    blunder: plies.filter((p) => p.color === c && p.cls === 'blunder').length,
  })

  return {
    plies,
    startFen,
    accuracy: { w: acc('w'), b: acc('b') },
    counts: { w: count('w'), b: count('b') },
    headers,
  }
}

/** Explicação curta (pt-BR) de por que o lance foi ruim. */
export function explainPly(p: AnalyzedPly): string {
  if (p.cls === 'best') return 'Você encontrou o melhor lance.'
  if (p.cls === 'good') return 'Lance razoável.'
  const sign = p.color === 'w' ? 1 : -1
  const before = sign * p.evalBefore
  const after = sign * p.evalAfter
  const parts: string[] = []
  if (after <= -9000) parts.push('Este lance permite um xeque-mate.')
  else if (before >= 9000 && after < 9000) parts.push('Você tinha um mate forçado e deixou escapar.')
  else if (before - after >= 250) parts.push('Este lance perde material ou permite uma tática.')
  else if (before > 150 && after < 100) parts.push('Você jogou fora uma posição vencedora.')
  else parts.push('Havia um lance claramente melhor.')
  if (p.bestSan) parts.push(`Melhor era ${p.bestSan}.`)
  return parts.join(' ')
}
