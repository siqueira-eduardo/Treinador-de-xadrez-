// Junta dois estados (deste aparelho e da nuvem) sem perder treino de nenhum dos lados.
import { normalize, type DailyStats, type ReviewCard, type State } from './store'

export function mergeStates(localIn: State, remoteIn: State): State {
  const a = normalize(localIn)
  const b = normalize(remoteIn)

  // Se um lado foi apagado ("Apagar tudo") depois da última mudança do outro, o apagado vence.
  if (b.resetAt > a.updatedAt) return b
  if (a.resetAt > b.updatedAt) return a

  const [newer, older] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a]

  // Puzzles: os contadores vêm do lado com mais tentativas; históricos são unidos.
  const [pMain, pOther] = a.puzzle.attempts === b.puzzle.attempts ? [newer.puzzle, older.puzzle] : a.puzzle.attempts > b.puzzle.attempts ? [a.puzzle, b.puzzle] : [b.puzzle, a.puzzle]
  const themes = { ...pOther.themes }
  for (const [k, v] of Object.entries(pMain.themes)) if (!themes[k] || v.a >= themes[k].a) themes[k] = v
  const histKey = (h: { id: string; date: string }) => h.id + '|' + h.date
  const history = unionBy(pMain.history, pOther.history, histKey)
    .sort((x, y) => y.date.localeCompare(x.date))
    .slice(0, 300)
  const seen = [...new Set([...pMain.seen, ...pOther.seen])].slice(0, 1500)

  // Cartas removidas: vale a remoção mais recente
  const removed: Record<string, string> = { ...older.removed }
  for (const [k, v] of Object.entries(newer.removed)) if (!removed[k] || v > removed[k]) removed[k] = v

  const cards = new Map<string, ReviewCard>()
  for (const c of [...older.review, ...newer.review]) {
    const prev = cards.get(c.id)
    // em conflito, fica a versão mais avançada na repetição espaçada
    if (!prev || c.due > prev.due || (c.due === prev.due && c.box >= prev.box)) cards.set(c.id, c)
  }
  const review = [...cards.values()]
    .filter((c) => !removed[c.id] || c.addedAt > removed[c.id])
    .sort((x, y) => x.addedAt.localeCompare(y.addedAt) || x.id.localeCompare(y.id))

  const openings = { ...older.openings }
  for (const [k, v] of Object.entries(newer.openings)) {
    const o = openings[k]
    if (!o || v.reps > o.reps || (v.reps === o.reps && v.due >= o.due)) openings[k] = v
  }

  const endgames = { ...older.endgames }
  for (const [k, v] of Object.entries(newer.endgames)) {
    const o = endgames[k]
    if (!o) {
      endgames[k] = v
      continue
    }
    const best = [o.bestMoves, v.bestMoves].filter((x): x is number => typeof x === 'number')
    endgames[k] = { done: o.done || v.done, attempts: Math.max(o.attempts, v.attempts), bestMoves: best.length ? Math.min(...best) : undefined }
  }

  const daily: Record<string, DailyStats> = { ...older.daily }
  for (const [k, v] of Object.entries(newer.daily)) {
    const o = daily[k]
    if (!o) {
      daily[k] = v
      continue
    }
    const m = { ...o }
    for (const key of new Set([...Object.keys(o), ...Object.keys(v)]) as Set<keyof DailyStats>) m[key] = Math.max(o[key] ?? 0, v[key] ?? 0)
    daily[k] = m
  }

  const fischer = { ...older.fischer }
  for (const [k, v] of Object.entries(newer.fischer)) {
    const o = fischer[k]
    fischer[k] = o ? { best: Math.max(o.best, v.best), plays: Math.max(o.plays, v.plays), last: v.last } : v
  }

  const calc = { ...(older.calc ?? {}) }
  for (const [k, v] of Object.entries(newer.calc ?? {})) {
    const o = calc[k]
    calc[k] = o ? { ok: Math.max(o.ok, v.ok), total: Math.max(o.total, v.total), streak: v.streak, best: Math.max(o.best, v.best) } : v
  }

  const aulas = { ...(older.aulas ?? {}) }
  for (const [k, v] of Object.entries(newer.aulas ?? {})) {
    const o = aulas[k]
    aulas[k] = o ? { done: o.done || v.done, best: Math.max(o.best, v.best), total: Math.max(o.total, v.total), date: o.date > v.date ? o.date : v.date } : v
  }

  const desafios = { ...(older.desafios ?? {}) }
  for (const [k, v] of Object.entries(newer.desafios ?? {})) {
    const o = desafios[k]
    if (!o) {
      desafios[k] = v
      continue
    }
    const latest = v.lastAt >= o.lastAt ? v : o
    desafios[k] = {
      best: Math.max(o.best, v.best),
      plays: Math.max(o.plays, v.plays),
      ok: Math.max(o.ok, v.ok),
      total: Math.max(o.total, v.total),
      streak: latest.streak,
      last: latest.last,
      lastAt: latest.lastAt,
    }
  }

  // Raio-X: une as partidas analisadas nos dois aparelhos (fica a análise mais recente)
  const insights = { ...(older.insights ?? {}) }
  for (const [k, v] of Object.entries(newer.insights ?? {})) if (!insights[k] || v.date >= insights[k].date) insights[k] = v

  // Ciclos: vale o conjunto com mais ciclos feitos (ou, empatado, o mais avançado)
  const ca = a.ciclos
  const cb = b.ciclos
  const ciclos =
    !ca || !cb
      ? (ca ?? cb ?? null)
      : ca.createdAt !== cb.createdAt
        ? ca.createdAt > cb.createdAt
          ? ca
          : cb
        : ca.runs.length !== cb.runs.length
          ? ca.runs.length > cb.runs.length
            ? ca
            : cb
          : ca.idx >= cb.idx
            ? ca
            : cb

  const ratingMap = new Map<string, { date: string; rating: number }>()
  for (const r of [...older.ratingLog, ...newer.ratingLog]) ratingMap.set(r.date, r)
  const ratingLog = [...ratingMap.values()].sort((x, y) => x.date.localeCompare(y.date))

  const games = unionBy(newer.games, older.games, (g) => g.id)
    .sort((x, y) => (parseInt(y.id, 36) || 0) - (parseInt(x.id, 36) || 0))
    .slice(0, 100)

  return {
    version: 1,
    profile: newer.profile ?? older.profile,
    ratingLog,
    puzzle: { ...pMain, themes, history, seen, bestStreak: Math.max(a.puzzle.bestStreak, b.puzzle.bestStreak) },
    review,
    games,
    openings,
    endgames,
    daily,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
    resetAt: Math.max(a.resetAt, b.resetAt),
    removed,
    fischer,
    calc,
    aulas,
    desafios,
    insights,
    ciclos,
  }
}

function unionBy<T>(first: T[], second: T[], key: (x: T) => string): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const x of [...first, ...second]) {
    const k = key(x)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(x)
  }
  return out
}
