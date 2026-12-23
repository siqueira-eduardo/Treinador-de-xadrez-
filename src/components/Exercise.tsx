// Exercício "ache o lance" (aulas e prática): dica em duas etapas, explicação do erro e solução.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Board, type BoardMove } from './Board'
import { Icon } from './Icon'
import { LineStepper, WhyBlock } from './Explain'
import { Chess, tryMove } from '../lib/chess'
import { engine } from '../lib/engine'
import { useJudge } from '../lib/judge'
import { useLineView } from '../lib/lineview'
import { resultBadge } from '../lib/resultBadge'
import { feedbackBad, feedbackOk } from '../lib/feedback'

export type ExerciseSpec = {
  fen: string
  /** lance do adversário (UCI) jogado antes de você começar — puzzles do Lichess */
  pre?: string
  /** UCI: seus lances nos índices pares, respostas do adversário nos ímpares */
  moves: string[]
  /** outros primeiros lances que também valem (UCI) */
  accept?: string[]
  /** primeiro lance: aceita o que o motor avaliar até N centipeões pior que a solução */
  tolerance?: number
  hint?: string
}

type Status = 'waiting' | 'playing' | 'checking' | 'solved' | 'shown'
type Msg = { tone: 'ok' | 'bad' | 'info'; text: string } | null

const TAG = 'exercicio'
const FINE = 'também é bom: o motor avalia quase igual. Mas este exercício pede um lance mais forte ou mais direto — tente achá-lo.'
const WRONG_BG: CSSProperties = { background: 'rgba(224, 93, 68, 0.7)' }
const HINT_RING: CSSProperties = { boxShadow: 'inset 0 0 0 4px rgba(91,160,255,0.95)' }
const COLOR_NAME = { w: 'brancas', b: 'pretas' } as const

function sanOf(fen: string, uci: string) {
  return tryMove(new Chess(fen), uci)?.san ?? uci
}

