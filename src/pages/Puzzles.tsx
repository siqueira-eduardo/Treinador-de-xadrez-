import { Icon } from '../components/Icon'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Board, type BoardMove } from '../components/Board'
import { Chess, addDays, sideName, todayKey, tryMove, winPercent } from '../lib/chess'
import { engine, lineToCp } from '../lib/engine'
import { loadPuzzles, pickPuzzle, type Puzzle } from '../lib/puzzles'
import { recordPuzzle } from '../lib/puzzleRecord'
import { bumpDaily, getState, nextDue, update, useStore, type ReviewCard } from '../lib/store'
import { THEMES, TRAINING_THEMES, themeName } from '../data/themes'
import { calcTip, explainMove, type Explanation } from '../lib/explain'
import { CalcTip, ExplainBlock, LineStepper } from '../components/Explain'
import { CalcMethod } from '../components/CalcMethod'
import { useLineView } from '../lib/lineview'
import { resultBadge } from '../lib/resultBadge'
import { feedbackBad, feedbackOk } from '../lib/feedback'

type Mode = 'adaptativo' | 'tema' | 'erros'

type Exercise =
  | { kind: 'puzzle'; puzzle: Puzzle; card?: ReviewCard }
  | { kind: 'game'; card: ReviewCard }

type Status = 'playing' | 'checking' | 'solved' | 'failed' | 'empty'

/** Próximo exercício: carta vencida (modo erros) ou puzzle perto do seu rating. */
function chooseExercise(all: Puzzle[], byId: Map<string, Puzzle>, mode: Mode, theme: string): Exercise | null {
  const s = getState()
  if (mode !== 'erros') {
    const p = pickPuzzle(all, s.puzzle.rating, { theme: mode === 'tema' ? theme : undefined, seen: new Set(s.puzzle.seen) })
    return p ? { kind: 'puzzle', puzzle: p } : null
  }
  const card = s.review.filter((c) => c.due <= todayKey()).sort((a, b) => a.due.localeCompare(b.due))[0]
  if (!card) return null
  if (card.kind === 'game') return { kind: 'game', card }
  const p = byId.get(card.id.replace(/^p:/, '')) ?? (card.moves ? { id: card.id, fen: card.fen, moves: card.moves, rating: card.rating ?? 1000, themes: card.themes ?? [] } : null)
  return p ? { kind: 'puzzle', puzzle: p, card } : null
}

function startFen(e: Exercise): string {
  return e.kind === 'puzzle' ? e.puzzle.fen : e.card.fen
}

function firstMessage(e: Exercise): string {
  if (e.kind === 'puzzle') return ''
  return `Posição de uma partida sua. Você jogou ${e.card.label ?? 'um lance ruim'} aqui. Encontre o melhor lance para as ${sideName(new Chess(e.card.fen).turn())}.`
}

