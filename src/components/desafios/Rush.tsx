// Corrida (3 minutos) e Sobrevivência (3 vidas), no estilo do Puzzle Storm (Lichess) e do Puzzle Rush (Chess.com):
// puzzles cada vez mais difíceis, sequência de acertos dá tempo extra e erro custa tempo ou uma vida.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Board, type BoardMove } from '../Board'
import { BackButton } from '../BackButton'
import { Icon } from '../Icon'
import { Chess, tryMove } from '../../lib/chess'
import { addDays, todayKey } from '../../lib/date'
import { celebrate, feedbackBad, play } from '../../lib/feedback'
import { loadPuzzles, pickPuzzle, type Puzzle } from '../../lib/puzzles'
import { resultBadge } from '../../lib/resultBadge'
import { bumpDaily, emptyChallenge, getState, update, useStore } from '../../lib/store'
import { THEMES, themeName } from '../../data/themes'

export type RushMode = 'corrida' | 'sobrevivencia'

const DURATION = 180_000
const PENALTY = 10_000
const LIVES = 3
// lances certos seguidos → segundos de bônus (como no Puzzle Storm)
const BONUS: [number, number][] = [
  [5, 3],
  [12, 5],
  [20, 7],
  [30, 10],
]

function bonusAt(combo: number): number {
  const hit = BONUS.find(([n]) => n === combo)
  if (hit) return hit[1]
  return combo > 30 && combo % 10 === 0 ? 10 : 0
}
function nextThreshold(combo: number): { from: number; to: number; secs: number } {
  let from = 0
  for (const [n, secs] of BONUS) {
    if (combo < n) return { from, to: n, secs }
    from = n
  }
  const to = Math.floor(combo / 10) * 10 + 10
  return { from: to - 10, to, secs: 10 }
}

/** relógio (fora do componente: só é chamado em eventos e timers) */
const clockNow = () => Date.now()

const GENERIC = new Set(['middlegame', 'endgame', 'opening', 'short', 'long', 'veryLong', 'oneMove', 'master', 'crushing', 'advantage', 'mate'])
function mainTheme(p: Puzzle) {
  const t = p.themes.find((x) => THEMES[x] && !GENERIC.has(x))
  return t ? themeName(t) : 'Tática'
}

type Toast = { text: string; tone: 'ok' | 'bad'; key: number }
type Result = { score: number; record: boolean; prevBest: number; maxCombo: number; acc: number; hardest: number; misses: Puzzle[] }

