// Análise de partidas com o Stockfish: avaliação de cada posição, melhor lance,
// e classificação dos seus lances (imprecisão, erro, capivarada).
import { Chess, moveAccuracy, uciLineToSan, winPercent, type Color } from './chess'
import { engine, lineToCp } from './engine'
import { openingInfo } from '../data/eco'
import { OPENINGS } from '../data/openings'

export type MoveClass =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'forced'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder'

/** ordem em que as classes aparecem no resumo */
export const CLASS_ORDER: MoveClass[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder']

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
  /** melhor resposta do adversário depois deste lance (SAN) */
  replyLine: string[]
  winDrop: number
  accuracy: number
  cls: MoveClass
  /** peça que o lance deixou para ser ganha, se houver (ex.: "cavalo em f3") */
  hanging?: string
}

export type GameAnalysis = {
  plies: AnalyzedPly[]
  startFen: string
  accuracy: { w: number; b: number }
  counts: Record<Color, Record<MoveClass, number>>
  opening: string | null
  headers: Record<string, string>
}

export const CLASS_LABEL: Record<MoveClass, string> = {
  brilliant: 'Brilhante',
  great: 'Ótimo lance',
  best: 'Melhor lance',
  excellent: 'Excelente',
  good: 'Bom',
  book: 'Livro',
  forced: 'Forçado',
  inaccuracy: 'Imprecisão',
  mistake: 'Erro',
  miss: 'Chance perdida',
  blunder: 'Capivarada',
}

/** frase "X é um(a) ..." */
export const CLASS_PHRASE: Record<MoveClass, string> = {
  brilliant: 'é brilhante!!',
  great: 'é um ótimo lance!',
  best: 'é o melhor lance',
  excellent: 'é excelente',
  good: 'é bom',
  book: 'é lance de livro',
  forced: 'é forçado',
  inaccuracy: 'é uma imprecisão',
  mistake: 'é um erro',
  miss: 'é uma chance perdida',
  blunder: 'é uma capivarada',
}

export const CLASS_SYMBOL: Record<MoveClass, string> = {
  brilliant: '!!',
  great: '!',
  best: '★',
  excellent: '✓',
  good: '✓',
  book: '📖',
  forced: '□',
  inaccuracy: '?!',
  mistake: '?',
  miss: '✕',
  blunder: '??',
}

export const KEY_CLASSES: MoveClass[] = ['brilliant', 'great', 'miss', 'mistake', 'blunder']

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

type Eval = { cp: number; cp2: number | null; best: string | null; pv: string[] }

