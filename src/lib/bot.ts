// Adversários de força ajustável. Nos níveis baixos o bot escolhe entre os melhores
// lances com um pouco de aleatoriedade (como um humano), e às vezes erra feio.
import { Chess } from './chess'
import { engine, lineToCp } from './engine'
import type { BotLevel } from './botLevels'

export { BOT_LEVELS, levelByNumber, suggestedLevel, type BotLevel } from './botLevels'

export async function botMove(fen: string, lvl: BotLevel, tag = 'bot'): Promise<string | null> {
  const game = new Chess(fen)
  const legal = game.moves({ verbose: true })
  if (!legal.length) return null

  // Erro grosseiro ocasional (só nos níveis baixos)
  if (lvl.blunder > 0 && Math.random() < lvl.blunder) {
    const m = legal[Math.floor(Math.random() * legal.length)]
    return m.from + m.to + (m.promotion ?? '')
  }

  const res = await engine.search(fen, {
    depth: lvl.depth,
    multipv: Math.min(lvl.multipv, legal.length),
    skill: lvl.skill,
    movetime: lvl.movetime,
    tag,
  })
  if (lvl.temp <= 0 || res.lines.length <= 1) return res.bestMove ?? res.lines[0]?.pv[0] ?? null

  // Softmax sobre as avaliações: lances piores têm menos chance, mas podem sair.
  const cands = res.lines.filter((l) => l.pv.length)
  const scores = cands.map((l) => lineToCp(l))
  const max = Math.max(...scores)
  // A partir do nível 3, o bot sempre vê um mate em 1 a favor
  if (lvl.level >= 3) {
    const m1 = cands.find((l) => l.mate === 1)
    if (m1) return m1.pv[0]
  }
  const weights = scores.map((s) => Math.exp((s - max) / lvl.temp))
  const total = weights.reduce((a, b) => a + b, 0)
  let r = Math.random() * total
  for (let i = 0; i < cands.length; i++) {
    r -= weights[i]
    if (r <= 0) return cands[i].pv[0]
  }
  return cands[0].pv[0]
}
