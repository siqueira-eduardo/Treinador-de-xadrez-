// "Ciclos" (método Woodpecker, de Smith e Tikkanen): o mesmo conjunto de puzzles, refeito em ciclos
// cada vez mais rápidos, até os padrões ficarem automáticos. O progresso é salvo a cada puzzle.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board, type BoardMove } from '../Board'
import { BackButton } from '../BackButton'
import { Icon } from '../Icon'
import { Chess, tryMove } from '../../lib/chess'
import { celebrate, feedbackBad, play } from '../../lib/feedback'
import { loadPuzzles, pickPuzzle, type Puzzle } from '../../lib/puzzles'
import { resultBadge } from '../../lib/resultBadge'
import { bumpDaily, getState, update, useStore, type CiclosState } from '../../lib/store'
import { TRAINING_THEMES } from '../../data/themes'

const SIZE = 24
const clockNow = () => Date.now()

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function fmt(ms: number) {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function Cycles() {
  const ciclos = useStore((s) => s.ciclos)
  const rating = useStore((s) => s.puzzle.rating)
  const [all, setAll] = useState<Puzzle[] | null>(null)
  const [playing, setPlaying] = useState(false)
  const [confirmNew, setConfirmNew] = useState(false)

  useEffect(() => {
    loadPuzzles().then(setAll, () => {})
  }, [])

  function createSet() {
    if (!all) return
    const target = Math.round(Math.max(500, Math.min(1700, rating - 150)))
    const seen = new Set<string>()
    const ids: string[] = []
    for (let i = 0; ids.length < SIZE && i < SIZE * 4; i++) {
      const theme = TRAINING_THEMES[i % TRAINING_THEMES.length]
      const p = pickPuzzle(all, target, { theme, seen, spread: 120 }) ?? pickPuzzle(all, target, { seen, spread: 120 })
      if (!p) continue
      seen.add(p.id)
      ids.push(p.id)
    }
    update((d) => {
      d.ciclos = { set: ids, createdAt: new Date().toISOString(), cycle: 1, idx: 0, ok: 0, ms: 0, order: shuffled(ids.length), runs: [] }
    })
    setConfirmNew(false)
  }

  if (playing && ciclos && all) return <CycleRun state={ciclos} all={all} onExit={() => setPlaying(false)} />

  const runs = ciclos?.runs ?? []
  const lastRun = runs[runs.length - 1]
  const goal = lastRun ? lastRun.ms * 0.75 : null
  const maxMs = Math.max(1, ...runs.map((r) => r.ms))

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Desafios" to="/desafios" />
          <h1>Ciclos</h1>
          <p className="muted">
            O método Woodpecker: os mesmos {SIZE} puzzles, refeitos várias vezes e cada vez mais rápido. Na repetição, os padrões táticos deixam de ser
            calculados e passam a ser reconhecidos.
          </p>
        </div>
      </header>
      <div className="lesson-solo">
        {!ciclos ? (
          <section className="card rush-intro">
            <span className="rush-icon">
              <Icon name="ciclo" size={34} />
            </span>
            <ul className="idea-list">
              <li>
                Montamos um conjunto de <strong>{SIZE} puzzles</strong> perto do seu nível, com temas variados.
              </li>
              <li>
                <strong>Ciclo 1:</strong> resolva todos com calma. O tempo e os acertos ficam registrados.
              </li>
              <li>
                <strong>Ciclos seguintes:</strong> os mesmos puzzles, em outra ordem. A meta é terminar mais rápido e errar menos.
              </li>
            </ul>
            <div className="actions">
              <button className="btn primary big" onClick={createSet} disabled={!all}>
                {all ? 'Montar meu conjunto' : 'Carregando puzzles…'}
              </button>
            </div>
          </section>
        ) : (
          <>
            <section className="card cycle-card">
              <div className="cycle-head">
                <strong>Ciclo {ciclos.cycle}</strong>
                <span className="muted">
                  {ciclos.idx} de {ciclos.set.length} feitos
                  {ciclos.idx > 0 ? `, ${fmt(ciclos.ms)}` : ''}
                </span>
              </div>
              <div className="lesson-progress" role="progressbar" aria-label="Progresso do ciclo" aria-valuemin={0} aria-valuemax={ciclos.set.length} aria-valuenow={ciclos.idx}>
                <span style={{ width: `${(ciclos.idx / ciclos.set.length) * 100}%` }} />
              </div>
              {goal && <p className="muted small">Meta deste ciclo: terminar em menos de {fmt(goal)} (25% mais rápido que o anterior).</p>}
              <div className="actions">
                <button className="btn primary big" onClick={() => setPlaying(true)} disabled={!all}>
                  {ciclos.idx > 0 ? `Continuar o ciclo ${ciclos.cycle}` : `Começar o ciclo ${ciclos.cycle}`}
                </button>
              </div>
            </section>
            {runs.length > 0 && (
              <section className="card">
                <h2>Seus ciclos</h2>
                <ul className="cycle-runs" aria-label="Tempo de cada ciclo">
                  {runs.map((r) => (
                    <li key={r.cycle}>
                      <span className="cr-name">Ciclo {r.cycle}</span>
                      <span className="cr-bar" title={`${fmt(r.ms)}, ${r.ok} de ${r.total} certos`}>
                        <span style={{ width: `${Math.max(4, (r.ms / maxMs) * 100)}%` }} />
                      </span>
                      <span className="cr-val">{fmt(r.ms)}</span>
                      <span className="cr-acc muted small">
                        {r.ok}/{r.total}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="muted small">Barras menores são ciclos mais rápidos. O número da direita são os puzzles certos.</p>
              </section>
            )}
            <section className="card">
              {confirmNew ? (
                <>
                  <p>Montar um conjunto novo apaga o progresso destes ciclos. Bom momento: depois de 4 a 7 ciclos, quando o conjunto ficou fácil.</p>
                  <div className="actions">
                    <button className="btn primary" onClick={createSet}>
                      Montar conjunto novo
                    </button>
                    <button className="btn ghost" onClick={() => setConfirmNew(false)}>
                      Manter o atual
                    </button>
                  </div>
                </>
              ) : (
                <button className="link-btn" onClick={() => setConfirmNew(true)}>
                  Trocar de conjunto
                </button>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}

function CycleRun({ state, all, onExit }: { state: CiclosState; all: Puzzle[]; onExit: () => void }) {
  const byId = useMemo(() => new Map(all.map((p) => [p.id, p])), [all])
  const [i, setI] = useState(state.idx)
  const [elapsed, setElapsed] = useState(state.ms)
  const [finished, setFinished] = useState<{ ms: number; ok: number; total: number; faster: boolean } | null>(null)
  const startedAt = useRef(clockNow())
  const base = useRef(state.ms)

  // relógio: conta só com a tela aberta
  useEffect(() => {
    const t = window.setInterval(() => {
      if (!document.hidden && !finished) setElapsed(base.current + clockNow() - startedAt.current)
    }, 250)
    const onVis = () => {
      if (document.hidden) base.current += clockNow() - startedAt.current
      else startedAt.current = clockNow()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [finished])

  const pid = state.set[state.order[i] ?? i]
  const puzzle = pid ? byId.get(pid) : undefined

  function advance(ok: boolean) {
    const ms = base.current + clockNow() - startedAt.current
    const s = getState().ciclos
    if (!s) return
    const nextIdx = i + 1
    const okCount = s.ok + (ok ? 1 : 0)
    if (nextIdx >= s.set.length) {
      const prev = s.runs[s.runs.length - 1]
      const faster = !!prev && ms < prev.ms
      update((d) => {
        if (!d.ciclos) return
        d.ciclos.runs.push({ cycle: d.ciclos.cycle, ms, ok: okCount, total: d.ciclos.set.length, date: new Date().toISOString().slice(0, 10) })
        d.ciclos.cycle += 1
        d.ciclos.idx = 0
        d.ciclos.ok = 0
        d.ciclos.ms = 0
        d.ciclos.order = shuffled(d.ciclos.set.length)
        bumpDaily(d, 'desafios')
      })
      if (faster || !prev) {
        play('record')
        celebrate()
      }
      setFinished({ ms, ok: okCount, total: s.set.length, faster })
      return
    }
    update((d) => {
      if (!d.ciclos) return
      d.ciclos.idx = nextIdx
      d.ciclos.ok = okCount
      d.ciclos.ms = ms
    })
    setI(nextIdx)
  }

  if (finished)
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <BackButton label="Ciclos" onClick={onExit} />
            <h1>Ciclo concluído</h1>
          </div>
        </header>
        <div className="lesson-solo">
          <div className={'card rush-over' + (finished.faster ? ' record' : '')}>
            <div className="label">{finished.faster ? 'Mais rápido que o ciclo anterior' : 'Ciclo registrado'}</div>
            <div className="rush-big">{fmt(finished.ms)}</div>
            <div className="muted">
              {finished.ok} de {finished.total} certos
            </div>
            <div className="actions">
              <button className="btn primary big" onClick={onExit}>
                Ver meus ciclos
              </button>
            </div>
          </div>
        </div>
      </div>
    )

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Ciclos" onClick={onExit} />
          <h1>Ciclo {state.cycle}</h1>
          <p className="muted keep">
            Puzzle {i + 1} de {state.set.length}
          </p>
        </div>
      </header>
      <div className="rush-hud" role="status">
        <span className="rush-clock">
          <Icon name="cronometro" size={20} /> {fmt(elapsed)}
        </span>
        <span className="rush-score">
          <strong>{i + 1}</strong>/{state.set.length}
        </span>
      </div>
      {puzzle ? <CyclePuzzle key={puzzle.id} puzzle={puzzle} onResult={advance} onExit={onExit} /> : <div className="card">Puzzle não encontrado.</div>}
    </div>
  )
}

/** Um puzzle do ciclo: errou, mostra a solução depressa e segue. */
function CyclePuzzle({ puzzle, onResult, onExit }: { puzzle: Puzzle; onResult: (ok: boolean) => void; onExit: () => void }) {
  const [game] = useState(() => new Chess(puzzle.fen))
  const [fen, setFen] = useState(puzzle.fen)
  const [last, setLast] = useState<[string, string] | null>(null)
  const [canMove, setCanMove] = useState(false)
  const [wrongSq, setWrongSq] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const step = useRef(0)
  const failed = useRef(false)
  const timers = useRef<number[]>([])
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }
  const me = puzzle.fen.split(' ')[1] === 'w' ? 'b' : 'w'

  useEffect(() => {
    const list = timers.current
    list.push(
      window.setTimeout(() => {
        const mv = tryMove(game, puzzle.moves[0])
        step.current = 1
        setFen(game.fen())
        if (mv) setLast([mv.from, mv.to])
        setCanMove(true)
      }, 300),
    )
    return () => list.forEach(clearTimeout)
  }, [game, puzzle])

  function onMove(m: BoardMove): boolean {
    if (!canMove) return false
    const uci = m.from + m.to + (m.promotion ?? '')
    const test = new Chess(game.fen())
    const mv = tryMove(test, uci)
    if (!mv) return false
    if (uci === puzzle.moves[step.current] || test.isCheckmate()) {
      tryMove(game, uci)
      setFen(game.fen())
      setLast([mv.from, mv.to])
      step.current += 1
      setCanMove(false)
      if (step.current >= puzzle.moves.length || game.isCheckmate()) {
        play('ok')
        later(() => onResult(!failed.current), 300)
      } else
        later(() => {
          const r = tryMove(game, puzzle.moves[step.current])
          step.current += 1
          setFen(game.fen())
          if (r) setLast([r.from, r.to])
          setCanMove(true)
        }, 250)
      return true
    }
    failed.current = true
    feedbackBad()
    setWrongSq(mv.to)
    setCanMove(false)
    setMsg(`Não é ${mv.san}. A solução:`)
    const rest = puzzle.moves.slice(step.current)
    rest.forEach((u, k) =>
      later(
        () => {
          setWrongSq(null)
          const r = tryMove(game, u)
          setFen(game.fen())
          if (r) setLast([r.from, r.to])
        },
        500 + k * 550,
      ),
    )
    later(() => onResult(false), 700 + rest.length * 550)
    return true
  }

  return (
    <div className="train-layout">
      <div className="board-col">
        <Board
          fen={fen}
          orientation={me === 'w' ? 'white' : 'black'}
          movable={canMove ? me : false}
          onMove={onMove}
          lastMove={last}
          highlights={wrongSq ? { [wrongSq]: { background: 'rgba(224, 93, 68, 0.7)' } } : undefined}
          badge={wrongSq ? resultBadge(wrongSq, false) : null}
          id="ciclo"
        />
      </div>
      <div className="side-col">
        <div className="card status-card">
          <p className="status-msg">
            <span className={'turn-dot ' + me} /> {msg || (canMove ? `Sua vez: ${me === 'w' ? 'brancas' : 'pretas'} jogam.` : 'Olhe o lance do adversário…')}
          </p>
          <div className="actions">
            <button className="btn ghost" onClick={onExit}>
              Pausar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
