// Posições para jogar contra o motor: mini partidas (a partir de puzzles do tema) e converter vantagem.
import { Chess, tryMove } from './chess'
import type { Puzzle } from './puzzles'

const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

/** Saldo de material do ponto de vista de `color` (peão 1, peça 3, torre 5, dama 9). */
export function material(fen: string, color: 'w' | 'b'): number {
  let d = 0
  for (const ch of fen.split(' ')[0]) {
    const v = VAL[ch.toLowerCase()]
    if (!v) continue
    d += ch === ch.toUpperCase() ? v : -v
  }
  return color === 'w' ? d : -d
}

export type MiniSpec = { fen: string; goal: { kind: 'mate'; moves: number } | { kind: 'material'; moves: number; target: number } }

/** Mini partida: a posição do puzzle (depois do erro do adversário), jogada livremente contra o motor. */
export function miniFromPuzzle(p: Puzzle): MiniSpec | null {
  const g = new Chess(p.fen)
  if (!tryMove(g, p.moves[0])) return null
  const start = g.fen()
  const me = g.turn()
  const mine = Math.ceil((p.moves.length - 1) / 2)
  if (p.themes.some((t) => t.startsWith('mate'))) return { fen: start, goal: { kind: 'mate', moves: mine + 1 } }
  const after = new Chess(start)
  for (const u of p.moves.slice(1)) tryMove(after, u)
  const swing = material(after.fen(), me) - material(start, me)
  if (swing < 1) return null
  return { fen: start, goal: { kind: 'material', moves: mine + 2, target: Math.min(3, swing) } }
}

/** Converter: puzzles sem mate, curtos (a solução ganha material; você termina ganhando). */
export function convertCandidates(all: Puzzle[]): Puzzle[] {
  return all.filter((p) => !p.themes.some((t) => t.startsWith('mate')) && p.moves.length >= 2 && p.moves.length <= 6 && p.rating >= 700)
}

/** Quanto material o resolvedor ganha com a solução inteira. */
export function solutionGain(p: Puzzle): number {
  const g = new Chess(p.fen)
  if (!tryMove(g, p.moves[0])) return 0
  const me = g.turn()
  const start = material(g.fen(), me)
  for (const u of p.moves.slice(1)) if (!tryMove(g, u)) return 0
  return material(g.fen(), me) - start
}

/** Fim da solução (o adversário vai jogar). */
export function puzzleEnd(p: Puzzle): { fen: string; me: 'w' | 'b' } | null {
  const g = new Chess(p.fen)
  for (const u of p.moves) if (!tryMove(g, u)) return null
  if (g.isGameOver()) return null
  return { fen: g.fen(), me: g.turn() === 'w' ? 'b' : 'w' }
}
