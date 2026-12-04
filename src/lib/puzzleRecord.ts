// Registro de um puzzle (rating, temas, histórico, revisão) — usado em Táticas e na prática das Aulas.
import { addDays, todayKey } from './chess'
import { eloUpdate, type Puzzle } from './puzzles'
import { bumpDaily, type State } from './store'

/** Chame dentro de update(). Devolve quanto o rating de puzzles mudou. */
export function recordPuzzle(d: State, p: Puzzle, ok: boolean): number {
  const before = d.puzzle.rating
  d.puzzle.rating = eloUpdate(before, p.rating, ok, d.puzzle.attempts)
  d.puzzle.attempts += 1
  if (ok) {
    d.puzzle.solved += 1
    d.puzzle.streak += 1
    d.puzzle.bestStreak = Math.max(d.puzzle.bestStreak, d.puzzle.streak)
  } else d.puzzle.streak = 0
  for (const t of p.themes) {
    const st = d.puzzle.themes[t] ?? { a: 0, s: 0 }
    st.a += 1
    if (ok) st.s += 1
    d.puzzle.themes[t] = st
  }
  d.puzzle.history.unshift({ id: p.id, ok, date: todayKey(), pr: p.rating, r: d.puzzle.rating })
  d.puzzle.history = d.puzzle.history.slice(0, 300)
  d.puzzle.seen = [p.id, ...d.puzzle.seen.filter((x) => x !== p.id)].slice(0, 1500)
  bumpDaily(d, 'puzzles')
  if (ok) bumpDaily(d, 'puzzlesOk')
  if (!ok && !d.review.some((c) => c.id === 'p:' + p.id)) {
    d.review.push({
      id: 'p:' + p.id,
      kind: 'puzzle',
      fen: p.fen,
      moves: p.moves,
      rating: p.rating,
      themes: p.themes,
      box: 0,
      due: addDays(todayKey(), 1),
      addedAt: new Date().toISOString(),
    })
  }
  return d.puzzle.rating - before
}
