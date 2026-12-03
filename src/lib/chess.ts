import { Chess, type Move, type Square } from 'chess.js'

export type Color = 'w' | 'b'

export function uciToMove(uci: string): { from: Square; to: Square; promotion?: string } {
  return {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: uci.length > 4 ? uci[4] : undefined,
  }
}

export function moveToUci(m: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return m.from + m.to + (m.promotion ?? '')
}

/** Tenta jogar um lance UCI; retorna o Move ou null se ilegal. */
export function tryMove(game: Chess, uci: string): Move | null {
  try {
    return game.move(uciToMove(uci))
  } catch {
    return null
  }
}

/** Converte uma sequência UCI em SAN a partir de uma FEN. */
export function uciLineToSan(fen: string, ucis: string[], max = 99): string[] {
  const g = new Chess(fen)
  const out: string[] = []
  for (const u of ucis.slice(0, max)) {
    const m = tryMove(g, u)
    if (!m) break
    out.push(m.san)
  }
  return out
}

/** Formata uma linha SAN com numeração de lances. */
export function formatLine(fen: string, sans: string[]): string {
  const parts = fen.split(' ')
  let moveNo = Number(parts[5] || 1)
  let white = parts[1] === 'w'
  const out: string[] = []
  sans.forEach((s, i) => {
    if (white) out.push(`${moveNo}.${s}`)
    else out.push(i === 0 ? `${moveNo}...${s}` : s)
    if (!white) moveNo++
    white = !white
  })
  return out.join(' ')
}

/** Probabilidade de vitória (0–100) a partir de centipeões (fórmula do Lichess). */
export function winPercent(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1)
}

/** Precisão do lance (0–100) a partir da queda de probabilidade de vitória. */
export function moveAccuracy(winDrop: number): number {
  const a = 103.1668 * Math.exp(-0.04354 * Math.max(0, winDrop)) - 3.1669
  return Math.max(0, Math.min(100, a))
}

export function formatEval(cp: number): string {
  if (Math.abs(cp) >= 9000) {
    const n = Math.round((10000 - Math.abs(cp)) / 10)
    return (cp > 0 ? '+' : '-') + 'M' + Math.max(1, n)
  }
  const v = cp / 100
  return (v > 0 ? '+' : '') + v.toFixed(1)
}

/** Separa um texto com várias partidas PGN. */
export function splitPgns(text: string): string[] {
  const norm = text.replace(/\r\n/g, '\n').trim()
  if (!norm) return []
  const chunks = norm.split(/\n\s*\n(?=\[Event )/)
  return chunks.map((c) => c.trim()).filter(Boolean)
}

export function pgnHeader(pgn: string, key: string): string | undefined {
  const m = pgn.match(new RegExp(`\\[${key} "([^"]*)"\\]`))
  return m?.[1]
}

export function sideName(c: Color): string {
  return c === 'w' ? 'Brancas' : 'Pretas'
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + days)
  return todayKey(dt)
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export { Chess }
export type { Move, Square }
