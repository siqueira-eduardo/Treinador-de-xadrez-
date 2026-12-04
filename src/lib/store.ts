// Estado persistente do treinador (salvo no localStorage do navegador).
import { useSyncExternalStore } from 'react'
import { addDays, todayKey } from './chess'

export type Platform = 'chesscom' | 'lichess' | 'outro'

export type Profile = {
  name: string
  rating: number
  platform: Platform
  dailyMinutes: number
  goal: number
  createdAt: string
  lichessUser?: string
  chesscomUser?: string
}

export type DailyStats = {
  puzzles: number
  puzzlesOk: number
  games: number
  analyses: number
  endgames: number
  openings: number
  mistakes: number
  /** linhas do "Calcule sem mexer" */
  calc?: number
  /** aulas do curso concluídas */
  lessons?: number
}

export type ThemeStat = { a: number; s: number }

export type PuzzleHistoryItem = { id: string; ok: boolean; date: string; pr: number; r: number }

export type ReviewCard = {
  id: string
  /** 'puzzle' = puzzle errado; 'game' = erro de partida sua */
  kind: 'puzzle' | 'game'
  fen: string
  /** lances do puzzle (UCI), para cartas de puzzle */
  moves?: string[]
  rating?: number
  themes?: string[]
  /** lance correto (UCI) para cartas de partida */
  best?: string
  bestCp?: number
  played?: string
  label?: string
  box: number
  due: string
  addedAt: string
}

export type GameRecord = {
  id: string
  date: string
  level: number
  color: 'w' | 'b'
  result: 'win' | 'loss' | 'draw'
  pgn: string
  moves: number
}

export type LineProgress = { box: number; due: string; reps: number; fails: number; lastOk?: boolean }

export type State = {
  version: 1
  profile: Profile | null
  ratingLog: { date: string; rating: number }[]
  puzzle: {
    rating: number
    attempts: number
    solved: number
    streak: number
    bestStreak: number
    themes: Record<string, ThemeStat>
    history: PuzzleHistoryItem[]
    seen: string[]
  }
  review: ReviewCard[]
  games: GameRecord[]
  openings: Record<string, LineProgress>
  endgames: Record<string, { done: boolean; attempts: number; bestMoves?: number }>
  daily: Record<string, DailyStats>
  /** quando o estado mudou pela última vez (ms) — usado na sincronização */
  updatedAt: number
  /** quando o progresso foi apagado pela última vez (ms) */
  resetAt: number
  /** cartas de revisão já dominadas/removidas: id → quando (ISO) */
  removed: Record<string, string>
  /** "Jogue como Fischer": melhor % de acerto por partida */
  fischer: Record<string, FischerProgress>
  /** "Calcule sem mexer": acertos por nível (2, 3 ou 4 lances) */
  calc: Record<string, CalcProgress>
  /** Curso "Aulas": progresso por aula */
  aulas: Record<string, AulaProgress>
}

export type FischerProgress = { best: number; plays: number; last: number }
export type CalcProgress = { ok: number; total: number; streak: number; best: number }
/** best = exercícios resolvidos sozinho (melhor vez); total = exercícios da aula */
export type AulaProgress = { done: boolean; best: number; total: number; date: string }

const KEY = 'treinador-xadrez-v1'

function initial(): State {
  return {
    version: 1,
    profile: null,
    ratingLog: [],
    puzzle: { rating: 1000, attempts: 0, solved: 0, streak: 0, bestStreak: 0, themes: {}, history: [], seen: [] },
    review: [],
    games: [],
    openings: {},
    endgames: {},
    daily: {},
    updatedAt: 0,
    resetAt: 0,
    removed: {},
    fischer: {},
    calc: {},
    aulas: {},
  }
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return initial()
    return normalize(JSON.parse(raw) as Partial<State>)
  } catch {
    return initial()
  }
}

let state: State = load()
const listeners = new Set<() => void>()

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // armazenamento cheio ou indisponível — segue em memória
  }
}

export function getState(): State {
  return state
}

export function update(fn: (draft: State) => void) {
  const next = structuredClone(state)
  fn(next)
  next.updatedAt = Math.max(Date.now(), state.updatedAt + 1)
  state = next
  save()
  listeners.forEach((l) => l())
}

/** Troca o estado inteiro (usado pela sincronização com a nuvem). */
export function replaceState(next: State) {
  state = normalize(next)
  save()
  listeners.forEach((l) => l())
}

export function normalize(parsed: Partial<State>): State {
  const base = initial()
  return { ...base, ...parsed, puzzle: { ...base.puzzle, ...(parsed.puzzle ?? {}) }, removed: parsed.removed ?? {}, fischer: parsed.fischer ?? {}, calc: parsed.calc ?? {}, aulas: parsed.aulas ?? {} } as State
}

export function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state))
}

export function emptyDaily(): DailyStats {
  return { puzzles: 0, puzzlesOk: 0, games: 0, analyses: 0, endgames: 0, openings: 0, mistakes: 0, calc: 0, lessons: 0 }
}

export function bumpDaily(draft: State, key: keyof DailyStats, n = 1) {
  const k = todayKey()
  const d = { ...emptyDaily(), ...draft.daily[k] }
  d[key] = (d[key] ?? 0) + n
  draft.daily[k] = d
}

/** Dias seguidos com algum treino (contando hoje ou ontem como ponto de partida). */
export function trainingStreak(s: State): number {
  const active = (k: string) => {
    const d = s.daily[k]
    return !!d && d.puzzles + d.games + d.analyses + d.endgames + d.openings + d.mistakes + (d.calc ?? 0) + (d.lessons ?? 0) > 0
  }
  let k = todayKey()
  if (!active(k)) k = addDays(k, -1)
  let n = 0
  while (active(k)) {
    n++
    k = addDays(k, -1)
  }
  return n
}

// Intervalos (em dias) do sistema de repetição espaçada (caixas de Leitner)
export const BOX_DAYS = [0, 1, 3, 7, 14, 30, 60]

export function nextDue(box: number): string {
  return addDays(todayKey(), BOX_DAYS[Math.min(box, BOX_DAYS.length - 1)])
}

export function exportData(): string {
  return JSON.stringify(state, null, 2)
}

export function importData(json: string) {
  const parsed = JSON.parse(json) as State
  if (!parsed || parsed.version !== 1) throw new Error('Arquivo inválido')
  state = normalize({ ...parsed, updatedAt: Math.max(Date.now(), state.updatedAt + 1) })
  save()
  listeners.forEach((l) => l())
}

/** Apaga o progresso. `markReset` faz a nuvem também esquecer o que veio antes. */
export function resetAll(markReset = true) {
  // depois de tudo o que este aparelho já viu (mesmo se o relógio de outro aparelho estiver adiantado)
  const now = Math.max(Date.now(), state.updatedAt + 1)
  state = markReset ? { ...initial(), updatedAt: now, resetAt: now } : initial()
  save()
  listeners.forEach((l) => l())
}

/** Estado vazio (para comparar/sincronizar). */
export function emptyState(): State {
  return initial()
}
