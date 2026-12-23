import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Board, type BoardMove } from '../components/Board'
import { MoveList } from '../components/MoveList'
import { Chess, winPercent } from '../lib/chess'
import { engine, lineToCp } from '../lib/engine'
import { update, useStore } from '../lib/store'
import { FISCHER_GAMES, FISCHER_PRINCIPLES, type FischerGame } from '../data/fischer'
import { OPENINGS } from '../data/openings'
import { useTopOnMount } from '../lib/ui'
import { calcTip, explainMove, type Explanation } from '../lib/explain'
import { CalcTip, ExplainBlock, LineStepper } from '../components/Explain'
import { useLineView } from '../lib/lineview'
import { CalcMethod } from '../components/CalcMethod'
import { forcingArrows } from '../lib/calc'
import { BackButton } from '../components/BackButton'
import { feedbackOk } from '../lib/feedback'

const FISCHER_LINES = OPENINGS.filter((l) => l.group === 'fischer').length

export default function Fischer() {
  const progress = useStore((s) => s.fischer)
  const [sel, setSel] = useState<{ game: FischerGame; fromStart: boolean } | null>(null)

  if (sel) return <GuessGame key={sel.game.id + sel.fromStart} game={sel.game} fromStart={sel.fromStart} onBack={() => setSel(null)} />

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Jogue como Fischer</h1>
          <p className="muted">
            Bobby Fischer foi campeão mundial em 1972 e é famoso pelo jogo claro, ativo e preciso. O jeito clássico de absorver o estilo de
            um grande jogador é o <strong>"adivinhe o lance"</strong>: você joga do lado dele e tenta achar cada lance. O Stockfish dá nota para
            o seu lance comparado ao do Fischer.
          </p>
        </div>
      </header>

      <section className="card">
        <h2>Partidas para adivinhar</h2>
        <div className="line-list">
          {FISCHER_GAMES.map((g) => {
            const p = progress[g.id]
            return (
              <div key={g.id} className="line-item fischer-item">
                <div className="line-info">
                  <strong>{g.title}</strong>
                  <span className="small">
                    {g.white} × {g.black} · {g.event}, {g.year}
                  </span>
                  <span className="muted small">{g.summary}</span>
                  <span className="small">
                    <span className="tag">Fischer de {g.fischer === 'w' ? 'brancas' : 'pretas'}</span>{' '}
                    {p ? <span className="tag ok">seu melhor: {p.best}%</span> : <span className="tag new">nova</span>}
                  </span>
                </div>
                <div className="line-actions">
                  <button className="btn primary" onClick={() => setSel({ game: g, fromStart: false })}>
                    Jogar como Fischer
                  </button>
                  <button className="link-btn" onClick={() => setSel({ game: g, fromStart: true })}>
                    desde o 1º lance
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>
      <section className="card">
        <h2>O estilo do Fischer em 6 ideias</h2>
        <div className="principles-grid">
          {FISCHER_PRINCIPLES.map((p, i) => (
            <div key={p.title} className="principle">
              <span className="principle-n">{i + 1}</span>
              <div>
                <strong>{p.title}</strong>
                <p className="muted small">{p.text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="actions">
          <Link className="btn primary" to="/aberturas?grupo=fischer">
            <Icon name="aberturas" size={18} /> Aberturas do Fischer ({FISCHER_LINES} linhas)
          </Link>
        </div>
        <p className="muted small">Ruy Lopez, Ataque Sozin, Winawer e Caro-Kann de brancas; Najdorf (com o Peão Envenenado), Índia do Rei e Grünfeld de pretas.</p>
      </section>

    </div>
  )
}

type Grade = 'exato' | 'otimo' | 'bom' | 'fraco' | 'revelado'
type Result = { ply: number; grade: Grade; points: number; guess?: string; drop?: number }

const GRADE_POINTS: Record<Grade, number> = { exato: 3, otimo: 2, bom: 1, fraco: 0, revelado: 0 }

type Explain = { guess?: string; played?: Explanation | null; fischer?: Explanation | null; tip?: string; failed?: boolean; tone: 'good' | 'bad' | 'neutral' }

function GuessGame({ game, fromStart, onBack }: { game: FischerGame; fromStart: boolean; onBack: () => void }) {
  useTopOnMount()
  const data = useMemo(() => {
    const c = new Chess()
    const fens = [c.fen()]
    const moves: { from: string; to: string; promotion?: string; san: string }[] = []
    for (const san of game.moves) {
      const m = c.move(san)
      moves.push({ from: m.from, to: m.to, promotion: m.promotion, san: m.san })
      fens.push(c.fen())
    }
    return { fens, moves }
  }, [game])
  const total = game.moves.length
  const fc = game.fischer
  const moverAt = (ply: number) => (ply % 2 === 0 ? 'w' : 'b')

  const [ply, setPly] = useState(fromStart ? 0 : game.start)
  const [phase, setPhase] = useState<'idle' | 'checking' | 'reveal'>('idle')
  const [results, setResults] = useState<Result[]>([])
  const [hint, setHint] = useState(false)
  const [guessArrow, setGuessArrow] = useState<[string, string] | null>(null)
  const [message, setMessage] = useState('')
  const [explain, setExplain] = useState<Explain | null>(null)
  const [scan, setScan] = useState(false)
  const explainId = useRef(0)
  const lines = useLineView()
  const savedRef = useRef(false)

  const done = ply >= total && phase === 'idle'
  const fischerTurn = ply < total && moverAt(ply) === fc
  const guessing = fischerTurn && phase === 'idle'

  useEffect(() => () => engine.cancel('fischer'), [])

  // lances do adversário são jogados sozinhos
  useEffect(() => {
    if (phase !== 'idle' || ply >= total || moverAt(ply) === fc) return
    const t = setTimeout(() => setPly((p) => p + 1), 650)
    return () => clearTimeout(t)
  }, [ply, phase, total, fc])

  const points = results.reduce((a, r) => a + r.points, 0)
  const maxPoints = results.length * 3
  const pct = maxPoints ? Math.round((points / maxPoints) * 100) : 0
  const exact = results.filter((r) => r.grade === 'exato').length

  useEffect(() => {
    if (!done || savedRef.current || !results.length) return
    savedRef.current = true
    update((d) => {
      const p = d.fischer[game.id] ?? { best: 0, plays: 0, last: 0 }
      p.plays += 1
      p.best = Math.max(p.best, pct)
      p.last = pct
      d.fischer[game.id] = p
    })
  }, [done, results.length, pct, game.id])

  function finishGuess(r: Result, msg: string) {
    setResults((rs) => [...rs, r])
    setMessage(msg)
    setHint(false)
    setScan(false)
    setPly(ply + 1)
    setPhase('reveal')
  }

  /** Explica o lance do Fischer (e o seu, se foi diferente) com o motor. */
  function startExplain(fenBefore: string, fischerUci: string, guess?: { uci: string; pv: string[]; cp: number }, fischerAfter?: { pv: string[]; cp: number }, tone: Explain['tone'] = 'neutral') {
    const id = ++explainId.current
    setExplain({ guess: guess?.uci, tone })
    const opts = { depth: 12, tag: 'fischer' }
    void (async () => {
      try {
        let played: Explanation | null = null
        if (guess) {
          played = await explainMove(fenBefore, guess.uci, { ...opts, afterLine: { pv: guess.pv, cp: -guess.cp } })
          if (id !== explainId.current) return
          setExplain((e) => (e ? { ...e, played } : e))
        }
        const fischer = await explainMove(fenBefore, fischerUci, { ...opts, afterLine: fischerAfter ? { pv: fischerAfter.pv, cp: -fischerAfter.cp } : undefined })
        if (id !== explainId.current) return
        const tip = guess && tone !== 'good' && played ? calcTip(played, fischer, fenBefore, guess.uci) : undefined
        setExplain((e) => (e ? { ...e, fischer, tip } : e))
      } catch {
        if (id === explainId.current) setExplain((e) => (e ? { ...e, failed: true } : e))
      }
    })()
  }

  function onMove(m: BoardMove): boolean {
    if (!guessing) return false
    const expected = data.moves[ply]
    const test = new Chess(data.fens[ply])
    let mv
    try {
      mv = test.move({ from: m.from, to: m.to, promotion: m.promotion })
    } catch {
      return false
    }
    const fischerSan = expected.san
    const fischerUci = expected.from + expected.to + (expected.promotion ?? '')
    const fenBefore = data.fens[ply]
    const helped = hint || scan
    if (mv.from === expected.from && mv.to === expected.to && (mv.promotion ?? '') === (expected.promotion ?? '')) {
      const pts = helped ? 2 : 3
      feedbackOk()
      setGuessArrow(null)
      finishGuess({ ply, grade: 'exato', points: pts, guess: mv.san }, `Igual ao Fischer: ${fischerSan}! +${pts}`)
      startExplain(fenBefore, fischerUci, undefined, undefined, 'good')
      return true
    }
    // lance diferente: o motor compara com o lance do Fischer
    setGuessArrow([mv.from, mv.to])
    setPhase('checking')
    const guessSan = mv.san
    const guessUci = mv.from + mv.to + (mv.promotion ?? '')
    const afterGuess = test.fen()
    void (async () => {
      const g = await evalForFischer(afterGuess)
      const f = await evalForFischer(data.fens[ply + 1])
      const cpGuess = g.cp
      const cpFischer = f.cp
      const drop = Math.max(0, winPercent(cpFischer) - winPercent(cpGuess))
      let grade: Grade
      let msg: string
      if (drop <= 2) {
        grade = 'otimo'
        msg = `Fischer jogou ${fischerSan}. Seu ${guessSan} é tão bom quanto, segundo o motor!`
      } else if (drop <= 7) {
        grade = 'bom'
        msg = `Fischer jogou ${fischerSan}. Seu ${guessSan} é bom, mas o dele era mais forte.`
      } else {
        grade = 'fraco'
        msg =
          drop >= 20
            ? `Fischer jogou ${fischerSan}. Seu ${guessSan} seria um erro sério (−${Math.round(drop)}% de chance de vitória).`
            : `Fischer jogou ${fischerSan}. Seu ${guessSan} perde vantagem (−${Math.round(drop)}% de chance de vitória).`
      }
      const pts = Math.max(0, GRADE_POINTS[grade] - (helped && grade !== 'fraco' ? 1 : 0))
      finishGuess({ ply, grade, points: pts, guess: guessSan, drop }, msg + (pts ? ` +${pts}` : ''))
      startExplain(fenBefore, fischerUci, { uci: guessUci, pv: g.pv, cp: g.cp }, f, grade === 'fraco' ? 'bad' : grade === 'bom' ? 'neutral' : 'good')
    })()
    return false
  }

  /** Avaliação do ponto de vista do Fischer + variante principal (a partir da vez do adversário). */
  async function evalForFischer(fen: string): Promise<{ cp: number; pv: string[] }> {
    const c = new Chess(fen)
    // quem joga agora é o adversário do Fischer
    if (c.isCheckmate()) return { cp: 10000, pv: [] }
    if (c.isDraw() || c.isStalemate()) return { cp: 0, pv: [] }
    const r = await engine.search(fen, { depth: 12, tag: 'fischer' })
    return { cp: r.lines[0] ? -lineToCp(r.lines[0]) : 0, pv: r.lines[0]?.pv ?? [] }
  }

  function reveal() {
    if (!guessing) return
    setGuessArrow(null)
    const e = data.moves[ply]
    finishGuess({ ply, grade: 'revelado', points: 0 }, `Fischer jogou ${e.san}.`)
    startExplain(data.fens[ply], e.from + e.to + (e.promotion ?? ''))
  }

  function next() {
    explainId.current++
    engine.cancel('fischer')
    setExplain(null)
    lines.close()
    setGuessArrow(null)
    setMessage('')
    setPhase('idle')
  }

  function restart() {
    engine.cancel('fischer')
    savedRef.current = false
    explainId.current++
    setExplain(null)
    lines.close()
    setScan(false)
    setResults([])
    setMessage('')
    setGuessArrow(null)
    setHint(false)
    setPhase('idle')
    setPly(fromStart ? 0 : game.start)
  }

  const fen = data.fens[ply]
  const last = ply > 0 ? data.moves[ply - 1] : null
  const lastMove: [string, string] | null = last ? [last.from, last.to] : null
  const arrows =
    guessArrow && phase !== 'idle'
      ? [{ startSquare: guessArrow[0], endSquare: guessArrow[1], color: 'rgba(232,145,58,0.85)' }]
      : scan && guessing
        ? forcingArrows(fen)
        : []
  const highlights = hint && guessing ? { [data.moves[ply].from]: { background: 'rgba(233,196,106,0.55)' } } : undefined
  const note = ply > 0 ? game.notes[ply - 1] : undefined
  const moveNo = Math.floor(ply / 2) + 1
  const lastResult = results[results.length - 1]

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Todas as partidas" onClick={onBack} />
          <h1>{game.title}</h1>
          <p className="muted">
            {game.white} × {game.black} · {game.event}, {game.year}
          </p>
        </div>
      </header>
      <div className="train-layout">
        <div className="board-col">
          <Board
            fen={lines.board?.fen ?? fen}
            orientation={fc === 'w' ? 'white' : 'black'}
            movable={guessing && !lines.view ? fc : false}
            onMove={onMove}
            lastMove={lines.board ? lines.board.lastMove : lastMove}
            arrows={lines.board ? [] : arrows}
            highlights={lines.board ? undefined : highlights}
            id="fischer"
          />
          {lines.view && <LineStepper view={lines.view} setIdx={lines.setIdx} onClose={lines.close} />}
        </div>
        <div className="side-col">
          <div className={'card status-card' + (phase === 'reveal' && lastResult ? (lastResult.points >= 2 ? ' success' : lastResult.grade === 'fraco' ? ' fail' : '') : '')}>
            {done ? (
              <>
                <div className={'result ' + (pct >= 50 ? 'ok' : 'bad')}>Partida concluída: {pct}%</div>
                <p>
                  Você acertou <strong>{exact}</strong> de {results.length} lances exatamente como o Fischer.
                </p>
                <p className="muted">
                  {pct >= 80
                    ? 'Excelente! Você está pensando como um campeão mundial.'
                    : pct >= 50
                      ? 'Muito bom. Releia os comentários dos lances que você não achou.'
                      : 'Normal no começo — o objetivo é aprender as ideias. Jogue de novo daqui a alguns dias.'}
                </p>
                <p className="small">
                  <strong>Lição desta partida:</strong> {game.lesson}
                </p>
                <div className="actions">
                  <button className="btn primary" onClick={restart}>
                    Jogar de novo
                  </button>
                  <button className="btn ghost" onClick={onBack}>
                    Outras partidas
                  </button>
                </div>
              </>
            ) : phase === 'checking' ? (
              <p className="status-msg">Analisando seu lance…</p>
            ) : phase === 'reveal' ? (
              <>
                <p className="status-msg">{message}</p>
                {explain && (
                  <div className="explain">
                    {explain.guess && (
                      <ExplainBlock label="Seu lance" ex={explain.played} tone={explain.tone} onShowLine={lines.open} loading={explain.failed ? false : undefined} />
                    )}
                    <ExplainBlock
                      label={explain.guess ? 'Lance do Fischer' : 'Por que o Fischer jogou'}
                      ex={explain.fischer}
                      tone="good"
                      onShowLine={lines.open}
                      loading={explain.failed ? false : undefined}
                    />
                    {explain.tip && <CalcTip tip={explain.tip} />}
                  </div>
                )}
                {note && <p className="note">{note}</p>}
                <button className="btn primary" onClick={next}>
                  {ply >= total ? 'Ver resultado' : 'Continuar'}
                </button>
              </>
            ) : guessing ? (
              <>
                <p className="status-msg">
                  Lance {moveNo}
                  {fc === 'b' ? '...' : '.'} — qual lance o Fischer jogou?
                </p>
                {note && <p className="note">{note}</p>}
                <div className="actions">
                  <button className="btn ghost" disabled={scan} onClick={() => setScan(true)}>
                    Lances forçantes
                  </button>
                  <button className="btn ghost" disabled={hint} onClick={() => setHint(true)}>
                    <Icon name="dica" size={18} /> Dica
                  </button>
                  <button className="btn ghost" onClick={reveal}>
                    Mostrar lance
                  </button>
                </div>
                {scan && (
                  <p className="small scan-legend">
                    <span>
                      <span className="lg lg-check" /> seus xeques
                    </span>
                    <span>
                      <span className="lg lg-cap" /> suas capturas
                    </span>
                    <span>
                      <span className="lg lg-threat" /> ameaças do adversário
                    </span>
                  </p>
                )}
                <CalcMethod compact />
                <p className="muted small">Igual ao Fischer: 3 pontos. Lance tão bom quanto (pelo motor): 2. Bom: 1. Com dica ou lances forçantes, 1 a menos.</p>
              </>
            ) : (
              <>
                <p className="status-msg">Lance de {fc === 'w' ? game.black : game.white}…</p>
                {note && <p className="note">{note}</p>}
              </>
            )}
          </div>
          <div className="card">
            <div className="info-row">
              <span>
                Pontos: <strong>{points}</strong>/{maxPoints}
              </span>
              <span>
                Iguais ao Fischer: <strong>{exact}</strong>
              </span>
              <span className="muted">{maxPoints ? `${pct}%` : ''}</span>
            </div>
          </div>
          <div className="card">
            <MoveList sans={game.moves.slice(0, ply)} current={ply - 1} />
          </div>
          <p className="muted small">{game.summary}</p>
        </div>
      </div>
    </div>
  )
}
