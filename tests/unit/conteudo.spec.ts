// O conteúdo do curso: todo lance precisa ser legal, e toda seta precisa sair de uma peça.
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { ENDGAMES } from '../../src/data/endgames'
import { FISCHER_GAMES } from '../../src/data/fischer'
import { LESSONS, MODULES, type LessonStep } from '../../src/data/lessons'
import { OPENING_LESSONS } from '../../src/data/openingLessons'
import { OPENINGS } from '../../src/data/openings'
import { THEMES } from '../../src/data/themes'
import { Chess, type Square } from '../../src/lib/chess'

type Setup = { fen?: string; setup?: string[] }
function position(st: Setup) {
  const g = st.fen ? new Chess(st.fen) : new Chess()
  for (const m of st.setup ?? []) g.move(m)
  return g
}
const isSquare = (s: string) => /^[a-h][1-8]$/.test(s)

test('ids únicos e aulas ligadas a módulos que existem', () => {
  for (const list of [LESSONS, OPENINGS, ENDGAMES, FISCHER_GAMES]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length)
  const mods = new Set(MODULES.map((m) => m.id))
  for (const l of LESSONS) expect(mods.has(l.module as 1 | 2 | 3), l.id).toBe(true)
})

test('cada tema tem nome próprio', () => {
  const names = Object.values(THEMES).map((t) => t.name)
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
})

for (const lesson of LESSONS) {
  test(`aula "${lesson.title}"`, () => {
    expect(lesson.steps.length).toBeGreaterThan(0)
    expect(lesson.summary.length).toBeGreaterThan(0)
    lesson.steps.forEach((st: LessonStep, i) => {
      const at = `${lesson.id}, etapa ${i + 1} (${st.title})`
      if (st.kind === 'practice') {
        const rows = JSON.parse(readFileSync('public/puzzles.json', 'utf8')) as string[][]
        expect(rows.filter((r) => String(r[4]).split(' ').includes(st.theme)).length, at).toBeGreaterThanOrEqual(st.count)
        return
      }
      const g = position(st)
      if (st.kind === 'text') {
        for (const a of st.arrows ?? []) {
          expect(isSquare(a.slice(0, 2)) && isSquare(a.slice(2, 4)), `${at}: seta ${a}`).toBe(true)
          expect(g.get(a.slice(0, 2) as Square), `${at}: seta ${a} sem peça na origem`).toBeTruthy()
        }
        for (const m of st.marks ?? []) expect(isSquare(m.slice(0, 2)), `${at}: marca ${m}`).toBe(true)
        return
      }
      if (st.kind === 'demo') {
        if (st.fen) expect(g.inCheck(), `${at}: o exemplo começa com o rei em xeque`).toBe(false)
        for (const m of st.moves) expect(() => g.move(m), `${at}: ${m}`).not.toThrow()
        expect(st.notes.length, `${at}: uma explicação por lance`).toBe(st.moves.length)
        return
      }
      for (const a of st.accept ?? []) expect(() => position(st).move(a), `${at}: aceita ${a}`).not.toThrow()
      for (const m of st.solution) expect(() => g.move(m), `${at}: ${m}`).not.toThrow()
      expect(st.solution.length % 2, `${at}: a solução termina no lance do aluno`).toBe(1)
      if (/^mate em \d/i.test(st.prompt)) expect(g.isCheckmate(), `${at}: promete mate`).toBe(true)
      expect(st.hint && st.success, at).toBeTruthy()
    })
  })
}

test('aberturas: toda linha tem aula completa, com dicas só nos lances do aluno', () => {
  const bad: string[] = []
  const ids = new Set(OPENINGS.map((l) => l.id))
  for (const k of Object.keys(OPENING_LESSONS)) if (!ids.has(k)) bad.push(`aula sem linha: ${k}`)
  for (const line of OPENINGS) {
    const L = OPENING_LESSONS[line.id]
    if (!L) { bad.push(`linha sem aula: ${line.id}`); continue }
    if (!L.goal || !L.ideas.length || !L.plan.length || !L.mistakes.length) bad.push(`${line.id}: faltam ideias, plano ou erros`)
    const g = new Chess()
    const after: string[] = []
    for (const m of line.moves) { g.move(m); after.push(g.fen()) }
    const mine = (i: number) => (i % 2 === 0 ? 'w' : 'b') === line.side
    const notes: Record<number, string> = { ...line.notes, ...L.notes }
    for (const k of [...Object.keys(notes), ...Object.keys(L.arrows ?? {})]) if (Number(k) >= line.moves.length) bad.push(`${line.id}: item no lance ${k}, fora da linha`)
    for (const k of Object.keys(L.hints ?? {})) if (Number(k) >= line.moves.length || !mine(Number(k))) bad.push(`${line.id}: dica no lance ${k}, que não é do aluno`)
    line.moves.forEach((m, i) => {
      if (!notes[i]) bad.push(`${line.id}: ${m} sem explicação`)
      if (mine(i) && !L.hints?.[i]) bad.push(`${line.id}: ${m} sem dica`)
    })
    for (const [k, arrows] of Object.entries(L.arrows ?? {}))
      for (const a of arrows) if (!new Chess(after[Number(k)]).get(a.slice(0, 2) as Square)) bad.push(`${line.id}: seta ${a} sem peça na origem`)
  }
  expect(bad).toEqual([])
})

test('partidas do Fischer: lances legais, começo e comentários dentro da partida', () => {
  for (const f of FISCHER_GAMES) {
    const g = new Chess()
    for (const m of f.moves) expect(() => g.move(m), `${f.id}: ${m}`).not.toThrow()
    expect(f.start, f.id).toBeLessThan(f.moves.length)
    for (const k of Object.keys(f.notes)) expect(Number(k), `${f.id}: comentário ${k}`).toBeLessThan(f.moves.length)
  }
})

test('finais: posições válidas, não terminadas, com objetivo e passos', () => {
  for (const e of ENDGAMES) {
    const g = new Chess(e.fen)
    expect(g.isGameOver(), e.id).toBe(false)
    expect(e.maxMoves, e.id).toBeGreaterThan(0)
    expect(e.steps.length, e.id).toBeGreaterThan(0)
  }
})
