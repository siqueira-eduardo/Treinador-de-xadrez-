// "Por que não esse lance?": compara o lance do aluno com o lance esperado e explica.
import { useCallback, useRef, useState } from 'react'
import { engine, lineToCp } from './engine'
import { calcTip, explainMove, type Explanation } from './explain'
import { Chess, tryMove } from './chess'

export type Judgement = {
  ex: Explanation
  /** quanto o lance perde em relação ao esperado (centipeões, ponto de vista de quem jogou) */
  loss: number
  /** o lance é jogável (perde pouco) */
  fine: boolean
  tip?: string
}

export async function judgeMove(fen: string, uci: string, expectedUci: string, tag: string, depth = 12): Promise<Judgement> {
  const ex = await explainMove(fen, uci, { depth, tag })
  const g = new Chess(fen)
  tryMove(g, expectedUci)
  let best = ex.cp
  if (!g.isGameOver()) {
    const r = await engine.search(g.fen(), { depth, tag })
    best = r.lines[0] ? -lineToCp(r.lines[0]) : 0
  } else if (g.isCheckmate()) best = 10000
  const loss = Math.max(0, best - ex.cp)
  // perde pouco, ou também leva a mate forçado
  const fine = (loss < 70 && ex.cp > -150) || ex.cp >= 9000
  return { ex, loss, fine, tip: fine ? undefined : calcTip(ex, null, fen, uci) }
}

export type WhyState = { key: number; san: string; j?: Judgement; failed?: boolean } | null

/** Estado da explicação do lance errado (cancela a anterior quando chega outra). */
export function useJudge(tag: string) {
  const [why, setWhy] = useState<WhyState>(null)
  const id = useRef(0)
  const judge = useCallback(
    /** `then` recebe o julgamento (ou null se falhar), só se ainda for o pedido atual */
    (fen: string, uci: string, expectedUci: string, then?: (j: Judgement | null) => void) => {
      const key = ++id.current
      engine.cancel(tag)
      let san = uci
      try {
        san = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
      } catch {
        // lance inválido: mostra em UCI
      }
      setWhy({ key, san })
      judgeMove(fen, uci, expectedUci, tag)
        .then((j) => {
          if (key !== id.current) return
          setWhy({ key, san, j })
          then?.(j)
        })
        .catch(() => {
          if (key !== id.current) return
          setWhy({ key, san, failed: true })
          then?.(null)
        })
    },
    [tag],
  )
  const clear = useCallback(() => {
    id.current++
    engine.cancel(tag)
    setWhy(null)
  }, [tag])
  return { why, judge, clear }
}
