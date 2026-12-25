import { Icon } from '../components/Icon'
import { useEffect, useRef, useState } from 'react'
import { Board, type BoardMove } from '../components/Board'
import { MiniBoard } from '../components/MiniBoard'
import { Chess, sideName, tryMove, type Color } from '../lib/chess'
import { engine, lineToCp } from '../lib/engine'
import { bumpDaily, update, useStore } from '../lib/store'
import { ENDGAMES, GOAL_LABEL, type EndgameLesson } from '../data/endgames'
import { useTopOnMount } from '../lib/ui'
import { BackButton } from '../components/BackButton'
import { celebrate, feedbackBad, play } from '../lib/feedback'

export default function Endgames() {
  const progress = useStore((s) => s.endgames)
  const [sel, setSel] = useState<EndgameLesson | null>(null)

  if (sel) {
    const idx = ENDGAMES.findIndex((l) => l.id === sel.id)
    const next = ENDGAMES[idx + 1]
    return <Lesson key={sel.id} lesson={sel} onBack={() => setSel(null)} onNext={next ? () => setSel(next) : undefined} />
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Finais essenciais</h1>
          <p className="muted">
            Você joga contra o Stockfish em força máxima. Saber esses finais transforma vantagens em vitórias — e derrotas em empates.
          </p>
        </div>
      </header>
      <div className="lesson-grid">
        {ENDGAMES.map((l) => {
          const p = progress[l.id]
          return (
            <button key={l.id} className={'lesson-card' + (p?.done ? ' done' : '')} onClick={() => setSel(l)}>
              <MiniBoard fen={l.fen} orientation={l.fen.split(' ')[1] === 'w' ? 'white' : 'black'} />
              <div className="lesson-top">
                <span className={'tag lvl-' + l.level.replace('á', 'a').replace('í', 'i')}>{l.level}</span>
                {p?.done && <span className="tag ok">✓ dominado</span>}
              </div>
              <strong>{l.title}</strong>
              <span className="muted small">{GOAL_LABEL[l.goal]}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

type Status = 'playing' | 'thinking' | 'success' | 'fail'

function Lesson({ lesson, onBack, onNext }: { lesson: EndgameLesson; onBack: () => void; onNext?: () => void }) {
  useTopOnMount()
  const me: Color = lesson.fen.split(' ')[1] as Color
  const gameRef = useRef(new Chess(lesson.fen))
  const [fen, setFen] = useState(lesson.fen)
  const [lastMove, setLastMove] = useState<[string, string] | null>(null)
  const [movesUsed, setMovesUsed] = useState(0)
  const [status, setStatus] = useState<Status>('playing')
  const [msg, setMsg] = useState('')
  const [hintArrow, setHintArrow] = useState<{ startSquare: string; endSquare: string; color: string } | null>(null)
  const alive = useRef(true)
  const recorded = useRef(false)

  useEffect(() => {
    alive.current = true
    engine.newGame()
    return () => {
      alive.current = false
      engine.cancel('endgame')
    }
  }, [])

  function finish(ok: boolean, text: string) {
    setStatus(ok ? 'success' : 'fail')
    if (ok) {
      play('record')
      celebrate(50)
    } else feedbackBad()
    setMsg(text)
    if (recorded.current) return
    recorded.current = true
    update((d) => {
      const p = d.endgames[lesson.id] ?? { done: false, attempts: 0 }
      p.attempts += 1
      if (ok) {
        p.done = true
        p.bestMoves = Math.min(p.bestMoves ?? 999, movesUsedRef.current)
      }
      d.endgames[lesson.id] = p
      bumpDaily(d, 'endgames')
    })
  }

  const movesUsedRef = useRef(0)

  function sync() {
    const g = gameRef.current
    setFen(g.fen())
    const h = g.history({ verbose: true })
    const last = h[h.length - 1]
    setLastMove(last ? [last.from, last.to] : null)
  }

  function evaluateDraw(g: Chess): string | null {
    if (g.isStalemate()) return 'Afogamento'
    if (g.isInsufficientMaterial()) return 'Material insuficiente'
    if (g.isThreefoldRepetition()) return 'Repetição tripla'
    if (g.isDrawByFiftyMoves()) return 'Regra dos 50 lances'
    return null
  }

  async function onMoveAsync(promoted: boolean) {
    const g = gameRef.current
    const used = movesUsedRef.current

    // 1) Resultado imediato depois do seu lance
    if (g.isCheckmate()) {
      if (lesson.goal === 'mate' || lesson.goal === 'promote') return finish(true, `Xeque-mate em ${used} lances!`)
    }
    const draw = evaluateDraw(g)
    if (draw) {
      if (lesson.goal === 'draw') return finish(true, `Empate garantido (${draw.toLowerCase()}). Defesa perfeita!`)
      return finish(false, `${draw}: empate. ${draw === 'Afogamento' ? 'Cuidado: o rei adversário ficou sem lances sem estar em xeque.' : ''}`)
    }

    // 2) O motor responde (e nos dá a avaliação do ponto de vista dele)
    setStatus('thinking')
    const r = await engine.search(g.fen(), { depth: 16, movetime: 700, tag: 'endgame' })
    if (!alive.current) return
    const line = r.lines[0]
    const oppCp = line ? lineToCp(line) : 0

    if (promoted && lesson.goal === 'promote') {
      if (-oppCp >= 500) return finish(true, `Peão promovido com a posição ganha em ${used} lances!`)
      return finish(false, 'Você promoveu, mas a nova peça se perde ou a posição não ganha mais. Tente de novo.')
    }
    if (lesson.goal === 'draw' && oppCp >= 600) {
      return finish(false, 'A posição ficou perdida. Releia os passos e tente de novo.')
    }
    if ((lesson.goal === 'mate' || lesson.goal === 'promote') && -oppCp < 300 && oppCp < 9000) {
      return finish(false, 'A vantagem escapou (a posição virou empate). Tente de novo.')
    }

    const reply = r.bestMove ? tryMove(g, r.bestMove) : null
    sync()
    if (!reply) {
      setStatus('playing')
      return
    }
    if (g.isCheckmate()) return finish(false, 'Você levou mate.')
    const d2 = evaluateDraw(g)
    if (d2) {
      if (lesson.goal === 'draw') return finish(true, `Empate garantido (${d2.toLowerCase()}).`)
      return finish(false, `${d2}: empate.`)
    }
    if (used >= lesson.maxMoves) {
      if (lesson.goal === 'draw') return finish(true, `Você segurou ${used} lances. Empate garantido!`)
      return finish(false, `Acabaram os ${lesson.maxMoves} lances. Tente ser mais eficiente.`)
    }
    setStatus('playing')
    setMsg('')
  }

  function onMove(m: BoardMove): boolean {
    if (status !== 'playing') return false
    const g = gameRef.current
    if (g.turn() !== me) return false
    let mv
    try {
      mv = g.move({ from: m.from, to: m.to, promotion: m.promotion })
    } catch {
      return false
    }
    setHintArrow(null)
    movesUsedRef.current += 1
    setMovesUsed(movesUsedRef.current)
    sync()
    onMoveAsync(!!mv.promotion).catch(() => {
      setStatus('playing')
      setMsg('Falha ao consultar o motor.')
    })
    return true
  }

  async function hint() {
    if (status !== 'playing') return
    setMsg('Consultando o motor…')
    const r = await engine.search(gameRef.current.fen(), { depth: 16, movetime: 800, tag: 'endgame' })
    if (!alive.current || !r.bestMove) return
    setHintArrow({ startSquare: r.bestMove.slice(0, 2), endSquare: r.bestMove.slice(2, 4), color: 'rgba(233,196,106,0.9)' })
    setMsg('Dica: a seta mostra o melhor lance segundo o motor.')
  }

  function restart() {
    engine.cancel('endgame')
    gameRef.current = new Chess(lesson.fen)
    movesUsedRef.current = 0
    recorded.current = false
    setMovesUsed(0)
    setStatus('playing')
    setMsg('')
    setHintArrow(null)
    sync()
  }

  const inCheck = new Chess(fen).inCheck()
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Todos os finais" onClick={onBack} />
          <h1>{lesson.title}</h1>
          <p className="muted">{lesson.intro}</p>
        </div>
      </header>
      <div className="train-layout">
        <div className="board-col">
          <Board
            fen={fen}
            orientation={me === 'w' ? 'white' : 'black'}
            movable={status === 'playing' ? me : false}
            onMove={onMove}
            lastMove={lastMove}
            arrows={hintArrow ? [hintArrow] : []}
            id="endgame"
          />
        </div>
        <div className="side-col">
          <div className={'card status-card ' + status}>
            <div className="goal-line">
              <Icon name="alvo" size={18} /> <strong>{GOAL_LABEL[lesson.goal]}</strong>
              {lesson.goal === 'draw' ? ` — sobreviva ${lesson.maxMoves} lances` : ` em até ${lesson.maxMoves} lances`}
            </div>
            <div className="turn-line">
              <span className={'turn-dot ' + me} /> Você joga de <strong>{sideName(me)}</strong>, lance {movesUsed} de {lesson.maxMoves}
            </div>
            {status === 'thinking' && <p className="muted">O motor está pensando…</p>}
            {status === 'playing' && inCheck && <p className="warn-text">Você está em xeque!</p>}
            {msg && <p className={'status-msg ' + (status === 'success' ? 'ok-text' : status === 'fail' ? 'bad-text' : '')}>{msg}</p>}
            <div className="actions">
              {status === 'playing' && (
                <button className="btn ghost" onClick={hint}>
                  <Icon name="dica" size={18} /> Dica do motor
                </button>
              )}
              <button className="btn ghost" onClick={restart}>
                ↺ Recomeçar
              </button>
              {status === 'success' && onNext && (
                <button className="btn primary" onClick={onNext}>
                  Próximo final
                </button>
              )}
            </div>
          </div>
          <div className="card">
            <h2 className="h3">Como fazer</h2>
            <ol className="checklist">
              {lesson.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}
