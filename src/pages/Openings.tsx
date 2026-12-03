import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Board, type BoardMove } from '../components/Board'
import { MoveList } from '../components/MoveList'
import { Chess, todayKey } from '../lib/chess'
import { bumpDaily, nextDue, update, useStore } from '../lib/store'
import { OPENINGS, OPENING_GROUPS, type OpeningLine } from '../data/openings'
import { useTopOnMount } from '../lib/ui'

type Mode = 'estudar' | 'treinar'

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
    setSel({ line: OPENINGS.find((l) => l.id === first)!, mode: 'treinar' })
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
            Um repertório pequeno e sólido. Até 1500, entender as <em>ideias</em> (centro, desenvolvimento, roque) vale mais que decorar
            muitos lances. Estude a linha, depois treine até sair de memória.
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
                    <button className="btn ghost" onClick={() => setSel({ line: l, mode: 'estudar' })}>
                      Estudar
                    </button>
                    <button className="btn primary" onClick={() => setSel({ line: l, mode: 'treinar' })}>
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

function LineTrainer({
  line,
  mode,
  onMode,
  onBack,
  onNext,
  nextLabel,
}: {
  line: OpeningLine
  mode: Mode
  onMode: (m: Mode) => void
  onBack: () => void
  onNext?: () => void
  nextLabel?: string
}) {
  useTopOnMount()
  const fens = useMemo(() => {
    const g = new Chess()
    const out = [g.fen()]
    const moves: { from: string; to: string }[] = []
    for (const m of line.moves) {
      const mv = g.move(m)
      out.push(g.fen())
      moves.push({ from: mv.from, to: mv.to })
    }
    return { fens: out, moves }
  }, [line])
  const orientation = line.side === 'w' ? 'white' : 'black'
  const [ply, setPly] = useState(0) // número de meio-lances já jogados
  const [note, setNote] = useState<string>('')
  const [fails, setFails] = useState(0)
  const [wrong, setWrong] = useState<string | null>(null)
  const [showAnswer, setShowAnswer] = useState(false)
  const finished = mode === 'treinar' && ply >= line.moves.length
  const timers = useRef<number[]>([])
  const savedRef = useRef(false)

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // No modo treino, o app joga os lances do adversário automaticamente
  useEffect(() => {
    if (mode !== 'treinar' || finished) return
    if (ply >= line.moves.length) return
    const sideToMove = ply % 2 === 0 ? 'w' : 'b'
    if (sideToMove !== line.side) {
      const t = window.setTimeout(() => setPly((p) => p + 1), 450)
      timers.current.push(t)
    }
  }, [ply, mode, line, finished])

  useEffect(() => {
    if (finished) {
      if (!savedRef.current) {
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
      }
    }
  }, [line, fails, finished])

  function onMove(m: BoardMove): boolean {
    if (mode !== 'treinar' || finished) return false
    const expected = fens.moves[ply]
    const test = new Chess(fens.fens[ply])
    let mv
    try {
      mv = test.move({ from: m.from, to: m.to, promotion: m.promotion })
    } catch {
      return false
    }
    if (mv.san === line.moves[ply] || (mv.from === expected.from && mv.to === expected.to)) {
      setWrong(null)
      setShowAnswer(false)
      setNote(line.notes[ply] ?? '')
      setPly(ply + 1)
      return true
    }
    setFails((f) => f + 1)
    setWrong(m.to)
    setShowAnswer(true)
    setNote(`Não é o lance do repertório. O correto é ${line.moves[ply]} — veja a seta e tente de novo.`)
    timers.current.push(window.setTimeout(() => setWrong(null), 700))
    return false
  }

  function restart() {
    timers.current.forEach(clearTimeout)
    savedRef.current = false
    setPly(0)
    setFails(0)
    setNote('')
    setWrong(null)
    setShowAnswer(false)
  }

  const fen = fens.fens[ply]
  const lastMove: [string, string] | null = ply > 0 ? [fens.moves[ply - 1].from, fens.moves[ply - 1].to] : null
  const arrows =
    showAnswer && ply < line.moves.length
      ? [{ startSquare: fens.moves[ply].from, endSquare: fens.moves[ply].to, color: 'rgba(129,182,76,0.9)' }]
      : []
  const highlights = wrong ? { [wrong]: { background: 'rgba(224, 93, 68, 0.7)' } } : undefined
  const studyNote = mode === 'estudar' && ply > 0 ? line.notes[ply - 1] : ''
  const myTurn = mode === 'treinar' && !finished && ply < line.moves.length && (ply % 2 === 0 ? 'w' : 'b') === line.side

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <button className="link-btn back" onClick={onBack}>
            ← Todas as aberturas
          </button>
          <h1>{line.name}</h1>
          <p className="muted">{line.summary}</p>
        </div>
      </header>
      <div className="tabs">
        <button className={'tab' + (mode === 'estudar' ? ' on' : '')} onClick={() => onMode('estudar')}>
          Estudar
        </button>
        <button className={'tab' + (mode === 'treinar' ? ' on' : '')} onClick={() => onMode('treinar')}>
          Treinar
        </button>
      </div>
      <div className="train-layout">
        <div className="board-col">
          <Board fen={fen} orientation={orientation} movable={myTurn ? line.side : false} onMove={onMove} lastMove={lastMove} arrows={arrows} highlights={highlights} id="opening" />
          {mode === 'estudar' && (
            <div className="nav-btns">
              <button className="btn ghost" onClick={() => setPly(0)} aria-label="Início">
                <Icon name="inicio" />
              </button>
              <button className="btn ghost" onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Anterior">
                <Icon name="anterior" />
              </button>
              <button className="btn primary" onClick={() => setPly((p) => Math.min(line.moves.length, p + 1))} aria-label="Próximo lance">
                <Icon name="proximo" />
              </button>
              <button className="btn ghost" onClick={() => setPly(line.moves.length)} aria-label="Fim">
                <Icon name="fim" />
              </button>
            </div>
          )}
        </div>
        <div className="side-col">
          <div className="card status-card">
            {mode === 'estudar' ? (
              <>
                <div className="label">Ideia do lance</div>
                <p className="status-msg">{ply === 0 ? 'Avance lance a lance com o botão verde para ver as ideias.' : studyNote || '—'}</p>
                {ply >= line.moves.length && (
                  <button className="btn primary" onClick={() => onMode('treinar')}>
                    Treinar esta linha
                  </button>
                )}
              </>
            ) : finished ? (
              <>
                <div className={'result ' + (fails === 0 ? 'ok' : 'bad')}>{fails === 0 ? '✓ Linha perfeita!' : `Linha concluída com ${fails} erro(s)`}</div>
                <p className="muted">{fails === 0 ? 'Ela volta para revisão em alguns dias.' : 'Ela volta para revisão amanhã.'}</p>
                <div className="actions">
                  {onNext && (
                    <button className="btn primary" onClick={onNext}>
                      {nextLabel}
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
                {note && <p className="note">{note}</p>}
                <p className="muted small">Erros nesta tentativa: {fails}</p>
              </>
            )}
          </div>
          <div className="card">
            <MoveList sans={line.moves.slice(0, ply)} current={ply - 1} onSelect={mode === 'estudar' ? (i) => setPly(i + 1) : undefined} />
          </div>
        </div>
      </div>
    </div>
  )
}
