// Jogar a partir de uma posição contra o motor, com uma meta que o app confere sozinho:
// dar mate, ganhar material ou manter (converter) uma vantagem. Usado nas Mini partidas das aulas
// e no treino "Converter a vantagem".
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Board, type BoardMove } from './Board'
import { Chess, tryMove } from '../lib/chess'
import { engine, lineToCp } from '../lib/engine'
import { celebrate, feedbackBad, play } from '../lib/feedback'
import { material } from '../lib/playSources'

export type PlayGoal =
  | { kind: 'mate'; moves: number }
  /** ganhar pelo menos `target` pontos de material (peão 1, peça 3, torre 5, dama 9) e não devolver */
  | { kind: 'material'; moves: number; target: number }
  /** manter a vantagem por `moves` lances (ou dar mate); falha se cair abaixo de +1 */
  | { kind: 'convert'; moves: number }

type Status = 'you' | 'thinking' | 'won' | 'lost'

const TAG = 'jogar-posicao'
function pawns(cp: number) {
  if (cp >= 9000) return 'mate à vista'
  return `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(1).replace('.', ',')}`
}

function goalText(goal: PlayGoal): string {
  if (goal.kind === 'mate') return `Dê xeque-mate em até ${goal.moves} lances.`
  if (goal.kind === 'material') return `Ganhe material (pelo menos +${goal.target}) em até ${goal.moves} lances, sem devolver.`
  return `Mantenha a vantagem por ${goal.moves} lances, ou dê mate. Se cair abaixo de +1, a vantagem escapou.`
}

export function PlayPosition({
  fen,
  goal,
  depth = 10,
  title,
  intro,
  onDone,
  next,
  id = 'jogar',
}: {
  fen: string
  goal: PlayGoal
  depth?: number
  title?: string
  intro?: ReactNode
  /** chamado uma vez no fim: venceu a meta? */
  onDone?: (ok: boolean) => void
  /** botões mostrados no fim */
  next?: ReactNode
  id?: string
}) {
  const me = fen.split(' ')[1] === 'b' ? 'b' : 'w'
  const [g, setG] = useState(() => new Chess(fen))
  const [pos, setPos] = useState(fen)
  const [last, setLast] = useState<[string, string] | null>(null)
  const [status, setStatus] = useState<Status>('you')
  const [used, setUsed] = useState(0)
  const [msg, setMsg] = useState('')
  const [evalCp, setEvalCp] = useState<number | null>(null)
  const startMat = useRef(material(fen, me))
  const done = useRef(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      engine.cancel(TAG)
    }
  }, [])

  function finish(ok: boolean, text: string) {
    if (done.current) return
    done.current = true
    setStatus(ok ? 'won' : 'lost')
    setMsg(text)
    if (ok) {
      play('record')
      celebrate(45)
    } else feedbackBad()
    onDone?.(ok)
  }

  function restart() {
    engine.cancel(TAG)
    done.current = false
    const ng = new Chess(fen)
    setG(ng)
    setPos(fen)
    setLast(null)
    setUsed(0)
    setMsg('')
    setEvalCp(null)
    setStatus('you')
  }

  function onMove(m: BoardMove): boolean {
    if (status !== 'you' || done.current) return false
    const mv = tryMove(g, m.from + m.to + (m.promotion ?? ''))
    if (!mv) return false
    const n = used + 1
    setUsed(n)
    setPos(g.fen())
    setLast([mv.from, mv.to])
    if (g.isCheckmate()) {
      finish(true, `Xeque-mate com ${mv.san}!`)
      return true
    }
    if (g.isDraw()) {
      finish(false, g.isStalemate() ? 'Afogamento: o rei adversário ficou sem lances sem estar em xeque. Empate.' : 'A partida empatou.')
      return true
    }
    setStatus('thinking')
    void reply(n)
    return true
  }

  async function reply(n: number) {
    const r = await engine.search(g.fen(), { depth, tag: TAG })
    if (!alive.current || done.current) return
    const line = r.lines[0]
    const uci = r.bestMove ?? line?.pv[0]
    const mv = uci ? tryMove(g, uci) : null
    if (!mv) {
      finish(false, 'O motor não respondeu. Tente de novo.')
      return
    }
    setPos(g.fen())
    setLast([mv.from, mv.to])
    if (g.isCheckmate()) return finish(false, `Xeque-mate do adversário (${mv.san}).`)
    if (g.isDraw()) return finish(false, g.isStalemate() ? 'Afogamento: empate.' : 'A partida empatou.')
    // avaliação do seu ponto de vista (o motor avaliou do lado dele, antes do lance dele)
    const mine = line ? -lineToCp(line) : null
    setEvalCp(mine)
    const gain = material(g.fen(), me) - startMat.current
    if (goal.kind === 'material' && gain >= goal.target) return finish(true, `Isso! Você ganhou ${gain} ${gain === 1 ? 'ponto' : 'pontos'} de material e não devolveu.`)
    if (goal.kind === 'convert' && mine !== null && mine < 100) return finish(false, `A vantagem escapou (${pawns(mine)}). Veja o que mudou no último lance e tente de novo.`)
    if (n >= goal.moves) {
      if (goal.kind === 'convert') return finish(true, `Vantagem mantida por ${goal.moves} lances (${pawns(mine ?? 0)}). Assim se converte uma partida ganha.`)
      return finish(false, goal.kind === 'mate' ? 'Acabaram os lances sem mate. Procure xeques que tiram as casas do rei.' : 'Acabaram os lances sem ganhar material. Procure o tema da aula: o que está desprotegido?')
    }
    setStatus('you')
  }

  const over = status === 'won' || status === 'lost'
  return (
    <div className="train-layout">
      <div className="board-col">
        <Board fen={pos} orientation={me === 'w' ? 'white' : 'black'} movable={status === 'you' ? me : false} onMove={onMove} lastMove={last} id={id} />
      </div>
      <div className="side-col">
        <div className={'card status-card play-card' + (status === 'won' ? ' solved' : status === 'lost' ? ' failed' : '')}>
          {title && <h2 className="step-title">{title}</h2>}
          <p className="status-msg">
            <span className={'turn-dot ' + me} /> {goalText(goal)}
          </p>
          <p className="muted small play-meta">
            Lance {Math.min(used + (over ? 0 : 1), goal.moves)} de {goal.moves}
            {evalCp !== null && goal.kind === 'convert' ? `, vantagem ${pawns(evalCp)}` : ''}
          </p>
          {status === 'thinking' && <p className="muted">O adversário está pensando…</p>}
          {over && <div className={'result ' + (status === 'won' ? 'ok' : 'bad')}>{msg}</div>}
          <div className="actions">
            {over && next}
            <button className="btn ghost" onClick={restart}>
              {over ? 'Jogar de novo' : 'Recomeçar'}
            </button>
          </div>
          {intro && <p className="muted small play-intro">{intro}</p>}
        </div>
      </div>
    </div>
  )
}
