import { expect, test } from '@playwright/test'
import type { GameAnalysis } from '../../src/lib/analysis'
import { buildInsight, gameId, phaseOf, totals, type GameInsight } from '../../src/lib/insights'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

test('fase da partida: abertura até o lance 10, final quando sobra pouco material', () => {
  expect(phaseOf(START, 5)).toBe('o')
  expect(phaseOf(START, 11)).toBe('m')
  expect(phaseOf('4k3/8/8/8/8/8/4P3/4K2R w - - 0 1', 5)).toBe('e')
})

test('a mesma partida tem o mesmo código, mesmo com outro cabeçalho ou espaços', () => {
  const a = gameId('[White "X"]\n\n1. e4 e5 2. Nf3 Nc6 1-0')
  expect(gameId('[White "Y"]\n[Date "?"]\n\n1. e4 e5\n2. Nf3   Nc6 1-0')).toBe(a)
  expect(gameId('1. e4 e5 2. Nf3 Nf6 1-0')).not.toBe(a)
})

type Ply = { color: 'w' | 'b'; moveNumber: number; fenBefore: string; uci: string; cls: string; evalBefore: number }
const analysis = (result: string, plies: Ply[]) => ({ headers: { Result: result }, plies, accuracy: { w: 71.6, b: 88.2 }, opening: 'Italiana' }) as unknown as GameAnalysis

test('resumo da partida: conta só os seus erros, com a peça e a fase', () => {
  const a = analysis('0-1', [
    { color: 'w', moveNumber: 1, fenBefore: START, uci: 'e2e4', cls: 'book', evalBefore: 20 },
    { color: 'b', moveNumber: 1, fenBefore: START, uci: 'e7e5', cls: 'blunder', evalBefore: 20 },
    { color: 'w', moveNumber: 2, fenBefore: START, uci: 'g1f3', cls: 'mistake', evalBefore: 350 },
    { color: 'w', moveNumber: 12, fenBefore: START, uci: 'd1h5', cls: 'blunder', evalBefore: 500 },
    { color: 'w', moveNumber: 13, fenBefore: START, uci: 'a2a3', cls: 'miss', evalBefore: -100 },
  ])
  expect(buildInsight(a, 'w', 'id1', '2026-12-20')).toEqual({
    id: 'id1',
    date: '2026-12-20',
    color: 'w',
    result: 'loss',
    acc: 72,
    opening: 'Italiana',
    moves: { o: 2, m: 2, e: 0 },
    errors: { o: 1, m: 1, e: 0 },
    blunders: { o: 0, m: 1, e: 0 },
    pieces: { n: 1, q: 1 },
    misses: 1,
    wasted: { fen: START, cp: 500, move: 12 }, // a maior vantagem que escapou
  })
})

test('vantagem de quem joga de pretas é lida do lado das pretas, e vitória não conta como desperdício', () => {
  const plies: Ply[] = [{ color: 'b', moveNumber: 20, fenBefore: START, uci: 'e7e5', cls: 'best', evalBefore: -420 }]
  expect(buildInsight(analysis('1/2-1/2', plies), 'b', 'x', '2026-12-20')).toMatchObject({ result: 'draw', wasted: { cp: 420 } })
  expect(buildInsight(analysis('0-1', plies), 'b', 'x', '2026-12-20')).toMatchObject({ result: 'win', wasted: null })
})

test('soma das partidas: médias, taxa por fase e fase mais fraca', () => {
  const g = (p: Partial<GameInsight>): GameInsight => ({
    id: 'g', date: '2026-12-20', color: 'w', result: 'win', acc: 80, opening: null,
    moves: { o: 10, m: 20, e: 4 }, errors: { o: 1, m: 4, e: 4 }, blunders: { o: 0, m: 1, e: 0 }, pieces: { q: 2, n: 1 }, misses: 0, wasted: null, ...p,
  })
  const t = totals([g({}), g({ result: 'loss', acc: 61, moves: { o: 10, m: 20, e: 2 }, pieces: { n: 3 } })])
  expect(t).toMatchObject({ games: 2, wins: 1, losses: 1, draws: 0, acc: 71 })
  expect(t.rate).toEqual({ o: 1, m: 2, e: 13.3 })
  expect(t.worst).toBe('m') // o final teve só 6 lances: pouco para comparar
  expect(t.pieces).toEqual([['n', 4], ['q', 2]])
  expect(totals([]).worst).toBeNull()
})