async function evaluate(fen: string, depth: number, tag: string, fresh: boolean): Promise<Eval> {
  const g = new Chess(fen)
  if (g.isCheckmate()) return { cp: g.turn() === 'w' ? -10000 : 10000, cp2: null, best: null, pv: [] }
  if (g.isDraw() || g.isStalemate()) return { cp: 0, cp2: null, best: null, pv: [] }
  const r = await engine.search(fen, { depth, movetime: 4000, multipv: 2, tag, fresh })
  const sorted = [...r.lines].sort((a, b) => a.multipv - b.multipv)
  const line = sorted[0]
  const sign = g.turn() === 'w' ? 1 : -1
  const cp = line ? sign * lineToCp(line) : 0
  const cp2 = sorted[1] ? sign * lineToCp(sorted[1]) : null
  return { cp, cp2, best: r.bestMove, pv: line?.pv ?? (r.bestMove ? [r.bestMove] : []) }
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const PIECE_NAME: Record<string, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' }

/**
 * Quanto material o adversário consegue ganhar logo em seguida (troca simples):
 * para cada captura possível, valor capturado menos o valor do capturador se houver recaptura.
 */
function materialAtRisk(fenAfter: string): { value: number; piece?: string; square?: string } {
  let g: Chess
  try {
    g = new Chess(fenAfter)
  } catch {
    return { value: 0 }
  }
  let best = { value: 0 } as { value: number; piece?: string; square?: string }
  for (const m of g.moves({ verbose: true })) {
    if (!m.captured) continue
    const gain = VALUE[m.captured]
    const g2 = new Chess(fenAfter)
    g2.move(m)
    const recapture = g2.moves({ verbose: true }).some((r) => r.to === m.to && r.captured)
    const net = recapture ? gain - VALUE[m.piece] : gain
    if (net > best.value) best = { value: net, piece: m.captured, square: m.to }
  }
  return best
}

/** O que o adversário já poderia ganhar ANTES do lance (posição com a vez trocada). */
function riskBefore(fenBefore: string): number {
  const f = fenBefore.split(' ')
  if (new Chess(fenBefore).inCheck()) return 0
  f[1] = f[1] === 'w' ? 'b' : 'w'
  f[3] = '-'
  return materialAtRisk(f.join(' ')).value
}

export async function analyzeGame(pgn: string, opts: Options = {}): Promise<GameAnalysis> {
  const depth = opts.depth ?? 12
  const tag = opts.tag ?? 'analysis'
  const { game, headers } = parseGame(pgn)
  const history = game.history({ verbose: true })
  const startFen = history.length ? history[0].before : game.fen()
  const fens = [startFen, ...history.map((m) => m.after)]

  const evals: Eval[] = []
  for (let i = 0; i < fens.length; i++) {
    // começa com a memória do motor limpa: a mesma partida dá sempre a mesma nota
    evals.push(await evaluate(fens[i], depth, tag, i === 0))
    opts.onProgress?.(i + 1, fens.length)
  }

  const standardStart = startFen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w')
  const book = standardStart ? openingInfo(
        history.map((m) => m.san),
        // armadilhas não são teoria: só as linhas de repertório contam como livro
        OPENINGS.filter((o) => o.group !== 'armadilhas').map((o) => o.moves),
      ) : { bookPlies: 0, name: null }

  const plies: AnalyzedPly[] = []
  let inBook = true
  history.forEach((m, i) => {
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
    const replyLine = uciLineToSan(fens[i + 1], evals[i + 1].pv, 4)
    const isBest = !!bestUci && bestUci === uci
    const legal = new Chess(fens[i]).moves().length
    const risk = materialAtRisk(fens[i + 1])
    const captured = m.captured ? VALUE[m.captured] : 0
    // sacrifício = material que passou a ficar em jogo por causa deste lance
    const sacrifice = risk.value - captured - (risk.value - captured >= 2 ? riskBefore(fens[i]) : 0)
    const prev = plies[i - 1]
    const walksIntoMate = sign * after <= -9000 && sign * before > -9000

    let cls: MoveClass
    if (legal === 1) cls = 'forced'
    else if (inBook && i < book.bookPlies && drop < 10) cls = 'book'
    else if (walksIntoMate) cls = 'blunder'
    else if ((isBest || drop <= 2) && sacrifice >= 2 && winAfter >= 45 && (winBefore <= 97 || (isBest && sign * after >= 9000))) cls = 'brilliant'
    else if (
      isBest &&
      evals[i].cp2 !== null &&
      winPercent(sign * before) - winPercent(sign * evals[i].cp2) >= 20 &&
      winBefore >= 5 &&
      winBefore <= 95 &&
      !new Chess(fens[i]).inCheck() &&
      !(prev && history[i - 1].captured && m.to === history[i - 1].to)
    )
      cls = 'great'
    else if (isBest) cls = 'best'
    else if (drop < 2) cls = 'excellent'
    else if (drop < 5) cls = 'good'
    else if (prev && (prev.cls === 'mistake' || prev.cls === 'blunder' || prev.cls === 'miss') && drop >= 10 && winAfter >= 30 && winBefore >= 60) cls = 'miss'
    else if (drop < 10) cls = 'inaccuracy'
    else if (drop < 20) cls = 'mistake'
    else cls = 'blunder'

    // saiu da teoria uma vez, não volta mais a ser "livro"
    if (cls !== 'book' && cls !== 'forced') inBook = false
    const bad = cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder' || cls === 'miss'
    plies.push({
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
      replyLine,
      winDrop: drop,
      accuracy: moveAccuracy(drop),
      cls,
      hanging: bad && risk.value - captured >= 2 && risk.piece && risk.square ? `${PIECE_NAME[risk.piece]} em ${risk.square}` : undefined,
    })
  })

  const acc = (c: Color) => {
    const xs = plies.filter((p) => p.color === c)
    if (!xs.length) return 0
    return Math.round((xs.reduce((a, p) => a + p.accuracy, 0) / xs.length) * 10) / 10
  }
  const count = (c: Color) => {
    const r = Object.fromEntries([...CLASS_ORDER, 'forced'].map((k) => [k, 0])) as Record<MoveClass, number>
    for (const p of plies) if (p.color === c) r[p.cls]++
    return r
  }

  return {
    plies,
    startFen,
    accuracy: { w: acc('w'), b: acc('b') },
    counts: { w: count('w'), b: count('b') },
    opening: book.name,
    headers,
  }
}

/** Explicação curta (pt-BR) do lance, no estilo de um treinador. */
export function explainPly(p: AnalyzedPly): string {
  const sign = p.color === 'w' ? 1 : -1
  const before = sign * p.evalBefore
  const after = sign * p.evalAfter
  const reply = p.replyLine[0]
  switch (p.cls) {
    case 'brilliant':
      return 'Sacrifício que funciona: você entrega material e a posição continua ótima. É o tipo de lance que decide partidas.'
    case 'great':
      return 'Único lance bom nesta posição: as outras opções pioravam muito o seu jogo.'
    case 'best':
      return 'Exatamente o lance que o motor escolheria.'
    case 'excellent':
      return 'Quase tão bom quanto o melhor lance.' + (p.bestSan ? ` O motor preferia ${p.bestSan}.` : '')
    case 'good':
      return 'Lance sólido, mas havia algo um pouco melhor' + (p.bestSan ? `: ${p.bestSan}.` : '.')
    case 'book':
      return 'Lance conhecido da teoria de aberturas.'
    case 'forced':
      return 'Era o único lance possível.'
  }
  const parts: string[] = []
  if (after <= -9000) parts.push('Este lance permite xeque-mate' + (reply ? ` (começando com ${reply}).` : '.'))
  else if (before >= 9000 && after < 9000) parts.push('Você tinha um mate forçado e deixou escapar.')
  else if (p.cls === 'miss') parts.push('O adversário tinha errado e você não aproveitou.')
  else if (p.hanging) parts.push(`Deixa o ${p.hanging} para ser ganho` + (reply ? ` (o adversário responde ${reply}).` : '.'))
  else if (before - after >= 250 && reply) parts.push(`Perde material ou permite uma tática: o adversário responde ${reply}.`)
  else if (before > 150 && after < 100) parts.push('Você jogou fora uma posição vencedora.')
  else parts.push('Havia um lance claramente melhor.')
  if (p.bestSan) parts.push(`Melhor era ${p.bestSan}.`)
  return parts.join(' ')
}
