// Rating, escolha de puzzles e as posições de jogo (mini partidas e "Converter").
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { THEMES, TRAINING_THEMES } from '../../src/data/themes'
import { Chess, tryMove } from '../../src/lib/chess'
import { convertCandidates, material, miniFromPuzzle, puzzleEnd, solutionGain } from '../../src/lib/playSources'
import { recordPuzzle } from '../../src/lib/puzzleRecord'
import { eloUpdate, pickPuzzle, type Puzzle } from '../../src/lib/puzzles'
import { emptyState } from '../../src/lib/store'

const rows = JSON.parse(readFileSync('public/puzzles.json', 'utf8')) as [string, string, string, number, string][]
const ALL: Puzzle[] = rows.map(([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(' '), rating, themes: themes ? themes.split(' ') : [] }))

test('banco de puzzles: ids únicos e todas as soluções são lances legais', () => {
  expect(ALL.length).toBeGreaterThan(1000)
  expect(new Set(ALL.map((p) => p.id)).size).toBe(ALL.length)
  const bad: string[] = []
  for (const p of ALL) {
    const g = new Chess(p.fen)
    // o adversário joga primeiro e você dá o último lance: número par de lances
    if (p.moves.length < 2 || p.moves.length % 2) bad.push(`${p.id}: ${p.moves.length} lances`)
    for (const u of p.moves) if (!tryMove(g, u)) { bad.push(`${p.id}: ${u} ilegal`); break }
    if (p.themes.includes('mate') && !g.isCheckmate()) bad.push(`${p.id}: tema mate sem xeque-mate`)
  }
  expect(bad).toEqual([])
})

test('todo tema de treino tem nome e puzzles suficientes', () => {
  for (const t of TRAINING_THEMES) {
    expect(THEMES[t]?.name, t).toBeTruthy()
    expect(ALL.filter((p) => p.themes.includes(t)).length, t).toBeGreaterThanOrEqual(20)
  }
})

test('escolhe puzzle perto do rating, do tema pedido e ainda não visto', () => {
  for (let i = 0; i < 50; i++) {
    const p = pickPuzzle(ALL, 1100)!
    expect(Math.abs(p.rating - 1100)).toBeLessThanOrEqual(100)
    expect(pickPuzzle(ALL, 1100, { theme: 'fork' })!.themes).toContain('fork')
  }
  const few = ALL.slice(0, 6)
  const seen = new Set(few.slice(0, 5).map((p) => p.id))
  expect(pickPuzzle(few, few[5].rating, { seen, spread: 1 })!.id).toBe(few[5].id)
  expect(pickPuzzle([], 1000)).toBeNull()
})

test('rating de puzzles: acerto sobe, erro desce, e muda menos com o tempo', () => {
  expect(eloUpdate(1000, 1000, true, 0)).toBe(1024)
  expect(eloUpdate(1000, 1000, false, 0)).toBe(976)
  expect(eloUpdate(1000, 1000, true, 100)).toBe(1010)
  expect(eloUpdate(1000, 1600, true, 100)).toBeGreaterThan(eloUpdate(1000, 1000, true, 100))
  expect(eloUpdate(100, 100, false, 0)).toBe(100)
})

test('registrar um puzzle: acerto soma, erro entra na revisão uma vez só', () => {
  const s = emptyState()
  const p = ALL[0]
  expect(recordPuzzle(s, p, true)).toBeGreaterThan(0)
  expect(s.puzzle).toMatchObject({ attempts: 1, solved: 1, streak: 1, bestStreak: 1 })
  expect(s.review).toEqual([])
  expect(recordPuzzle(s, p, false)).toBeLessThan(0)
  recordPuzzle(s, p, false)
  expect(s.puzzle).toMatchObject({ attempts: 3, solved: 1, streak: 0, bestStreak: 1 })
  expect(s.review.map((c) => c.id)).toEqual(['p:' + p.id])
  expect(Object.values(s.daily)[0]).toMatchObject({ puzzles: 3, puzzlesOk: 1 })
  expect(s.puzzle.seen).toEqual([p.id])
})

test('material: peão 1, peça 3, torre 5, dama 9', () => {
  expect(material('4k3/8/8/8/8/8/4P3/RN2K3 w - - 0 1', 'w')).toBe(9)
  expect(material('q3k3/8/8/8/8/8/8/4K3 w - - 0 1', 'w')).toBe(-9)
  expect(material('q3k3/8/8/8/8/8/8/4K3 w - - 0 1', 'b')).toBe(9)
})

test('mini partida: a meta sempre cabe nos lances dados', () => {
  let mate = 0
  let mat = 0
  for (const p of ALL.slice(0, 1500)) {
    const spec = miniFromPuzzle(p)
    if (!spec) continue
    const mine = p.moves.length / 2
    expect(spec.goal.moves).toBeGreaterThan(mine)
    const start = new Chess(p.fen)
    tryMove(start, p.moves[0])
    expect(spec.fen).toBe(start.fen())
    if (spec.goal.kind === 'mate') mate++
    else {
      mat++
      expect(spec.goal.target).toBeGreaterThanOrEqual(1)
      expect(solutionGain(p)).toBeGreaterThanOrEqual(spec.goal.target)
    }
  }
  expect(mate).toBeGreaterThan(50)
  expect(mat).toBeGreaterThan(50)
})

test('Converter: há posições de sobra em que você termina com pelo menos uma peça a mais', () => {
  const good = convertCandidates(ALL).filter((p) => solutionGain(p) >= 3)
  expect(good.length).toBeGreaterThan(200)
  for (const p of good.slice(0, 200)) {
    const end = puzzleEnd(p)
    if (end) expect(new Chess(end.fen).turn()).not.toBe(end.me) // o adversário joga primeiro
  }
})
