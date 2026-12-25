// Estado persistente do treinador (salvo no localStorage do navegador).
import { useSyncExternalStore } from 'react'
import { addDays, todayKey } from './date'
import type { GameInsight } from './insights'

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
  /** rodadas dos Desafios (corrida, sobrevivência, capivarada, visão) */
  desafios?: number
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
  /** Desafios: recordes por modo ('corrida', 'sobrevivencia', 'capivarada', 'visao-w', 'visao-b') */
  desafios: Record<string, ChallengeProgress>
  /** Raio-X: resumo de cada partida analisada (id → resumo) */
  insights: Record<string, GameInsight>
  /** Ciclos (método Woodpecker): conjunto fixo de puzzles refeito cada vez mais rápido */
  ciclos: CiclosState | null
}

export type CicloRun = { cycle: number; ms: number; ok: number; total: number; date: string }
export type CiclosState = {
  /** ids dos puzzles do conjunto */
  set: string[]
  createdAt: string
  /** ciclo atual (1, 2, 3…) */
  cycle: number
  /** progresso do ciclo atual */
  idx: number
  ok: number
  ms: number
  /** ordem do ciclo atual (índices do conjunto) */
  order: number[]
  runs: CicloRun[]
}

export type FischerProgress = { best: number; plays: number; last: number }
export type CalcProgress = { ok: number; total: number; streak: number; best: number }
/** best = exercícios resolvidos sozinho (melhor vez); total = exercícios da aula */
export type AulaProgress = { done: boolean; best: number; total: number; date: string }
/** best = recorde (pontos, ou maior sequência na capivarada); last = última rodada */
export type ChallengeProgress = { best: number; plays: number; ok: number; total: number; streak: number; last: number; lastAt: string }

export function emptyChallenge(): ChallengeProgress {
  return { best: 0, plays: 0, ok: 0, total: 0, streak: 0, last: 0, lastAt: '' }
}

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
    desafios: {},
    insights: {},
    ciclos: null,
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
  return { ...base, ...parsed, puzzle: { ...base.puzzle, ...(parsed.puzzle ?? {}) }, removed: parsed.removed ?? {}, fischer: parsed.fischer ?? {}, calc: parsed.calc ?? {}, aulas: parsed.aulas ?? {}, desafios: parsed.desafios ?? {}, insights: parsed.insights ?? {}, ciclos: parsed.ciclos ?? null } as State
}

export function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state))
}

export function emptyDaily(): DailyStats {
  return { puzzles: 0, puzzlesOk: 0, games: 0, analyses: 0, endgames: 0, openings: 0, mistakes: 0, calc: 0, lessons: 0, desafios: 0 }
}

export function bumpDaily(draft: State, key: keyof DailyStats, n = 1) {
  const k = todayKey()
  const d = { ...emptyDaily(), ...draft.daily[k] }
  d[key] = (d[key] ?? 0) + n
  draft.daily[k] = d
}

/** Houve algum treino neste dia? */
export function trainedOn(s: State, k: string): boolean {
  const d = s.daily[k]
  return !!d && d.puzzles + d.games + d.analyses + d.endgames + d.openings + d.mistakes + (d.calc ?? 0) + (d.lessons ?? 0) + (d.desafios ?? 0) > 0
}

/** Cada 7 dias de treino na sequência ganham 1 folga (guarda no máximo 2). */
export const FOLGA_A_CADA = 7
export const FOLGAS_MAX = 2

export type DayMark = 'treino' | 'folga' | 'falta' | 'hoje' | 'futuro'
export type StreakInfo = {
  /** dias de treino na sequência atual (dias de folga mantêm, mas não somam) */
  streak: number
  /** folgas guardadas agora */
  folgas: number
  /** dias de treino que faltam para ganhar a próxima folga (0 se já tem o máximo) */
  nextFolga: number
  /** situação de cada dia (AAAA-MM-DD) desde o primeiro treino */
  marks: Record<string, DayMark>
}

/**
 * Sequência com "dias de folga" (reserva de emergência): um dia sem treino usa uma folga
 * guardada e a sequência não zera. Calculada só a partir do histórico diário (que já é sincronizado).
 */
export function streakInfo(s: State): StreakInfo {
  const today = todayKey()
  const days = Object.keys(s.daily)
    .filter((k) => k <= today && trainedOn(s, k))
    .sort()
  const marks: Record<string, DayMark> = {}
  let streak = 0
  let folgas = 0
  let run = 0 // dias de treino desde a última folga ganha
  if (days.length) {
    for (let k = days[0]; k <= today; k = addDays(k, 1)) {
      if (trainedOn(s, k)) {
        marks[k] = 'treino'
        streak++
        run++
        if (run >= FOLGA_A_CADA) {
          run = 0
          if (folgas < FOLGAS_MAX) folgas++
        }
      } else if (k === today) {
        marks[k] = 'hoje' // ainda dá tempo
      } else if (streak > 0 && folgas > 0) {
        folgas--
        marks[k] = 'folga'
      } else {
        marks[k] = 'falta'
        streak = 0
        run = 0
      }
    }
  }
  return { streak, folgas, nextFolga: folgas >= FOLGAS_MAX ? 0 : FOLGA_A_CADA - run, marks }
}

/** Sequência atual de treino (com as folgas). */
export function trainingStreak(s: State): number {
  return streakInfo(s).streak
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