export default function Puzzles() {
  const [params, setParams] = useSearchParams()
  const mode: Mode = params.get('modo') === 'erros' ? 'erros' : params.get('tema') ? 'tema' : (params.get('modo') as Mode) || 'adaptativo'
  const theme = params.get('tema') ?? ''
  const [all, setAll] = useState<Puzzle[] | null>(null)
  const [err, setErr] = useState('')
  const puzzleState = useStore((s) => s.puzzle)
  const reviewCards = useStore((s) => s.review)

  useEffect(() => {
    loadPuzzles()
      .then(setAll)
      .catch((e) => setErr(String(e.message ?? e)))
  }, [])

  const dueCards = useMemo(() => reviewCards.filter((c) => c.due <= todayKey()), [reviewCards])

  function setMode(m: Mode, t?: string) {
    const p = new URLSearchParams()
    if (m === 'erros') p.set('modo', 'erros')
    else if (m === 'tema') p.set('tema', t || TRAINING_THEMES[0])
    setParams(p)
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Táticas</h1>
          <p className="muted">Tática decide a maioria das partidas até 1500. Calcule a linha inteira antes de mexer a peça.</p>
        </div>
        <div className="rating-badge" title="Seu rating de puzzles">
          <span className="label">Puzzles</span>
          <strong>{puzzleState.rating}</strong>
        </div>
      </header>

      <div className="tabs">
        <button className={'tab' + (mode === 'adaptativo' ? ' on' : '')} onClick={() => setMode('adaptativo')}>
          Adaptativo
        </button>
        <button className={'tab' + (mode === 'tema' ? ' on' : '')} onClick={() => setMode('tema', theme || undefined)}>
          Por tema
        </button>
        <button className={'tab' + (mode === 'erros' ? ' on' : '')} onClick={() => setMode('erros')}>
          Meus erros {dueCards.length > 0 && <span className="badge">{dueCards.length}</span>}
        </button>
      </div>

      {mode === 'tema' && (
        <div className="chips theme-picker">
          {TRAINING_THEMES.map((t) => (
            <button key={t} className={'chip' + (t === theme ? ' on' : '')} onClick={() => setMode('tema', t)}>
              {themeName(t)}
              {puzzleState.themes[t] && puzzleState.themes[t].a > 0 && (
                <span className="chip-stat">{Math.round((puzzleState.themes[t].s / puzzleState.themes[t].a) * 100)}%</span>
              )}
            </button>
          ))}
        </div>
      )}

      {err && <div className="card error">{err}</div>}
      {!all && !err && <div className="card">Carregando puzzles…</div>}
      {all && <Trainer key={mode + theme} all={all} mode={mode} theme={theme} />}
    </div>
  )
}

