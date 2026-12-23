// Cálculo: o método e o treino "Calcule sem mexer" (visualização).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board, type BoardMove } from '../components/Board'
import { CalcMethod } from '../components/CalcMethod'
import { CalcTip, ExplainBlock, LineStepper } from '../components/Explain'
import { Icon } from '../components/Icon'
import { Chess, formatLine, tryMove, type Color } from '../lib/chess'
import { engine } from '../lib/engine'
import { calcTip, explainMove, makeLine, type Explanation } from '../lib/explain'
import { useLineView } from '../lib/lineview'
import { loadPuzzles, pickPuzzle, type Puzzle } from '../lib/puzzles'
import { bumpDaily, update, useStore } from '../lib/store'
import { useTopOnMount } from '../lib/ui'
import { BackButton } from '../components/BackButton'
import { feedbackBad, feedbackOk } from '../lib/feedback'

type Level = 2 | 3 | 4

const LEVELS: { n: Level; title: string; text: string; offset: number }[] = [
  { n: 2, title: '2 lances seus', text: 'Seu lance, a resposta, seu lance final. O começo de todo cálculo.', offset: -100 },
  { n: 3, title: '3 lances seus', text: 'Cinco lances na cabeça. Aqui você aprende a segurar a posição.', offset: -250 },
  { n: 4, title: '4 lances ou mais', text: 'Combinações longas. Devagar: a qualidade importa mais que a velocidade.', offset: -350 },
]

const MISTAKES: { title: string; text: string }[] = [
  { title: 'Parar cedo demais', text: 'A linha só acaba quando não sobra nenhum xeque, captura ou ameaça forte. Senão, você avalia uma posição que ainda está "pegando fogo".' },
  { title: 'Calcular só os seus lances', text: 'Para cada lance seu, procure a MELHOR resposta do adversário, não a que você gostaria que ele jogasse.' },
  { title: 'Esquecer as peças de longe', text: 'Damas, torres e bispos do outro lado do tabuleiro atacam de longe. Siga cada linha deles com os olhos.' },
  { title: 'Esquecer o que a peça defendia', text: 'Quando uma peça sai do lugar, ela para de proteger o que protegia. Pergunte: "o que fica sem defesa?"' },
  { title: 'Trocar de lance sem calcular', text: 'Achou outro lance na última hora? Calcule-o também até o fim antes de jogar.' },
]

