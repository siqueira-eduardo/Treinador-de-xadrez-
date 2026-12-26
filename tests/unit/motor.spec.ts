// O Stockfish confere o conteúdo: a resposta de cada exercício é mesmo a melhor, e nenhuma linha ensinada perde.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { createInterface } from 'node:readline'
import { expect, test } from '@playwright/test'
import { LESSONS, type TryStep } from '../../src/data/lessons'
import { OPENINGS } from '../../src/data/openings'
import { Chess } from '../../src/lib/chess'

let proc: ChildProcessWithoutNullStreams
let onLine: (l: string) => void = () => {}
const until = (cmd: string, end: string) =>
  new Promise<string[]>((resolve) => {
    const out: string[] = []
    onLine = (l) => {
      out.push(l)
      if (l.startsWith(end)) resolve(out)
    }
    proc.stdin.write(cmd + '\n')
  })

test.beforeAll(async () => {
  proc = spawn(process.execPath, ['node_modules/stockfish/bin/stockfish-19-lite-single.js'])
  createInterface({ input: proc.stdout }).on('line', (l) => onLine(l))
  await until('uci', 'uciok')
})
test.afterAll(() => {
  proc.kill()
})

/** Nota (centipeões, de quem joga; mate = ±10000 menos os lances) da posição ou de um lance dela. */
async function score(fen: string, only?: string, depth = 15): Promise<number> {
  await until('ucinewgame\nisready', 'readyok')
  const lines = await until(`position fen ${fen}\ngo depth ${depth}${only ? ' searchmoves ' + only : ''}`, 'bestmove')
  const last = lines.filter((l) => / score /.test(l) && !/bound/.test(l)).at(-1)
  const m = last?.match(/score (cp|mate) (-?\d+)/)
  if (!m) throw new Error('sem nota para ' + fen)
  const v = Number(m[2])
  return m[1] === 'cp' ? v : Math.sign(v || -1) * (10000 - Math.abs(v))
}
const position = (st: { fen?: string; setup?: string[] }) => {
  const g = st.fen ? new Chess(st.fen) : new Chess()
  for (const m of st.setup ?? []) g.move(m)
  return g
}
const uciOf = (g: Chess, san: string) => {
  const m = new Chess(g.fen()).move(san)
  return m.from + m.to + (m.promotion ?? '')
}

for (const lesson of LESSONS) {
  const tries = lesson.steps.filter((s): s is TryStep => s.kind === 'try')
  test(`exercícios de "${lesson.title}": a resposta é a melhor`, async () => {
    expect(tries.length, 'toda aula tem pelo menos um exercício').toBeGreaterThan(0)
    for (const st of tries) {
      const g = position(st)
      const best = await score(g.fen())
      // lances do aluno: nenhum perde nada importante
      const line = position(st)
      for (const [i, san] of st.solution.entries()) {
        if (i % 2 === 0) {
          const top = i === 0 ? best : await score(line.fen())
          const mine = await score(line.fen(), uciOf(line, san))
          expect(top > 9000 ? mine > 9000 : top - mine < 60, `${st.title}: ${san} vale ${mine}, o melhor vale ${top}`).toBe(true)
        }
        line.move(san)
      }
      for (const a of st.accept ?? []) expect(best - (await score(g.fen(), uciOf(g, a))), `${st.title}: aceita ${a}`).toBeLessThan(120)
      // "Mate em N": forçado, contra qualquer defesa
      const n = st.prompt.match(/^mate em (\d)/i)
      if (n) expect(best, `${st.title}: mate em ${n[1]} forçado`).toBe(10000 - Number(n[1]))
    }
  })
}

test('aberturas: no fim da linha, quem treina não está pior', async () => {
  for (const l of OPENINGS) {
    const g = new Chess()
    for (const m of l.moves) g.move(m)
    if (g.isGameOver()) {
      expect(g.isCheckmate() && (g.turn() === 'w') !== (l.side === 'w'), l.id).toBe(true)
      continue
    }
    const v = (await score(g.fen(), undefined, 13)) * (g.turn() === l.side ? 1 : -1)
    expect(v, l.id).toBeGreaterThan(-90)
  }
})