function Trainer({ all, mode, theme }: { all: Puzzle[]; mode: Mode; theme: string }) {
  const byId = useMemo(() => new Map(all.map((p) => [p.id, p])), [all])
  const [first] = useState(() => chooseExercise(all, byId, mode, theme))
  const [ex, setEx] = useState<Exercise | null>(first)
  const [fen, setFen] = useState(() => (first ? startFen(first) : ''))
  const [lastMove, setLastMove] = useState<[string, string] | null>(null)
  const [status, setStatus] = useState<Status>(first ? 'playing' : 'empty')
  const [msg, setMsg] = useState(() => (first ? firstMessage(first) : ''))
  const [hint, setHint] = useState<string | null>(null)
  const [wrongSq, setWrongSq] = useState<string | null>(null)
  const [delta, setDelta] = useState<number | null>(null)
  const [sessionStats, setSession] = useState({ ok: 0, total: 0 })
  const [failedShown, setFailedShown] = useState(false)
  const [why, setWhy] = useState<{ key: number; ex?: Explanation | null; tip?: string; failed?: boolean } | null>(null)
  const whyId = useRef(0)
  const lines = useLineView()
  const closeLine = lines.close
  const gameRef = useRef<Chess>(new Chess())
  const stepRef = useRef(0)
  const failedRef = useRef(false)
  const recordedRef = useRef(false)
  const timers = useRef<number[]>([])

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout)
      engine.cancel('review')
      engine.cancel('why')
    },
    [],
  )

  /** "Por que não funciona": explica o lance errado com o motor. */
  function explainWrong(fenBefore: string, uci: string) {
    const id = ++whyId.current
    engine.cancel('why')
    setWhy({ key: id })
    explainMove(fenBefore, uci, { depth: 12, tag: 'why' })
      .then((e) => id === whyId.current && setWhy({ key: id, ex: e, tip: calcTip(e, null, fenBefore, uci) }))
      .catch(() => id === whyId.current && setWhy({ key: id, failed: true }))
  }

  const sync = () => setFen(gameRef.current.fen())

  /** Põe o exercício no tabuleiro; nos puzzles, o adversário joga primeiro. */
  const begin = useCallback((e: Exercise | null) => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    failedRef.current = false
    recordedRef.current = false
    stepRef.current = 0
    if (!e) return
    const g = new Chess(startFen(e))
    gameRef.current = g
    if (e.kind !== 'puzzle') return
    timers.current.push(
      window.setTimeout(() => {
        const m = tryMove(g, e.puzzle.moves[0])
        stepRef.current = 1
        if (m) setLastMove([m.from, m.to])
        setFen(g.fen())
        setMsg(`Sua vez: encontre o melhor lance para as ${sideName(g.turn())}.`)
      }, 500),
    )
  }, [])

  // o primeiro exercício já vem no estado inicial; aqui só começa a jogada
  useEffect(() => {
    begin(first)
  }, [begin, first])

  function next() {
    const e = chooseExercise(all, byId, mode, theme)
    setHint(null)
    setWrongSq(null)
    setDelta(null)
    whyId.current++
    engine.cancel('why')
    setWhy(null)
    closeLine()
    setFailedShown(false)
    setLastMove(null)
    setEx(e)
    setFen(e ? startFen(e) : '')
    setStatus(e ? 'playing' : 'empty')
    setMsg(e ? firstMessage(e) : '')
    begin(e)
  }

  function record(ok: boolean) {
    if (recordedRef.current || !ex) return
    recordedRef.current = true
    setSession((st) => ({ ok: st.ok + (ok ? 1 : 0), total: st.total + 1 }))
    update((d) => {
      if (ex.card) {
        // revisão (repetição espaçada)
        const c = d.review.find((x) => x.id === ex.card!.id)
        if (c) {
          if (ok) {
            c.box += 1
            c.due = nextDue(c.box)
          } else {
            c.box = 0
            c.due = addDays(todayKey(), 1)
          }
          // cartas dominadas saem da fila (e a remoção vale também nos outros aparelhos)
          if (c.box >= 5) {
            d.review = d.review.filter((x) => x.id !== c.id)
            d.removed[c.id] = new Date().toISOString()
          }
        }
        bumpDaily(d, 'mistakes')
        return
      }
      if (ex.kind !== 'puzzle') return
      setDelta(recordPuzzle(d, ex.puzzle, ok))
    })
  }

  function onMove(m: BoardMove): boolean {
    if (!ex || status !== 'playing') return false
    const g = gameRef.current
    const uci = m.from + m.to + (m.promotion ?? '')
    if (ex.kind === 'game') return onGameMove(g, uci)

    const expected = ex.puzzle.moves[stepRef.current]
    const test = new Chess(g.fen())
    const mv = tryMove(test, uci)
    if (!mv) return false
    // Qualquer lance que dê xeque-mate também vale (como no Lichess)
    const correct = uci === expected || test.isCheckmate()
    if (correct) {
      tryMove(g, uci)
      setLastMove([m.from, m.to])
      sync()
      setHint(null)
      whyId.current++
      setWhy(null)
      stepRef.current += 1
      if (stepRef.current >= ex.puzzle.moves.length || g.isCheckmate()) {
        finish(true)
        return true
      }
      setMsg('Isso! Continue…')
      later(() => {
        const reply = tryMove(g, ex.puzzle.moves[stepRef.current])
        stepRef.current += 1
        if (reply) setLastMove([reply.from, reply.to])
        sync()
        setMsg(`Boa. Agora o próximo lance das ${sideName(g.turn())}.`)
      }, 400)
      return true
    }
    // errado: mostra o lance, explica por que não funciona e desfaz
    explainWrong(g.fen(), uci)
    tryMove(g, uci)
    setLastMove([m.from, m.to])
    sync()
    setWrongSq(m.to)
    if (!failedRef.current) {
      failedRef.current = true
      setFailedShown(true)
      record(false)
    }
    setMsg('Não é esse. Tente de novo ou veja a solução.')
    feedbackBad()
    later(() => {
      g.undo()
      setWrongSq(null)
      setLastMove(null)
      sync()
    }, 700)
    return true
  }

  function onGameMove(g: Chess, uci: string): boolean {
    if (ex?.kind !== 'game') return false
    const card = ex.card
    const before = g.fen()
    const mv = tryMove(g, uci)
    if (!mv) return false
    setLastMove([mv.from, mv.to])
    sync()
    if (uci === card.best || g.isCheckmate()) {
      setMsg(uci === card.best ? 'Exato! Esse era o melhor lance.' : 'Xeque-mate! Perfeito.')
      finishReview(true)
      return true
    }
    setStatus('checking')
    setMsg('Conferindo seu lance com o motor…')
    engine
      .search(g.fen(), { depth: 12, tag: 'review' })
      .then((r) => {
        const line = r.lines[0]
        const opp = line ? lineToCp(line) : 0
        const mine = -opp
        const best = card.bestCp ?? 0
        const ok = winPercent(best) - winPercent(mine) < 6
        if (ok) {
          setMsg('Também é um ótimo lance! O motor concorda.')
          finishReview(true)
        } else {
          setMsg('Esse lance não resolve. Tente de novo ou veja a solução.')
          explainWrong(before, uci)
          if (!failedRef.current) {
            failedRef.current = true
            setFailedShown(true)
            record(false)
          }
          setWrongSq(mv.to)
          setStatus('playing')
          later(() => {
            g.load(before)
            setWrongSq(null)
            setLastMove(null)
            sync()
          }, 800)
        }
      })
      .catch(() => {
        setStatus('playing')
        setMsg('Não consegui consultar o motor. Tente de novo.')
        g.load(before)
        sync()
      })
    return true
  }

  function finishReview(ok: boolean) {
    if (!failedRef.current) feedbackOk()
    setStatus(failedRef.current ? 'failed' : 'solved')
    if (!failedRef.current) record(ok)
  }

  function finish(ok: boolean) {
    const realOk = ok && !failedRef.current
    if (realOk) feedbackOk()
    setStatus(realOk ? 'solved' : 'failed')
    setMsg(realOk ? 'Resolvido!' : 'Resolvido — mas conta como erro (houve tentativa errada ou dica).')
    record(realOk)
  }

  function showHint() {
    if (!ex || status !== 'playing') return
    const expected = ex.kind === 'puzzle' ? ex.puzzle.moves[stepRef.current] : ex.card.best
    if (!expected) return
    setHint(expected.slice(0, 2))
    if (!failedRef.current) {
      failedRef.current = true
      setFailedShown(true)
      record(false)
    }
    setMsg('Dica: mova a peça destacada. (Usar dica conta como erro.)')
  }

  function showSolution() {
    if (!ex) return
    if (!failedRef.current) {
      failedRef.current = true
      setFailedShown(true)
      record(false)
    }
    setHint(null)
    setStatus('failed')
    const g = gameRef.current
    if (ex.kind === 'game') {
      if (ex.card.best) {
        g.load(ex.card.fen)
        const mv = tryMove(g, ex.card.best)
        if (mv) setLastMove([mv.from, mv.to])
        sync()
        setMsg(`A solução era ${mv?.san ?? ex.card.best}.`)
      }
      return
    }
    const rest = ex.puzzle.moves.slice(stepRef.current)
    setMsg('Solução:')
    const sans: string[] = []
    rest.forEach((u, i) => {
      later(() => {
        const mv = tryMove(g, u)
        if (mv) {
          sans.push(mv.san)
          setLastMove([mv.from, mv.to])
          setMsg('Solução: ' + sans.join(' '))
        }
        sync()
      }, 600 * (i + 1))
    })
    stepRef.current = ex.puzzle.moves.length
  }

  if (status === 'empty') {
    return (
      <div className="card empty">
        {mode === 'erros' ? (
          <>
            <h2>Nenhum erro para revisar hoje</h2>
            <p className="muted">
              Puzzles que você errar e erros das suas partidas analisadas entram aqui, em repetição espaçada (1, 3, 7, 14, 30 dias).
            </p>
            <Link className="btn primary" to="/taticas">
              Fazer puzzles
            </Link>
          </>
        ) : (
          <p>Não encontrei puzzles para esse filtro.</p>
        )}
      </div>
    )
  }

  if (!ex) return <div className="card">Preparando…</div>

  const orientation =
    ex.kind === 'puzzle' ? (new Chess(ex.puzzle.fen).turn() === 'w' ? 'black' : 'white') : new Chess(ex.card.fen).turn() === 'w' ? 'white' : 'black'
  const myColor = orientation === 'white' ? 'w' : 'b'
  const highlights: Record<string, CSSProperties> = {}
  if (hint) highlights[hint] = { boxShadow: 'inset 0 0 0 4px #e9c46a' }
  if (wrongSq) highlights[wrongSq] = { background: 'rgba(224, 93, 68, 0.7)' }
  const done = status === 'solved' || status === 'failed'
  const puzzle = ex.kind === 'puzzle' ? ex.puzzle : null

  return (
    <div className="train-layout">
      <div className="board-col">
        <Board
          fen={lines.board?.fen ?? (fen || (ex.kind === 'puzzle' ? ex.puzzle.fen : ex.card.fen))}
          orientation={orientation}
          movable={status === 'playing' && !lines.view ? myColor : false}
          onMove={onMove}
          lastMove={lines.board ? lines.board.lastMove : lastMove}
          highlights={lines.board ? undefined : highlights}
          badge={lines.board ? null : wrongSq ? resultBadge(wrongSq, false) : status === 'solved' ? resultBadge(lastMove?.[1], true) : null}
          id="puzzle"
        />
        {lines.view && <LineStepper view={lines.view} setIdx={lines.setIdx} onClose={lines.close} />}
      </div>
      <div className="side-col">
        <div className={'card status-card ' + status}>
          <div className="turn-line soft">
            <span className={'turn-dot ' + myColor} /> Você joga de <strong>{sideName(myColor)}</strong>
          </div>
          <p className="status-msg">{msg || 'Aguarde o lance do adversário…'}</p>
          {status === 'solved' && <div className="result ok">✓ Correto!</div>}
          {status === 'failed' && <div className="result bad">✗ Vamos revisar este depois</div>}
          {delta !== null && (
            <div className={'delta ' + (delta >= 0 ? 'up' : 'down')}>
              Rating de puzzles: {delta >= 0 ? '+' : ''}
              {delta}
            </div>
          )}
          <div className="actions">
            {!done && (
              <>
                <button className="btn ghost" onClick={showHint} disabled={status !== 'playing'}>
                  <Icon name="dica" size={18} /> Dica
                </button>
                <button className="btn ghost" onClick={showSolution}>
                  Ver solução
                </button>
              </>
            )}
            {(done || failedShown) && (
              <button className="btn primary" onClick={next}>
                Próximo puzzle
              </button>
            )}
          </div>
          {why && (
            <div className="explain">
              <ExplainBlock label="Por que não funciona" ex={why.ex} tone="bad" onShowLine={lines.open} loading={why.failed ? false : undefined} />
              {why.tip && <CalcTip tip={why.tip} />}
            </div>
          )}
        </div>

        {puzzle && (
          <div className="card info-card">
            <div className="info-row">
              <span className="label">Puzzle</span>
              <span>{done ? <strong>{puzzle.rating}</strong> : 'rating oculto'}</span>
            </div>
            {(done || mode === 'tema') && (
              <div className="theme-list">
                {puzzle.themes
                  .filter((t) => THEMES[t] && !['middlegame', 'opening', 'endgame', 'mate'].includes(t))
                  .slice(0, 4)
                  .map((t) => (
                    <div key={t} className="theme-item">
                      <strong>{themeName(t)}</strong>
                      <span className="muted small">{THEMES[t].desc}</span>
                    </div>
                  ))}
              </div>
            )}
            {done && (
              <a className="small link" href={`https://lichess.org/training/${puzzle.id}`} target="_blank" rel="noreferrer">
                Ver no Lichess ↗
              </a>
            )}
          </div>
        )}

        <div className="card session-card">
          <div className="info-row">
            <span className="label">Nesta sessão</span>
            <span>
              {sessionStats.ok}/{sessionStats.total} certos
            </span>
          </div>
          <p className="muted small">
            Dica de treino: não tenha pressa. Antes de mover, olhe <em>todos</em> os xeques, capturas e ameaças, dos dois lados.
          </p>
          <CalcMethod compact />
        </div>
        <Link className="card challenge-card ch-corrida" to="/desafios/corrida">
          <span className="ch-icon">
            <Icon name="cronometro" size={26} />
          </span>
          <span className="ch-body">
            <strong>Corrida de puzzles</strong>
            <span className="muted small">3 minutos, puzzles cada vez mais difíceis. Treine a velocidade dos padrões.</span>
          </span>
          <Icon name="proximo" size={20} className="ch-go" />
        </Link>
      </div>
    </div>
  )
}