export default function Calc() {
  const progress = useStore((s) => s.calc)
  const [level, setLevel] = useState<Level | null>(null)
  const [all, setAll] = useState<Puzzle[] | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    loadPuzzles()
      .then(setAll)
      .catch((e: Error) => setErr(e.message))
  }, [])

  if (level && all) return <Drill key={level} level={level} all={all} onBack={() => setLevel(null)} />

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Cálculo</h1>
          <p className="muted">
            Calcular é jogar a partida na cabeça antes de mexer: ver o seu lance, a melhor resposta do adversário e como a posição fica no fim. É a
            habilidade que mais separa quem tem 1000 de quem tem 1500.
          </p>
        </div>
      </header>

      <section className="card">
        <h2>Calcule sem mexer</h2>
        <p className="muted">
          O tabuleiro fica <strong>parado</strong>. Você entra a linha inteira tocando nas casas: o seu lance, a resposta do adversário, o seu lance… e
          só no fim confere. É o melhor treino para enxergar as peças na cabeça.
        </p>
        {err && <p className="form-error">{err}</p>}
        <div className="calc-levels">
          {LEVELS.map((l) => {
            const p = progress[l.n]
            return (
              <button key={l.n} className="calc-level" disabled={!all} onClick={() => setLevel(l.n)}>
                <span className="cl-n">{l.n}</span>
                <span className="cl-body">
                  <strong>{l.title}</strong>
                  <span className="muted small">{l.text}</span>
                  <span className="small cl-stat">{p ? `${p.ok} de ${p.total} certos · melhor sequência: ${p.best}` : 'Ainda não treinado'}</span>
                </span>
                <Icon name="proximo" />
              </button>
            )
          })}
        </div>
      </section>

      <section className="card">
        <h2>O método em 6 passos</h2>
        <p className="muted small">Use em toda posição importante: puzzles, partidas e no "Jogue como Fischer".</p>
        <CalcMethod />
      </section>

      <section className="card">
        <h2>Os 5 erros de cálculo mais comuns</h2>
        <ol className="calc-steps">
          {MISTAKES.map((m, i) => (
            <li key={m.title}>
              <span className="cs-n">{i + 1}</span>
              <div>
                <strong>{m.title}</strong>
                <span className="muted small">{m.text}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

type Outcome =
  | { kind: 'ok'; peeked: boolean }
  | { kind: 'mine'; i: number; peeked: boolean } // errou um lance seu
  | { kind: 'theirs'; i: number; peeked: boolean } // previu errado a resposta do adversário

function Drill({ level, all, onBack }: { level: Level; all: Puzzle[]; onBack: () => void }) {
  useTopOnMount()
  const puzzleRating = useStore((s) => s.puzzle.rating)
  const stats = useStore((s) => s.calc[level])
  // puzzles já mostrados nesta sessão (conjunto mutável, não precisa causar renderização)
  const [seen] = useState(() => new Set<string>())
  const pool = useMemo(() => all.filter((p) => (level === 4 ? p.moves.length >= 8 : p.moves.length === level * 2)), [all, level])
  const pick = () => {
    const target = Math.max(600, puzzleRating + (LEVELS.find((l) => l.n === level)?.offset ?? 0))
    const p = pickPuzzle(pool, target, { seen, spread: 120 })!
    seen.add(p.id)
    return p
  }
  const [puzzle, setPuzzle] = useState<Puzzle>(pick)
  const [entered, setEntered] = useState<string[]>([])
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [peek, setPeek] = useState(false)
  const [peeked, setPeeked] = useState(false)
  const [why, setWhy] = useState<{ ex?: Explanation | null; tip?: string; failed?: boolean } | null>(null)
  const whyId = useRef(0)
  const lines = useLineView()
  const peekTimer = useRef(0)

  useEffect(
    () => () => {
      engine.cancel('calc')
      window.clearTimeout(peekTimer.current)
    },
    [],
  )

  const start = useMemo(() => {
    const g = new Chess(puzzle.fen)
    const m = tryMove(g, puzzle.moves[0])!
    return { fen: g.fen(), last: [m.from, m.to] as [string, string] }
  }, [puzzle])
  const solution = puzzle.moves.slice(1)
  const me: Color = new Chess(start.fen).turn()
  const oppName = me === 'w' ? 'pretas' : 'brancas'

  // posição "na cabeça": a inicial com os lances que você já entrou
  const head = useMemo(() => {
    const g = new Chess(start.fen)
    const sans: string[] = []
    const fens = [start.fen]
    for (const u of entered) {
      const m = tryMove(g, u)
      if (!m) break
      sans.push(m.san)
      fens.push(g.fen())
    }
    return { fen: g.fen(), sans, fens, mate: g.isCheckmate(), over: g.isGameOver() }
  }, [start, entered])

  const total = solution.length
  const nextIdx = entered.length
  const complete = nextIdx >= total || head.over
  const mineNext = nextIdx % 2 === 0

  function onMove(m: BoardMove): boolean {
    if (outcome || complete) return false
    setEntered((e) => [...e, m.from + m.to + (m.promotion ?? '')])
    return true
  }

  function check() {
    let firstWrong = -1
    for (let i = 0; i < total; i++) {
      if (entered[i] !== solution[i]) {
        firstWrong = i
        break
      }
    }
    // mate por outro caminho também vale (como nos puzzles)
    const ok = firstWrong === -1 || (head.mate && entered.length % 2 === 1)
    const o: Outcome = ok ? { kind: 'ok', peeked } : firstWrong % 2 === 0 ? { kind: 'mine', i: firstWrong, peeked } : { kind: 'theirs', i: firstWrong, peeked }
    setOutcome(o)
    const good = ok && !peeked
    if (good) feedbackOk()
    else if (!ok) feedbackBad()
    update((d) => {
      const p = d.calc[level] ?? { ok: 0, total: 0, streak: 0, best: 0 }
      p.total += 1
      if (good) {
        p.ok += 1
        p.streak += 1
        p.best = Math.max(p.best, p.streak)
      } else p.streak = 0
      d.calc[level] = p
      bumpDaily(d, 'calc')
    })
    // lance seu errado: explica por que não funciona
    if (o.kind === 'mine') {
      const id = ++whyId.current
      const fen = head.fens[o.i]
      const uci = entered[o.i]
      setWhy({})
      explainMove(fen, uci, { depth: 12, tag: 'calc' })
        .then((e) => id === whyId.current && setWhy({ ex: e, tip: calcTip(e, null, fen, uci) }))
        .catch(() => id === whyId.current && setWhy({ failed: true }))
    }
  }

  function next() {
    whyId.current++
    engine.cancel('calc')
    lines.close()
    setWhy(null)
    setOutcome(null)
    setEntered([])
    setPeek(false)
    setPeeked(false)
    setPuzzle(pick())
  }

  function doPeek() {
    setPeek(true)
    setPeeked(true)
    window.clearTimeout(peekTimer.current)
    peekTimer.current = window.setTimeout(() => setPeek(false), 2500)
  }

  const solLine = useMemo(() => makeLine(start.fen, puzzle.moves.slice(1), 20), [start, puzzle])
  const myLine = useMemo(() => makeLine(start.fen, entered, 20), [start, entered])
  const solTokens = solLine.text.split(' ')

  const arrows = lines.view
    ? []
    : entered.map((u, i) => ({
        startSquare: u.slice(0, 2),
        endSquare: u.slice(2, 4),
        color: i % 2 === 0 ? 'rgba(129,182,76,0.85)' : 'rgba(239,107,85,0.8)',
      }))
  const shownFen = lines.board?.fen ?? (peek ? head.fen : start.fen)

  let prompt: string
  if (complete) prompt = head.mate ? 'Xeque-mate na sua cabeça! Confira a linha.' : 'Linha completa. Confira!'
  else if (mineNext) prompt = nextIdx === 0 ? 'Seu primeiro lance: qual é?' : `Seu ${nextIdx / 2 + 1}º lance:`
  else prompt = `Agora a melhor resposta das ${oppName}:`

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Cálculo" onClick={onBack} />
          <h1>Calcule sem mexer</h1>
          <p className="muted keep">
            {LEVELS.find((l) => l.n === level)?.title} · você joga de {me === 'w' ? 'brancas' : 'pretas'}
            {stats ? ` · ${stats.ok}/${stats.total} certos` : ''}
          </p>
        </div>
      </header>
      <div className="train-layout">
        <div className="board-col">
          <Board
            fen={shownFen}
            logicFen={lines.view || peek ? undefined : head.fen}
            orientation={me === 'w' ? 'white' : 'black'}
            movable={!outcome && !complete && !peek && !lines.view ? 'both' : false}
            onMove={onMove}
            lastMove={lines.board ? lines.board.lastMove : peek ? null : start.last}
            arrows={peek ? [] : arrows}
            id="calc"
          />
          {lines.view && <LineStepper view={lines.view} setIdx={lines.setIdx} onClose={lines.close} />}
        </div>
        <div className="side-col">
          <div className={'card status-card' + (outcome ? (outcome.kind === 'ok' ? ' success' : ' fail') : '')}>
            {!outcome ? (
              <>
                <p className="status-msg">{prompt}</p>
                <p className="calc-line" aria-live="polite">
                  {head.sans.length ? formatLine(start.fen, head.sans) : <span className="muted">Nenhum lance ainda</span>}
                  {!complete && <span className="calc-slot">{mineNext ? '?' : '…'}</span>}
                </p>
                <p className="small muted">
                  {nextIdx} de {total} lances · <span className="lg-inline mine" /> seus · <span className="lg-inline theirs" /> do adversário
                </p>
                <div className="actions">
                  <button className="btn primary" disabled={!complete} onClick={check}>
                    Conferir
                  </button>
                  <button className="btn ghost" disabled={!entered.length} onClick={() => setEntered((e) => e.slice(0, -1))}>
                    Desfazer
                  </button>
                  <button className="btn ghost" disabled={!entered.length || peek} onClick={doPeek}>
                    Espiar
                  </button>
                </div>
                <details className="calc-method">
                  <summary>Como usar</summary>
                  <p className="small">
                    As peças não saem do lugar. Para mover uma peça que já andou na sua cabeça, toque na casa onde ela <em>estaria</em> e depois no
                    destino. As setas mostram a linha que você montou. "Espiar" mostra a posição por 2 segundos, mas o exercício deixa de contar como
                    acerto.
                  </p>
                </details>
              </>
            ) : (
              <>
                {outcome.kind === 'ok' ? (
                  <div className="result ok">{outcome.peeked ? 'Certo, mas com espiada' : 'Perfeito! Linha inteira certa'}</div>
                ) : (
                  <div className="result bad">Quase: a linha mudou no lance {Math.floor(outcome.i / 2) + 1}</div>
                )}
                {outcome.kind === 'mine' && (
                  <p>
                    Você jogou <strong>{myLine.text.split(' ')[outcome.i]}</strong>, mas o lance certo era <strong>{solTokens[outcome.i]}</strong>.
                  </p>
                )}
                {outcome.kind === 'theirs' && (
                  <p>
                    Você calculou que as {oppName} responderiam <strong>{myLine.text.split(' ')[outcome.i]}</strong>, mas a melhor defesa é{' '}
                    <strong>{solTokens[outcome.i]}</strong>. Sempre procure a resposta mais forte do adversário, não a que você espera.
                  </p>
                )}
                <p className="small">
                  <span className="muted">Solução:</span> {solLine.text}
                </p>
                {outcome.kind !== 'ok' && (
                  <p className="small">
                    <span className="muted">Sua linha:</span> {myLine.text}
                  </p>
                )}
                {outcome.kind === 'mine' && why && (
                  <div className="explain">
                    <ExplainBlock label="Por que não funciona" ex={why.ex} tone="bad" onShowLine={lines.open} loading={why.failed ? false : undefined} />
                    {why.tip && <CalcTip tip={why.tip} />}
                  </div>
                )}
                <div className="actions">
                  <button className="btn primary" onClick={next}>
                    Próximo
                  </button>
                  <button className="btn ghost" onClick={() => lines.open(solLine, 'Solução', 1)}>
                    Ver a solução
                  </button>
                  {outcome.kind !== 'ok' && (
                    <button className="btn ghost" onClick={() => lines.open(myLine, 'Sua linha', 1)}>
                      Ver a sua linha
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
          <div className="card">
            <CalcMethod compact />
            <p className="muted small calc-source">
              Puzzle {puzzle.rating} ·{' '}
              <a className="link" href={`https://lichess.org/training/${puzzle.id}`} target="_blank" rel="noreferrer">
                ver no Lichess
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
