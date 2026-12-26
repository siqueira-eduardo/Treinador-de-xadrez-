import { expect, test } from '@playwright/test'
import { addDays, todayKey } from '../../src/lib/date'
import { emptyDaily, emptyState, normalize, streakInfo, trainedOn, trainingStreak, type State } from '../../src/lib/store'

/** Estado com treino nos dias dados (0 = hoje, -1 = ontem…). */
function trained(offsets: number[]): State {
  const s = emptyState()
  for (const o of offsets) s.daily[addDays(todayKey(), o)] = { ...emptyDaily(), puzzles: 3 }
  return s
}
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

test.describe('datas', () => {
  test('todayKey usa o dia do aparelho, com zeros', () => {
    expect(todayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
  test('addDays atravessa mês, ano e ano bissexto', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
})

test.describe('sequência de treino', () => {
  test('sem treino não há sequência', () => {
    expect(streakInfo(emptyState())).toEqual({ streak: 0, folgas: 0, nextFolga: 7, marks: {} })
  })

  test('hoje pendente não quebra a sequência', () => {
    const s = trained([-3, -2, -1])
    expect(trainingStreak(s)).toBe(3)
    expect(streakInfo(s).marks[todayKey()]).toBe('hoje')
  })

  test('um dia sem treino zera quando não há folga', () => {
    const s = trained([-3, -2, 0])
    expect(trainingStreak(s)).toBe(1)
    expect(streakInfo(s).marks[addDays(todayKey(), -1)]).toBe('falta')
  })

  test('7 dias de treino ganham uma folga, que cobre um dia parado', () => {
    // treina de -12 a -5 (8 dias, ganha 1 folga), falta em -4, treina de -3 a -1
    const i = streakInfo(trained([...range(-12, -5), -3, -2, -1]))
    expect(i.marks[addDays(todayKey(), -4)]).toBe('folga')
    expect(i.streak).toBe(11)
    expect(i.folgas).toBe(0)
    expect(i.nextFolga).toBe(3)
  })

  test('a folga cobre só um dia: a segunda falta zera', () => {
    const i = streakInfo(trained([...range(-12, -5), -3, -2, 0]))
    expect(i.marks[addDays(todayKey(), -4)]).toBe('folga')
    expect(i.marks[addDays(todayKey(), -1)]).toBe('falta')
    expect(i.streak).toBe(1)
  })

  test('guarda no máximo 2 folgas', () => {
    const i = streakInfo(trained(range(-30, 0)))
    expect(i).toMatchObject({ streak: 31, folgas: 2, nextFolga: 0 })
  })

  test('qualquer atividade conta como treino, inclusive aula e desafio', () => {
    for (const k of ['puzzles', 'games', 'analyses', 'endgames', 'openings', 'mistakes', 'calc', 'lessons', 'desafios'] as const) {
      const s = emptyState()
      s.daily['2026-05-01'] = { ...emptyDaily(), [k]: 1 }
      expect(trainedOn(s, '2026-05-01'), k).toBe(true)
    }
  })
})

test('um estado salvo por uma versão antiga ganha os campos novos sem perder nada', () => {
  const s = normalize({ version: 1, profile: null, puzzle: { rating: 1234 } } as unknown as Partial<State>)
  expect(s.puzzle.rating).toBe(1234)
  expect(s.puzzle.history).toEqual([])
  expect(s).toMatchObject({ desafios: {}, insights: {}, aulas: {}, removed: {}, ciclos: null })
})
