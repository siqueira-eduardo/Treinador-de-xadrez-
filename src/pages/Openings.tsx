import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Board, type BoardMove } from '../components/Board'
import { MoveList } from '../components/MoveList'
import { LineStepper, WhyBlock } from '../components/Explain'
import { Chess, todayKey } from '../lib/chess'
import { bumpDaily, nextDue, update, useStore } from '../lib/store'
import { OPENINGS, OPENING_GROUPS, type OpeningLine } from '../data/openings'
import { OPENING_LESSONS, type OpeningLesson } from '../data/openingLessons'
import { scrollToBoard, useTopOnMount } from '../lib/ui'
import { useJudge } from '../lib/judge'
import { useLineView } from '../lib/lineview'
import { BackButton } from '../components/BackButton'
import { resultBadge } from '../lib/resultBadge'
import { buzz, celebrate, feedbackBad, play } from '../lib/feedback'

type Mode = 'aula' | 'treinar'

const IDEA = 'rgba(91,160,255,0.85)'
const ANSWER = 'rgba(129,182,76,0.9)'

export default function Openings() {
  const progress = useStore((s) => s.openings)
  const [sel, setSel] = useState<{ line: OpeningLine; mode: Mode } | null>(null)
  const [queue, setQueue] = useState<string[]>([])
  const [params] = useSearchParams()
  const grupo = params.get('grupo')

  // ?grupo=fischer (vindo da área Fischer): rola até o grupo
  useEffect(() => {
    if (!grupo || sel) return
    document.getElementById('grupo-' + grupo)?.scrollIntoView({ block: 'start' })
  }, [grupo, sel])

  const today = todayKey()
  const dueLines = OPENINGS.filter((l) => progress[l.id] && progress[l.id].due <= today)
  const newLines = OPENINGS.filter((l) => !progress[l.id])

  function startQueue(ids: string[]) {
    if (!ids.length) return
    const [first, ...rest] = ids
    setQueue(rest)
    // linha nova começa pela aula; linha conhecida, pelo treino
    setSel({ line: OPENINGS.find((l) => l.id === first)!, mode: progress[first] ? 'treinar' : 'aula' })
  }

  if (sel) {
    return (
      <LineTrainer
        key={sel.line.id + sel.mode}
        line={sel.line}
        mode={sel.mode}
        onMode={(m) => setSel({ ...sel, mode: m })}
        onBack={() => {
          setSel(null)
          setQueue([])
        }}
        nextLabel={queue.length ? `Próxima linha (${queue.length} restantes)` : undefined}
        onNext={queue.length ? () => startQueue(queue) : undefined}
      />
    )
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Aberturas</h1>
          <p className="muted">
            Um repertório pequeno e sólido. Cada linha tem uma <strong>aula</strong>: você descobre os lances no tabuleiro, entende a ideia de cada um
            e só depois treina de memória.
          </p>
        </div>
      </header>

      <section className="card principles">
        <h2>Princípios de abertura</h2>
        <ol className="checklist">
          <li>Controle o centro com peões (e4, d4 / e5, d5).</li>
          <li>Desenvolva cavalos e bispos antes de mexer a dama.</li>
          <li>Faça o roque cedo — rei seguro primeiro.</li>
          <li>Não mova a mesma peça duas vezes sem motivo.</li>
          <li>Ligue as torres e coloque-as em colunas abertas.</li>
        </ol>
        <div className="actions">
          <button className="btn primary" disabled={!dueLines.length && !newLines.length} onClick={() => startQueue([...dueLines, ...newLines.slice(0, 2)].map((l) => l.id))}>
            {dueLines.length ? `Revisar ${dueLines.length} linha(s) de hoje` : newLines.length ? 'Aprender 2 linhas novas' : 'Tudo revisado hoje ✓'}
          </button>
        </div>
      </section>

      <nav className="group-nav" aria-label="Grupos de aberturas">
        {OPENING_GROUPS.map((g) => (
          <button
            key={g.id}
            className={'chip' + (g.id === 'fischer' ? ' fischer' : '')}
            onClick={() => document.getElementById('grupo-' + g.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            {GROUP_SHORT[g.id]}
          </button>
        ))}
      </nav>

      {OPENING_GROUPS.map((g) => (
        <section key={g.id} id={'grupo-' + g.id} className="card group-section">
          <h2>{g.title}</h2>
          <p className="muted">{g.intro}</p>
          <div className="line-list">
            {OPENINGS.filter((l) => l.group === g.id).map((l) => {
              const p = progress[l.id]
              const due = p && p.due <= today
              return (
                <div key={l.id} className="line-item">
                  <div className="line-info">
                    <strong>{l.name}</strong>
                    <span className="muted small">{previewMoves(l.moves, 6)}</span>
                    <span className="small">
                      {!p ? <span className="tag new">nova</span> : due ? <span className="tag due">revisar hoje</span> : <span className="tag ok">nível {p.box}</span>}
                    </span>
                  </div>
                  <div className="line-actions">
                    <button className={'btn ' + (p ? 'ghost' : 'primary')} onClick={() => setSel({ line: l, mode: 'aula' })}>
                      Aula
                    </button>
                    <button className={'btn ' + (p ? 'primary' : 'ghost')} onClick={() => setSel({ line: l, mode: 'treinar' })}>
                      Treinar
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

const GROUP_SHORT: Record<OpeningLine['group'], string> = {
  brancas: 'De brancas (1.e4)',
  'pretas-e4': 'Pretas contra 1.e4',
  'pretas-d4': 'Pretas contra 1.d4',
  armadilhas: 'Armadilhas',
  fischer: 'Repertório do Fischer',
}

function previewMoves(moves: string[], n: number) {
  const out: string[] = []
  for (let i = 0; i < Math.min(n, moves.length); i++) out.push(i % 2 === 0 ? `${i / 2 + 1}.${moves[i]}` : moves[i])
  return out.join(' ') + (moves.length > n ? ' …' : '')
}

/** "5.O-O" / "4...dxc6" */
function moveLabel(moves: string[], ply: number) {
  const n = Math.floor(ply / 2) + 1
  return `${n}${ply % 2 === 0 ? '.' : '...'}${moves[ply]}`
}

type Built = { fens: string[]; moves: { from: string; to: string; uci: string }[] }

function buildLine(line: OpeningLine): Built {
  const g = new Chess()
  const fens = [g.fen()]
  const moves: Built['moves'] = []
  for (const m of line.moves) {
    const mv = g.move(m)
    fens.push(g.fen())
    moves.push({ from: mv.from, to: mv.to, uci: mv.from + mv.to + (mv.promotion ?? '') })
  }
  return { fens, moves }
}

function toArrows(list: string[] | undefined, color = IDEA) {
  return (list ?? []).map((a) => ({ startSquare: a.slice(0, 2), endSquare: a.slice(2, 4), color }))
}

function LineTrainer(props: { line: OpeningLine; mode: Mode; onMode: (m: Mode) => void; onBack: () => void; onNext?: () => void; nextLabel?: string }) {
  useTopOnMount()
  const { line, mode, onMode, onBack } = props
  const lesson = OPENING_LESSONS[line.id]
  const notes = useMemo(() => ({ ...line.notes, ...(lesson?.notes ?? {}) }), [line, lesson])
  const built = useMemo(() => buildLine(line), [line])
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Todas as aberturas" onClick={onBack} />
          <h1>{line.name}</h1>
          <p className="muted">{line.summary}</p>
        </div>
      </header>
      <div className="tabs">
        <button className={'tab' + (mode === 'aula' ? ' on' : '')} onClick={() => onMode('aula')}>
          Aula
        </button>
        <button className={'tab' + (mode === 'treinar' ? ' on' : '')} onClick={() => onMode('treinar')}>
          Treinar de memória
        </button>
      </div>
      {mode === 'aula' ? (
        <LessonMode line={line} lesson={lesson} notes={notes} built={built} onTrain={() => onMode('treinar')} />
      ) : (
        <TrainMode {...props} notes={notes} built={built} lesson={lesson} />
      )}
    </div>
  )
}

/* ───────────── Aula guiada ───────────── */

type Feedback = { kind: 'ok' | 'shown' | 'wrong'; text: string } | null

function LessonMode({ line, lesson, notes, built, onTrain }: { line: OpeningLine; lesson?: OpeningLesson; notes: Record<number, string>; built: Built; onTrain: () => void }) {
  const [stage, setStage] = useState<'intro' | 'moves' | 'end'>('intro')
  const [ply, setPly] = useState(0)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [hint, setHint] = useState(0) // 0 nada, 1 texto, 2 peça destacada
  const [wrongs, setWrongs] = useState(0) // erros neste lance
  const [wrongSq, setWrongSq] = useState<string | null>(null)
  const [score, setScore] = useState({ alone: 0, asked: 0 })
  const [shownFen, setShownFen] = useState<string | null>(null)
  const { why, judge, clear } = useJudge('aula')
  const lines = useLineView()
  const timers = useRef<number[]>([])
  const counted = useRef(false)
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const total = line.moves.length
  const mine = (p: number) => (p % 2 === 0 ? 'w' : 'b') === line.side
  const asking = stage === 'moves' && ply < total && mine(ply) && !feedbackDone(feedback)
  const sideName = line.side === 'w' ? 'brancas' : 'pretas'
  const oppName = line.side === 'w' ? 'pretas' : 'brancas'

  function feedbackDone(f: Feedback) {
    return f?.kind === 'ok' || f?.kind === 'shown'
  }

  function resetAsk() {
    setFeedback(null)
    setHint(0)
    setWrongs(0)
    setWrongSq(null)
    clear()
    lines.close()
  }

  function advance() {
    // joga o próximo lance (do adversário) ou segue para a próxima pergunta
    resetAsk()
    if (ply >= total) {
      setStage('end')
      if (!counted.current) {
        counted.current = true
        update((d) => bumpDaily(d, 'openings'))
      }
      return
    }
    if (!mine(ply)) setPly(ply + 1)
    scrollToBoard()
  }

  function onMove(m: BoardMove): boolean {
    if (!asking) return false
    const fen = built.fens[ply]
    const expected = built.moves[ply]
    const test = new Chess(fen)
    let mv
    try {
      mv = test.move({ from: m.from, to: m.to, promotion: m.promotion })
    } catch {
      return false
    }
    if (mv.san === line.moves[ply] || (mv.from === expected.from && mv.to === expected.to)) {
      clear()
      lines.close()
      setPly(ply + 1)
      setFeedback({ kind: 'ok', text: wrongs || hint ? 'Isso! Agora você sabe por quê:' : 'Isso! Você achou sozinho.' })
      buzz(15)
      setScore((s) => ({ alone: s.alone + (wrongs || hint ? 0 : 1), asked: s.asked + 1 }))
      setWrongSq(null)
      return true
    }
    // errado: mostra o lance, explica e volta
    const n = wrongs + 1
    setWrongs(n)
    setWrongSq(m.to)
    setShownFen(test.fen())
    setFeedback({ kind: 'wrong', text: n >= 2 ? `Não é ${mv.san}. A seta verde mostra o lance certo.` : `${mv.san} não é o lance desta aula. Tente de novo.` })
    feedbackBad()
    if (hint < 1) setHint(1)
    judge(fen, mv.from + mv.to + (mv.promotion ?? ''), expected.uci)
    timers.current.push(
      window.setTimeout(() => {
        setShownFen(null)
        setWrongSq(null)
      }, 900),
    )
    return true
  }

  function showMove() {
    clear()
    lines.close()
    setPly(ply + 1)
    setFeedback({ kind: 'shown', text: 'O lance é este:' })
    setScore((s) => ({ ...s, asked: s.asked + 1 }))
  }

  function back() {
    resetAsk()
    setStage('moves')
    setPly((p) => Math.max(0, p - 1))
  }

  function restart() {
    resetAsk()
    setStage('intro')
    setPly(0)
    setScore({ alone: 0, asked: 0 })
  }

  const fen = lines.board?.fen ?? shownFen ?? built.fens[ply]
  const lastMove: [string, string] | null = lines.board ? lines.board.lastMove : ply > 0 ? [built.moves[ply - 1].from, built.moves[ply - 1].to] : null
  let arrows: ReturnType<typeof toArrows> = []
  if (!lines.board) {
    if (asking) arrows = wrongs >= 2 ? [{ startSquare: built.moves[ply].from, endSquare: built.moves[ply].to, color: ANSWER }] : []
    else arrows = toArrows(lesson?.arrows?.[ply - 1])
  }
  const highlights: Record<string, CSSProperties> = {}
  if (wrongSq) highlights[wrongSq] = { background: 'rgba(224, 93, 68, 0.7)' }
  if (asking && hint >= 2) highlights[built.moves[ply].from] = { boxShadow: 'inset 0 0 0 4px rgba(91,160,255,0.95)' }

  const lastNote = ply > 0 ? notes[ply - 1] : ''
  const hintText = lesson?.hints?.[ply] ?? 'Pense no princípio: centro, desenvolvimento, rei seguro.'
  const nextIsMine = ply < total && mine(ply)

  return (
    <div className="train-layout">
      <div className="board-col">
        <Board
          fen={fen}
          orientation={line.side === 'w' ? 'white' : 'black'}
          movable={asking && !lines.board ? line.side : false}
          onMove={onMove}
          lastMove={lastMove}
          arrows={arrows}
          highlights={highlights}
          badge={lines.board ? null : resultBadge(wrongSq, false)}
          id="opening"
        />
        {lines.view ? (
          <LineStepper view={lines.view} setIdx={lines.setIdx} onClose={lines.close} />
        ) : (
          stage === 'moves' && (
            <div className="nav-btns">
              <button className="btn ghost" onClick={restart} aria-label="Recomeçar a aula">
                <Icon name="inicio" />
              </button>
              <button className="btn ghost" onClick={back} disabled={ply === 0} aria-label="Voltar um lance">
                <Icon name="anterior" />
              </button>
            </div>
          )
        )}
      </div>
      <div className="side-col">
        <div className="card status-card aula-card">
          {stage === 'intro' && (
            <>
              <div className="label">Aula · {total} lances</div>
              <h2 className="lesson-goal">{lesson?.goal ?? line.summary}</h2>
              {lesson && (
                <>
                  <h3 className="lesson-sub">As ideias principais</h3>
                  <ul className="idea-list">
                    {lesson.ideas.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </>
              )}
              <p className="muted small">
                Nos lances das {sideName}, <strong>você</strong> tenta achar o lance no tabuleiro. Errou? Eu explico por que não funciona. Os lances das{' '}
                {oppName} eu jogo e explico.
              </p>
              <button
                className="btn primary big"
                onClick={() => {
                  setStage('moves')
                  scrollToBoard()
                }}
              >
                Começar a aula
              </button>
            </>
          )}

          {stage === 'moves' && (
            <>
              <div
                className="lesson-progress"
                role="progressbar"
                aria-label="Progresso da linha"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={ply}
                aria-valuetext={`Lance ${ply} de ${total}`}
              >
                <span style={{ width: `${(ply / total) * 100}%` }} />
              </div>
              {feedback?.kind === 'ok' && <div className="result ok">✓ {feedback.text}</div>}
              {feedback?.kind === 'shown' && <div className="result">{feedback.text}</div>}
              {ply > 0 && (feedback?.kind !== 'wrong' || !asking) && (
                <div className="move-note">
                  <span className={'mn-move ' + (mine(ply - 1) ? 'me' : 'opp')}>{moveLabel(line.moves, ply - 1)}</span>
                  <p>{lastNote || 'Lance natural, seguindo os princípios.'}</p>
                </div>
              )}
              {asking ? (
                <div className="ask">
                  {feedback?.kind === 'wrong' ? (
                    <div className="result bad">{feedback.text}</div>
                  ) : (
                    <p className="status-msg">
                      <strong>Sua vez:</strong> qual é o {Math.floor(ply / 2) + 1}º lance das {sideName}?
                    </p>
                  )}
                  {hint >= 1 && (
                    <p className="hint-text">
                      <Icon name="dica" size={18} /> {hintText}
                    </p>
                  )}
                  <div className="actions">
                    {hint < 2 && (
                      <button className="btn ghost" onClick={() => setHint(hint + 1)}>
                        {hint === 0 ? 'Dica' : 'Mostrar a peça'}
                      </button>
                    )}
                    <button className="btn ghost" onClick={showMove}>
                      Mostrar o lance
                    </button>
                  </div>
                  <WhyBlock why={why} onShowLine={lines.open} />
                </div>
              ) : (
                <div className="actions">
                  <button className="btn primary" onClick={advance}>
                    {ply >= total ? 'Ver o resumo' : nextIsMine ? 'Continuar' : `Ver o lance das ${oppName}`}
                  </button>
                </div>
              )}
            </>
          )}

          {stage === 'end' && (
            <>
              <div className="result ok">Aula concluída!</div>
              <p className="muted">
                Você achou sozinho <strong>{score.alone}</strong> de {score.asked} lances.
              </p>
              {lesson && (
                <>
                  <h3 className="lesson-sub">Depois da abertura: o plano</h3>
                  <ul className="idea-list">
                    {lesson.plan.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <h3 className="lesson-sub">Erros comuns</h3>
                  <ul className="idea-list warn">
                    {lesson.mistakes.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </>
              )}
              <div className="actions">
                <button className="btn primary" onClick={onTrain}>
                  Treinar de memória
                </button>
                <button className="btn ghost" onClick={restart}>
                  Rever a aula
                </button>
              </div>
            </>
          )}
        </div>
        {stage !== 'intro' && (
          <div className="card">
            <MoveList sans={line.moves.slice(0, ply)} current={ply - 1} />
          </div>
        )}
      </div>
    </div>
  )
}

/* ───────────── Treino de memória ───────────── */

type Miss = { ply: number; played: string }

function TrainMode({
  line,
  notes,
  built,
  lesson,
  onMode,
  onNext,
  nextLabel,
}: {
  line: OpeningLine
  notes: Record<number, string>
  built: Built
  lesson?: OpeningLesson
  onMode: (m: Mode) => void
  onNext?: () => void
  nextLabel?: string
}) {
  const [ply, setPly] = useState(0)
  const [misses, setMisses] = useState<Miss[]>([])
  const [wrong, setWrong] = useState<string | null>(null)
  const [showAnswer, setShowAnswer] = useState(false)
  const [lastOk, setLastOk] = useState<number | null>(null)
  const { why, judge, clear } = useJudge('treino')
  const lines = useLineView()
  const finished = ply >= line.moves.length
  const timers = useRef<number[]>([])
  const savedRef = useRef(false)
  const fails = misses.length

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // o app joga os lances do adversário automaticamente
  useEffect(() => {
    if (finished) return
    const sideToMove = ply % 2 === 0 ? 'w' : 'b'
    if (sideToMove !== line.side) {
      const t = window.setTimeout(() => setPly((p) => p + 1), 450)
      timers.current.push(t)
    }
  }, [ply, line, finished])

  useEffect(() => {
    if (!finished || savedRef.current) return
    savedRef.current = true
    update((d) => {
      const p = d.openings[line.id] ?? { box: 0, due: todayKey(), reps: 0, fails: 0 }
      p.reps += 1
      p.fails += fails
      p.lastOk = fails === 0
      p.box = fails === 0 ? p.box + 1 : Math.max(0, p.box - 1)
      p.due = fails === 0 ? nextDue(p.box) : nextDue(1)
      d.openings[line.id] = p
      bumpDaily(d, 'openings')
    })
    if (fails === 0) {
      play('record')
      celebrate(50)
    }
  }, [line, fails, finished])

  function onMove(m: BoardMove): boolean {
    if (finished || lines.view) return false
    const expected = built.moves[ply]
    const test = new Chess(built.fens[ply])
    let mv
    try {
      mv = test.move({ from: m.from, to: m.to, promotion: m.promotion })
    } catch {
      return false
    }
    if (mv.san === line.moves[ply] || (mv.from === expected.from && mv.to === expected.to)) {
      setWrong(null)
      setShowAnswer(false)
      clear()
      setLastOk(ply)
      setPly(ply + 1)
      return true
    }
    if (!misses.some((x) => x.ply === ply)) setMisses((ms) => [...ms, { ply, played: mv.san }])
    setWrong(m.to)
    setShowAnswer(true)
    setLastOk(null)
    judge(built.fens[ply], mv.from + mv.to + (mv.promotion ?? ''), expected.uci)
    timers.current.push(window.setTimeout(() => setWrong(null), 700))
    return false
  }

  function restart() {
    timers.current.forEach(clearTimeout)
    savedRef.current = false
    clear()
    lines.close()
    setPly(0)
    setMisses([])
    setWrong(null)
    setShowAnswer(false)
    setLastOk(null)
  }

  const fen = lines.board?.fen ?? built.fens[ply]
  const lastMove: [string, string] | null = lines.board ? lines.board.lastMove : ply > 0 ? [built.moves[ply - 1].from, built.moves[ply - 1].to] : null
  const arrows = !lines.board && showAnswer && ply < line.moves.length ? [{ startSquare: built.moves[ply].from, endSquare: built.moves[ply].to, color: ANSWER }] : []
  const highlights = wrong ? { [wrong]: { background: 'rgba(224, 93, 68, 0.7)' } } : undefined
  const myTurn = !finished && ply < line.moves.length && (ply % 2 === 0 ? 'w' : 'b') === line.side
  const miss = misses.find((x) => x.ply === ply)

  return (
    <div className="train-layout">
      <div className="board-col">
        <Board fen={fen} orientation={line.side === 'w' ? 'white' : 'black'} movable={myTurn && !lines.board ? line.side : false} onMove={onMove} lastMove={lastMove} arrows={arrows} highlights={highlights} id="opening" />
        {lines.view && <LineStepper view={lines.view} setIdx={lines.setIdx} onClose={lines.close} />}
      </div>
      <div className="side-col">
        <div className="card status-card">
          {finished ? (
            <>
              <div className={'result ' + (fails === 0 ? 'ok' : 'bad')}>{fails === 0 ? '✓ Linha perfeita!' : fails === 1 ? '1 lance para revisar' : `${fails} lances para revisar`}</div>
              <p className="muted">{fails === 0 ? 'Ela volta para revisão em alguns dias.' : 'Ela volta amanhã. Leia por que cada lance é assim — entender fixa mais que repetir.'}</p>
              {fails > 0 && (
                <ul className="miss-list">
                  {misses.map((x) => (
                    <li key={x.ply}>
                      <div className="miss-head">
                        <strong>{moveLabel(line.moves, x.ply)}</strong>
                        <span className="muted small">você jogou {x.played}</span>
                      </div>
                      <p>{notes[x.ply] ?? lesson?.hints?.[x.ply] ?? ''}</p>
                    </li>
                  ))}
                </ul>
              )}
              <div className="actions">
                {onNext && (
                  <button className="btn primary" onClick={onNext}>
                    {nextLabel}
                  </button>
                )}
                {fails > 0 && (
                  <button className={'btn ' + (onNext ? 'ghost' : 'primary')} onClick={() => onMode('aula')}>
                    Rever a aula
                  </button>
                )}
                <button className="btn ghost" onClick={restart}>
                  Repetir
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="status-msg">{myTurn ? 'Sua vez: jogue o lance do repertório.' : 'Lance do adversário…'}</p>
              {lastOk !== null && !miss && <p className="note ok-note">✓ {moveLabel(line.moves, lastOk)} — {notes[lastOk] ?? 'certo!'}</p>}
              {miss && myTurn && (
                <div className="ask">
                  <div className="result bad">
                    O lance certo é {moveLabel(line.moves, ply)} (seta verde).
                  </div>
                  {notes[ply] && <p className="hint-text">Por quê: {notes[ply]}</p>}
                  <WhyBlock why={why} onShowLine={lines.open} />
                </div>
              )}
              <p className="muted small">Lances para revisar: {fails}</p>
            </>
          )}
        </div>
        <div className="card">
          <MoveList sans={line.moves.slice(0, ply)} current={ply - 1} />
        </div>
      </div>
    </div>
  )
}