export function Rush({ mode }: { mode: RushMode }) {
  const corrida = mode === 'corrida'
  const progress = useStore((s) => s.desafios[mode])
  const rating = useStore((s) => s.puzzle.rating)
  const [all, setAll] = useState<Puzzle[] | null>(null)
  const [err, setErr] = useState('')
  const [phase, setPhase] = useState<'intro' | 'playing' | 'over'>('intro')
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [fen, setFen] = useState('8/8/8/8/8/8/8/8 w - - 0 1')
  const [lastMove, setLastMove] = useState<[string, string] | null>(null)
  const [canMove, setCanMove] = useState(false)
  const [wrongSq, setWrongSq] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [lives, setLives] = useState(LIVES)
  const [left, setLeft] = useState(DURATION)
  const [toast, setToast] = useState<Toast | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [reviewed, setReviewed] = useState(false)
  const [puzzleNo, setPuzzleNo] = useState(0)

  const game = useRef(new Chess())
  const step = useRef(0)
  const index = useRef(0)
  const startAt = useRef(600)
  const seen = useRef(new Set<string>())
  const endsAt = useRef(0)
  const pausedLeft = useRef<number | null>(null)
  const over = useRef(true)
  const stats = useRef({ ok: 0, bad: 0, combo: 0, maxCombo: 0, hardest: 0, score: 0, lives: LIVES })
  const misses = useRef<Puzzle[]>([])
  const timers = useRef<number[]>([])
  const lastSecond = useRef(0)
  const toastKey = useRef(0)

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  useEffect(() => {
    loadPuzzles().then(setAll, () => setErr('Não foi possível carregar os puzzles.'))
    const list = timers.current
    return () => {
      over.current = true
      list.forEach(clearTimeout)
    }
  }, [])

  // relógio (só na corrida); pausa se o celular sair do app
  useEffect(() => {
    if (phase !== 'playing' || !corrida) return
    const tick = window.setInterval(() => {
      if (pausedLeft.current !== null) return
      const ms = endsAt.current - clockNow()
      setLeft(Math.max(0, ms))
      const sec = Math.ceil(ms / 1000)
      if (sec <= 10 && sec > 0 && sec !== lastSecond.current) play('tick')
      lastSecond.current = sec
      if (ms <= 0) finish()
    }, 100)
    const onVis = () => {
      if (document.hidden) pausedLeft.current = endsAt.current - clockNow()
      else if (pausedLeft.current !== null) {
        endsAt.current = clockNow() + pausedLeft.current
        pausedLeft.current = null
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', onVis)
    }
    // finish só lê refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, corrida])

  function showToast(text: string, tone: 'ok' | 'bad') {
    toastKey.current += 1
    setToast({ text, tone, key: toastKey.current })
  }

  function start() {
    if (!all) return
    timers.current.forEach(clearTimeout)
    timers.current = []
    over.current = false
    stats.current = { ok: 0, bad: 0, combo: 0, maxCombo: 0, hardest: 0, score: 0, lives: LIVES }
    misses.current = []
    seen.current = new Set()
    index.current = 0
    startAt.current = Math.round(Math.max(400, Math.min(1000, rating - 450)))
    endsAt.current = clockNow() + DURATION
    pausedLeft.current = null
    lastSecond.current = 0
    setScore(0)
    setCombo(0)
    setLives(LIVES)
    setLeft(DURATION)
    setResult(null)
    setReviewed(false)
    setToast(null)
    setPhase('playing')
    window.scrollTo(0, 0)
    nextPuzzle()
  }

  function nextPuzzle() {
    if (over.current || !all) return
    const target = startAt.current + index.current * (corrida ? 25 : 30)
    const p = pickPuzzle(all, Math.min(2050, target), { seen: seen.current, spread: 60 })
    if (!p) return finish()
    index.current += 1
    setPuzzleNo(index.current)
    seen.current.add(p.id)
    const g = new Chess(p.fen)
    game.current = g
    step.current = 0
    setPuzzle(p)
    setFen(p.fen)
    setLastMove(null)
    setWrongSq(null)
    setCanMove(false)
    later(() => {
      if (over.current) return
      const mv = tryMove(g, p.moves[0])
      step.current = 1
      setFen(g.fen())
      if (mv) setLastMove([mv.from, mv.to])
      setCanMove(true)
    }, 260)
  }

  function onMove(m: BoardMove): boolean {
    const p = puzzle
    if (!p || !canMove || over.current) return false
    const g = game.current
    const uci = m.from + m.to + (m.promotion ?? '')
    const test = new Chess(g.fen())
    const mv = tryMove(test, uci)
    if (!mv) return false
    const s = stats.current
    if (uci === p.moves[step.current] || test.isCheckmate()) {
      tryMove(g, uci)
      setFen(g.fen())
      setLastMove([mv.from, mv.to])
      s.ok += 1
      s.combo += 1
      s.maxCombo = Math.max(s.maxCombo, s.combo)
      setCombo(s.combo)
      const bonus = corrida ? bonusAt(s.combo) : 0
      if (bonus) {
        endsAt.current += bonus * 1000
        showToast(`+${bonus}s`, 'ok')
        play('bonus')
      }
      step.current += 1
      setCanMove(false)
      if (step.current >= p.moves.length || g.isCheckmate()) {
        s.score += 1
        s.hardest = Math.max(s.hardest, p.rating)
        setScore(s.score)
        play('ok')
        later(nextPuzzle, 220)
      } else {
        later(() => {
          if (over.current) return
          const r = tryMove(g, p.moves[step.current])
          step.current += 1
          setFen(g.fen())
          if (r) setLastMove([r.from, r.to])
          setCanMove(true)
        }, 220)
      }
      return true
    }
    // errado: mostra o lance por um instante e passa para o próximo
    s.bad += 1
    s.combo = 0
    setCombo(0)
    misses.current.push(p)
    feedbackBad()
    setFen(test.fen())
    setLastMove([mv.from, mv.to])
    setWrongSq(mv.to)
    setCanMove(false)
    if (corrida) {
      endsAt.current -= PENALTY
      showToast('−10s', 'bad')
    } else {
      s.lives -= 1
      setLives(s.lives)
      if (s.lives <= 0) {
        later(finish, 600)
        return true
      }
    }
    later(nextPuzzle, 600)
    return true
  }

  function finish() {
    if (over.current) return
    over.current = true
    timers.current.forEach(clearTimeout)
    timers.current = []
    setCanMove(false)
    setLeft(0)
    const s = stats.current
    const prev = getState().desafios[mode] ?? emptyChallenge()
    const record = s.score > 0 && s.score > prev.best
    update((d) => {
      const c = { ...emptyChallenge(), ...d.desafios[mode] }
      c.plays += 1
      c.best = Math.max(c.best, s.score)
      c.last = s.score
      c.lastAt = new Date().toISOString()
      c.ok += s.score
      c.total += s.score + misses.current.length
      d.desafios[mode] = c
      bumpDaily(d, 'desafios')
    })
    if (record) {
      play('record')
      celebrate()
    }
    const moves = s.ok + s.bad
    setResult({ score: s.score, record, prevBest: prev.best, maxCombo: s.maxCombo, acc: moves ? Math.round((s.ok / moves) * 100) : 0, hardest: s.hardest, misses: [...misses.current] })
    setPhase('over')
  }

  function reviewMisses(list: Puzzle[]) {
    update((d) => {
      for (const p of list) {
        if (d.review.some((c) => c.id === 'p:' + p.id)) continue
        d.review.push({ id: 'p:' + p.id, kind: 'puzzle', fen: p.fen, moves: p.moves, rating: p.rating, themes: p.themes, box: 0, due: addDays(todayKey(), 1), addedAt: new Date().toISOString() })
      }
    })
    setReviewed(true)
  }

  const title = corrida ? 'Corrida' : 'Sobrevivência'
  const best = progress?.best ?? 0
  const myColor = puzzle ? (puzzle.fen.split(' ')[1] === 'w' ? 'b' : 'w') : 'w'
  const nt = nextThreshold(combo)
  const secs = Math.ceil(left / 1000)
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`

  if (phase === 'intro' || phase === 'over')
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <BackButton label="Desafios" to="/desafios" />
            <h1>{title}</h1>
          </div>
        </header>
        <div className="lesson-solo">
          {phase === 'over' && result ? (
            <div className={'card rush-over' + (result.record ? ' record' : '')}>
              <div className="label">{result.record ? 'Novo recorde!' : 'Fim da rodada'}</div>
              <div className="rush-big">{result.score}</div>
              <div className="muted">{result.score === 1 ? 'puzzle resolvido' : 'puzzles resolvidos'}</div>
              <div className="rush-stats">
                <div>
                  <strong>{result.record ? result.prevBest || '—' : best}</strong>
                  <span>{result.record ? (result.prevBest ? 'recorde anterior' : 'primeira marca') : 'seu recorde'}</span>
                </div>
                <div>
                  <strong>{result.maxCombo}</strong>
                  <span>maior sequência</span>
                </div>
                <div>
                  <strong>{result.acc}%</strong>
                  <span>lances certos</span>
                </div>
                <div>
                  <strong>{result.hardest || '—'}</strong>
                  <span>puzzle mais difícil</span>
                </div>
              </div>
              {result.misses.length > 0 && (
                <div className="rush-misses">
                  <h2 className="h3">Errados nesta rodada</h2>
                  <ul>
                    {result.misses.slice(0, 8).map((p) => (
                      <li key={p.id}>
                        <span>{mainTheme(p)}</span> <span className="muted small">{p.rating}</span>
                      </li>
                    ))}
                  </ul>
                  {reviewed ? (
                    <p className="success-msg">Pronto: eles voltam amanhã em Táticas → Meus erros.</p>
                  ) : (
                    <button className="btn ghost" onClick={() => reviewMisses(result.misses)}>
                      Treinar estes depois (Meus erros)
                    </button>
                  )}
                </div>
              )}
              <div className="actions">
                <button className="btn primary big" onClick={start} disabled={!all}>
                  Jogar de novo
                </button>
                <Link className="btn ghost" to="/desafios">
                  Outros desafios
                </Link>
              </div>
            </div>
          ) : (
            <div className="card rush-intro">
              <span className="rush-icon">
                <Icon name={corrida ? 'cronometro' : 'coracao'} size={34} />
              </span>
              <ul className="idea-list">
                {corrida ? (
                  <>
                    <li>
                      <strong>3 minutos</strong> para resolver o máximo de puzzles. Eles começam fáceis e vão ficando difíceis.
                    </li>
                    <li>
                      Lances certos seguidos dão <strong>tempo extra</strong>: 5 seguidos +3s, 12 +5s, 20 +7s, 30 +10s.
                    </li>
                    <li>
                      Errou: <strong>−10 segundos</strong> e vai para o próximo. Rapidez conta, mas chute custa caro.
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <strong>Sem relógio</strong>: pense com calma em cada puzzle.
                    </li>
                    <li>
                      <strong>3 erros</strong> e acabou. Os puzzles ficam mais difíceis a cada acerto.
                    </li>
                    <li>Bom para treinar a checagem antes de mexer: xeques, capturas e ameaças.</li>
                  </>
                )}
              </ul>
              <p className="muted">
                Seu recorde: <strong>{best}</strong>
                {progress?.plays ? `, em ${progress.plays} ${progress.plays === 1 ? 'rodada' : 'rodadas'}` : ''}
              </p>
              {err && <p className="error-text">{err}</p>}
              <div className="actions">
                <button className="btn primary big" onClick={start} disabled={!all}>
                  {all ? 'Começar' : 'Carregando puzzles…'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    )

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Desafios" to="/desafios" />
          <h1>{title}</h1>
          <p className="muted keep">Recorde: {best}</p>
        </div>
      </header>
      <div className="rush-hud" role="status">
        {corrida ? (
          <span className={'rush-clock' + (secs <= 10 ? ' low' : '')}>
            <Icon name="cronometro" size={20} /> {clock}
          </span>
        ) : (
          <span className="rush-lives" aria-label={`${lives} de ${LIVES} vidas`}>
            {Array.from({ length: LIVES }, (_, i) => (
              <Icon key={i} name="coracao" size={22} className={i < lives ? 'on' : ''} />
            ))}
          </span>
        )}
        <span className="rush-score" aria-label={`${score} resolvidos`}>
          <strong>{score}</strong> resolvidos
        </span>
        <span className="rush-combo" title="Lances certos seguidos">
          <span className="rush-combo-n">{combo}</span>
          <span className="rush-combo-bar">
            <span style={{ width: `${Math.min(100, ((combo - nt.from) / (nt.to - nt.from)) * 100)}%` }} />
          </span>
          {corrida && <span className="rush-combo-next">+{nt.secs}s</span>}
        </span>
      </div>
      <div className="train-layout">
        <div className="board-col">
          <div className="rush-board">
            <Board
              fen={fen}
              orientation={myColor === 'w' ? 'white' : 'black'}
              movable={canMove ? myColor : false}
              onMove={onMove}
              lastMove={lastMove}
              highlights={wrongSq ? { [wrongSq]: { background: 'rgba(224, 93, 68, 0.7)' } } : undefined}
              badge={wrongSq ? resultBadge(wrongSq, false) : null}
              id="rush"
            />
            {toast && (
              <span key={toast.key} className={'rush-toast ' + toast.tone}>
                {toast.text}
              </span>
            )}
          </div>
        </div>
        <div className="side-col">
          <div className="card status-card">
            <p className="status-msg">
              <span className={'turn-dot ' + myColor} /> {canMove ? `Sua vez: ${myColor === 'w' ? 'brancas' : 'pretas'} jogam.` : 'Olhe o lance do adversário…'}
            </p>
            <div className="actions rush-actions">
              <button className="btn ghost" onClick={finish}>
                Encerrar
              </button>
              <span className="muted small">
                Puzzle {puzzleNo}, rating {puzzle?.rating ?? '—'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