export function Exercise({
  spec,
  title,
  prompt,
  success,
  onDone,
  next,
  id = 'exercicio',
}: {
  spec: ExerciseSpec
  title?: string
  prompt: ReactNode
  /** explicação mostrada no fim (resolvido ou solução vista) */
  success?: ReactNode
  /** chamado uma vez no fim: ok = resolveu sem dica, sem erro e sem ver a solução */
  onDone?: (ok: boolean) => void
  /** botões mostrados no fim (ex.: "Continuar") */
  next?: ReactNode
  id?: string
}) {
  const [g] = useState(() => new Chess(spec.fen))
  const [fen, setFen] = useState(spec.fen)
  const [lastMove, setLastMove] = useState<[string, string] | null>(null)
  const [step, setStep] = useState(0)
  const [status, setStatus] = useState<Status>(spec.pre ? 'waiting' : 'playing')
  const [msg, setMsg] = useState<Msg>(null)
  const [hint, setHint] = useState(0) // 0 nada, 1 texto, 2 peça destacada
  const [wrong, setWrong] = useState<{ fen: string; sq: string; last: [string, string] } | null>(null)
  const [solution, setSolution] = useState<string[]>([])
  const helped = useRef(false)
  const wrongs = useRef(0)
  const doneRef = useRef(false)
  const timers = useRef<number[]>([])
  const { why, judge, clear } = useJudge(TAG)
  const lines = useLineView()

  const startTurn = spec.fen.split(' ')[1] === 'b' ? 'b' : 'w'
  const myColor = spec.pre ? (startTurn === 'w' ? 'b' : 'w') : startTurn
  const oppColor = myColor === 'w' ? 'b' : 'w'

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  useEffect(() => {
    const list = timers.current
    return () => {
      list.forEach(clearTimeout)
      engine.cancel(TAG)
    }
  }, [])

  // puzzles: primeiro o lance do adversário
  useEffect(() => {
    if (!spec.pre) return
    const t = window.setTimeout(() => {
      const mv = tryMove(g, spec.pre!)
      if (mv) setLastMove([mv.from, mv.to])
      setFen(g.fen())
      setStatus('playing')
    }, 600)
    return () => clearTimeout(t)
  }, [g, spec.pre])

  function complete(kind: 'solved' | 'shown') {
    setStatus(kind)
    if (kind === 'solved') feedbackOk()
    if (doneRef.current) return
    doneRef.current = true
    onDone?.(kind === 'solved' && !helped.current)
  }

  function playMine(uci: string, early: boolean) {
    const mv = tryMove(g, uci)
    if (!mv) return
    setFen(g.fen())
    setLastMove([mv.from, mv.to])
    setWrong(null)
    setHint(0)
    clear()
    lines.close()
    const n = step + 1
    setStep(n)
    if (early || n >= spec.moves.length || g.isGameOver()) {
      setMsg({ tone: 'ok', text: helped.current ? `✓ ${mv.san}! Resolvido.` : `✓ ${mv.san}! Você achou sozinho.` })
      complete('solved')
      return
    }
    setStatus('waiting')
    setMsg({ tone: 'ok', text: `✓ ${mv.san}! Isso. Veja a resposta…` })
    later(() => {
      const r = tryMove(g, spec.moves[n])
      if (r) setLastMove([r.from, r.to])
      setFen(g.fen())
      setStep(n + 1)
      setStatus('playing')
      setMsg({ tone: 'info', text: `As ${COLOR_NAME[oppColor]} responderam ${r?.san ?? ''}. Qual é o próximo lance?` })
    }, 750)
  }

  function missed(san: string) {
    feedbackBad()
    helped.current = true
    wrongs.current += 1
    setMsg({
      tone: 'bad',
      text: wrongs.current >= 2 ? `${san} também não resolve. Use a dica ou veja a solução.` : `${san} não resolve. Tente de novo.`,
    })
    if (spec.hint) setHint((h) => Math.max(h, 1))
    later(() => setWrong(null), 1000)
  }

  function onMove(m: BoardMove): boolean {
    if (status !== 'playing' || lines.view || wrong) return false
    const before = g.fen()
    const uci = m.from + m.to + (m.promotion ?? '')
    const test = new Chess(before)
    const mv = tryMove(test, uci)
    if (!mv) return false
    const expected = spec.moves[step]
    const alt = step === 0 && !!spec.accept?.includes(uci)
    // qualquer xeque-mate também vale (como no Lichess)
    if (uci === expected || alt || test.isCheckmate()) {
      playMine(uci, uci !== expected)
      return true
    }
    setWrong({ fen: test.fen(), sq: mv.to, last: [mv.from, mv.to] })
    if (spec.tolerance && step === 0) {
      const tol = spec.tolerance
      setStatus('checking')
      setMsg({ tone: 'info', text: `Conferindo ${mv.san} com o motor…` })
      judge(before, uci, expected, (j) => {
        if (j && j.loss <= tol && j.ex.cp > -150) {
          clear()
          setWrong(null)
          tryMove(g, uci)
          setFen(g.fen())
          setLastMove([mv.from, mv.to])
          setStep(1)
          setMsg({ tone: 'ok', text: `✓ ${mv.san} também resolve! O lance da aula era ${sanOf(before, expected)}.` })
          complete('solved')
        } else {
          setStatus('playing')
          missed(mv.san)
        }
      })
      return true
    }
    judge(before, uci, expected, (j) => {
      if (j?.fine) setMsg({ tone: 'info', text: 'Quase! Veja abaixo e tente de novo.' })
    })
    missed(mv.san)
    return true
  }

  function nextHint() {
    helped.current = true
    setHint((h) => (h === 0 && spec.hint ? 1 : 2))
  }

  function showSolution() {
    if (status !== 'playing') return
    helped.current = true
    clear()
    lines.close()
    setWrong(null)
    setHint(0)
    const rest = spec.moves.slice(step)
    const sans: string[] = []
    rest.forEach((u, i) =>
      later(() => {
        const mv = tryMove(g, u)
        if (mv) {
          sans.push(mv.san)
          setLastMove([mv.from, mv.to])
          setSolution([...sans])
        }
        setFen(g.fen())
      }, 250 + 700 * i),
    )
    setStep(spec.moves.length)
    setMsg({ tone: 'info', text: 'A solução:' })
    complete('shown')
  }

  const done = status === 'solved' || status === 'shown'
  const highlights: Record<string, CSSProperties> = {}
  if (wrong) highlights[wrong.sq] = WRONG_BG
  if (status === 'playing' && hint >= 2 && spec.moves[step]) highlights[spec.moves[step].slice(0, 2)] = HINT_RING

  return (
    <div className="train-layout">
      <div className="board-col">
        <Board
          fen={lines.board?.fen ?? wrong?.fen ?? fen}
          orientation={myColor === 'w' ? 'white' : 'black'}
          movable={status === 'playing' && !lines.view && !wrong ? myColor : false}
          onMove={onMove}
          lastMove={lines.board ? lines.board.lastMove : (wrong?.last ?? lastMove)}
          highlights={lines.board ? undefined : highlights}
          badge={lines.board ? null : wrong ? resultBadge(wrong.sq, false) : status === 'solved' ? resultBadge(lastMove?.[1], true) : null}
          id={id}
        />
        {lines.view && <LineStepper view={lines.view} setIdx={lines.setIdx} onClose={lines.close} />}
      </div>
      <div className="side-col">
        <div className={'card status-card aula-card' + (status === 'solved' ? ' solved' : '')}>
          <div className="turn-line soft">
            <span className={'turn-dot ' + myColor} /> Você joga de <strong>{COLOR_NAME[myColor]}</strong>
          </div>
          {title && <h2 className="step-title">{title}</h2>}
          <p className="status-msg">{prompt}</p>
          {status === 'waiting' && !msg && <p className="muted small">Aguarde o lance do adversário…</p>}
          {msg && (
            <div className={'result' + (msg.tone === 'ok' ? ' ok' : msg.tone === 'bad' ? ' bad' : '')} role="status">
              {msg.text}
              {status === 'shown' && solution.length > 0 && <span className="ex-solution"> {solution.join(' ')}</span>}
            </div>
          )}
          {!done && hint >= 1 && spec.hint && (
            <p className="hint-text">
              <Icon name="dica" size={18} /> {spec.hint}
            </p>
          )}
          {done && success && <p className="why-fine ok-note">{success}</p>}
          <div className="actions">
            {done ? (
              next
            ) : (
              <>
                {hint < 2 && (
                  <button className="btn ghost" onClick={nextHint} disabled={status !== 'playing'}>
                    <Icon name="dica" size={18} /> {hint === 0 && spec.hint ? 'Dica' : 'Mostrar a peça'}
                  </button>
                )}
                <button className="btn ghost" onClick={showSolution} disabled={status !== 'playing'}>
                  Ver solução
                </button>
              </>
            )}
          </div>
          {!done && <WhyBlock why={why} onShowLine={lines.open} fineText={FINE} />}
        </div>
      </div>
    </div>
  )
}
