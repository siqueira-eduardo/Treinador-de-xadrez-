// Juntar o progresso de dois aparelhos: nenhum treino pode sumir.
import { expect, test } from '@playwright/test'
import { mergeStates } from '../../src/lib/merge'
import { emptyDaily, emptyState, type GameRecord, type Profile, type ReviewCard, type State } from '../../src/lib/store'

const card = (id: string, due: string, box: number, addedAt = '2026-12-01'): ReviewCard => ({ id, kind: 'puzzle', fen: 'x', box, due, addedAt })
const profile = (name: string, rating: number): Profile => ({ name, rating, platform: 'chesscom', dailyMinutes: 30, goal: 1500, createdAt: '2026-01-01' })
const game = (ms: number, date: string): GameRecord => ({ id: ms.toString(36), date, level: 1, color: 'w', result: 'win', pgn: '', moves: 10 })

function pair(): [State, State] {
  const a = emptyState()
  const b = emptyState()
  a.updatedAt = 100
  b.updatedAt = 200
  a.profile = profile('A', 900)
  b.profile = profile('B', 950)
  a.review = [card('p:1', '2026-12-05', 2), card('p:2', '2026-12-04', 1), card('p:3', '2026-12-04', 1)]
  b.review = [card('p:1', '2026-12-10', 3), card('p:4', '2026-12-04', 0, '2026-12-03T10:00:00.000Z')]
  b.removed = { 'p:2': '2026-12-02T10:00:00.000Z', 'p:4': '2026-12-03T09:00:00.000Z' }
  a.games = [game(1000, '2026-12-01'), game(3000, '2026-12-03')]
  b.games = [game(2000, '2026-12-02')]
  a.puzzle = { ...a.puzzle, attempts: 10, rating: 1100, history: [{ id: 'x', ok: true, date: '2026-12-01', pr: 1, r: 1 }], seen: ['x'], themes: { fork: { a: 5, s: 3 } } }
  b.puzzle = { ...b.puzzle, attempts: 4, rating: 1050, history: [{ id: 'y', ok: true, date: '2026-12-02', pr: 1, r: 1 }], seen: ['y'], themes: { fork: { a: 2, s: 2 }, pin: { a: 1, s: 1 } } }
  a.daily = { '2026-12-03': { ...emptyDaily(), puzzles: 5, puzzlesOk: 3 } }
  b.daily = { '2026-12-03': { ...emptyDaily(), puzzles: 2, puzzlesOk: 2, games: 1 } }
  a.endgames = { k: { done: false, attempts: 3, bestMoves: 20 } }
  b.endgames = { k: { done: true, attempts: 1, bestMoves: 15 } }
  a.desafios = { corrida: { best: 9, plays: 3, ok: 20, total: 25, streak: 0, last: 4, lastAt: '2026-12-01' } }
  b.desafios = { corrida: { best: 7, plays: 5, ok: 30, total: 40, streak: 0, last: 7, lastAt: '2026-12-02' } }
  a.aulas = { garfo: { done: true, best: 3, total: 5, date: '2026-12-01' } }
  b.aulas = { garfo: { done: false, best: 4, total: 5, date: '2026-12-02' }, cravada: { done: true, best: 5, total: 5, date: '2026-12-02' } }
  return [a, b]
}

test('junta puzzles, partidas, dias, finais, aulas e desafios dos dois lados', () => {
  const m = mergeStates(...pair())
  expect(m.profile?.name).toBe('B')
  expect(m.puzzle).toMatchObject({ attempts: 10, rating: 1100, themes: { fork: { a: 5, s: 3 }, pin: { a: 1, s: 1 } } })
  expect(m.puzzle.history.map((h) => h.id)).toEqual(['y', 'x'])
  expect([...m.puzzle.seen].sort()).toEqual(['x', 'y'])
  expect(m.games.map((g) => parseInt(g.id, 36))).toEqual([3000, 2000, 1000])
  expect(m.daily['2026-12-03']).toMatchObject({ puzzles: 5, puzzlesOk: 3, games: 1 })
  expect(m.endgames.k).toEqual({ done: true, attempts: 3, bestMoves: 15 })
  expect(m.desafios.corrida).toMatchObject({ best: 9, plays: 5, last: 7 })
  expect(m.aulas).toMatchObject({ garfo: { done: true, best: 4 }, cravada: { done: true } })
})

test('revisão: vale a carta mais avançada, e carta dominada não volta', () => {
  const m = mergeStates(...pair())
  expect(m.review.map((c) => `${c.id}@${c.due}`).sort()).toEqual([
    'p:1@2026-12-10', // a versão mais avançada
    'p:3@2026-12-04',
    'p:4@2026-12-04', // errou de novo depois de dominar: volta
  ])
})

test('a ordem dos aparelhos não muda o resultado, e juntar de novo não muda nada', () => {
  const [a, b] = pair()
  const m = mergeStates(a, b)
  expect(mergeStates(b, a)).toEqual(m)
  expect(mergeStates(m, b)).toEqual(m)
  expect(mergeStates(b, m)).toEqual(m)
  expect(mergeStates(m, m)).toEqual(m)
})

test('"Apagar tudo" vence o que veio antes, mas não o treino feito depois', () => {
  const [a] = pair()
  const reset = emptyState()
  reset.updatedAt = reset.resetAt = 300
  expect(mergeStates(a, reset).profile).toBeNull()
  expect(mergeStates(a, reset).review).toEqual([])
  a.updatedAt = 400
  expect(mergeStates(a, reset).profile?.name).toBe('A')
})

test('Ciclos: fica o conjunto mais novo e, no mesmo conjunto, o mais avançado', () => {
  const [a, b] = pair()
  const base = { set: ['1', '2'], createdAt: '2026-12-01', cycle: 1, idx: 0, ok: 0, ms: 0, order: [0, 1], runs: [] }
  a.ciclos = { ...base, idx: 1 }
  b.ciclos = { ...base }
  expect(mergeStates(a, b).ciclos?.idx).toBe(1)
  b.ciclos = { ...base, createdAt: '2026-12-05' }
  expect(mergeStates(a, b).ciclos?.createdAt).toBe('2026-12-05')
  b.ciclos = null
  expect(mergeStates(a, b).ciclos?.idx).toBe(1)
})
