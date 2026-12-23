// "Capivarada": dois lances parecem razoáveis; um deles entrega o jogo. Treina a checagem de segurança
// antes de mexer (xeques, capturas e ameaças do adversário). Inspirado no "Blunder Preventer" do Aimchess.
// O lance errado é o primeiro lance de um puzzle do Lichess (o erro do adversário que criou a tática);
// o lance seguro é escolhido pelo motor.
import { useEffect, useRef, useState } from 'react'
import type { Arrow } from 'react-chessboard'
import { Board } from '../Board'
import { BackButton } from '../BackButton'
import { Chess, formatLine, tryMove, uciLineToSan } from '../../lib/chess'
import { engine, lineToCp } from '../../lib/engine'
import { celebrate, feedbackBad, feedbackOk, play } from '../../lib/feedback'
import { loadPuzzles, pickPuzzle, type Puzzle } from '../../lib/puzzles'
import { resultBadge } from '../../lib/resultBadge'
import { bumpDaily, emptyChallenge, update, useStore } from '../../lib/store'
import { THEMES, themeName } from '../../data/themes'

const TAG = 'capivarada'
const COLORS = ['rgba(91,160,255,0.9)', 'rgba(230,191,95,0.95)']
const GENERIC = new Set(['middlegame', 'endgame', 'opening', 'short', 'long', 'veryLong', 'oneMove', 'master', 'crushing', 'advantage', 'mate'])

type Option = { uci: string; san: string; safe: boolean }
type Item = { p: Puzzle; options: Option[]; blunder: Option; safe: Option; punish: string[]; line: string; theme: string | null }

async function build(p: Puzzle): Promise<Item | null> {
  const bl = tryMove(new Chess(p.fen), p.moves[0])
  if (!bl) return null
  const r = await engine.search(p.fen, { depth: 10, multipv: 4, tag: TAG })
  const lines = r.lines.filter((l) => l.pv.length)
  if (!lines.length) return null
  const best = lineToCp(lines[0])
  const cand = lines.find((l) => l.pv[0] !== p.moves[0] && lineToCp(l) >= best - 80 && lineToCp(l) > -200)
  if (!cand) return null
  // se o motor acha o lance "errado" quase tão bom quanto o seguro, a pergunta fica injusta: pula
  const blLine = lines.find((l) => l.pv[0] === p.moves[0])
  if (blLine && lineToCp(cand) - lineToCp(blLine) < 150) return null
  const sf = tryMove(new Chess(p.fen), cand.pv[0])
  if (!sf) return null
  const blunder: Option = { uci: p.moves[0], san: bl.san, safe: false }
  const safe: Option = { uci: cand.pv[0], san: sf.san, safe: true }
  const after = new Chess(p.fen)
  tryMove(after, p.moves[0])
  const punish = uciLineToSan(after.fen(), p.moves.slice(1, 6))
  const t = p.themes.find((x) => THEMES[x] && !GENERIC.has(x))
  return {
    p,
    options: Math.random() < 0.5 ? [blunder, safe] : [safe, blunder],
    blunder,
    safe,
    punish,
    line: formatLine(after.fen(), punish),
    theme: t ? themeName(t) : null,
  }
}

function kindOf(san: string) {
  if (san.includes('#')) return 'xeque-mate'
  if (san.includes('+')) return 'xeque'
  if (san.includes('x')) return 'captura'
  return 'ameaça'
}

export function BlunderCheck() {
  const prog = useStore((s) => s.desafios.capivarada) ?? emptyChallenge()
  const rating = useStore((s) => s.puzzle.rating)
  const [all, setAll] = useState<Puzzle[] | null>(null)
  const [item, setItem] = useState<Item | null>(null)
  const [chosen, setChosen] = useState<Option | null>(null)
  const [shown, setShown] = useState<{ fen: string; last: [string, string] | null }>({ fen: '', last: null })
  const [err, setErr] = useState('')
  const [attempt, setAttempt] = useState(0)
  const seen = useRef(new Set<string>())
  const nextRef = useRef<Promise<Item | null> | null>(null)
  const timers = useRef<number[]>([])

  useEffect(() => {
    loadPuzzles().then(setAll, () => setErr('Não foi possível carregar os puzzles.'))
    const list = timers.current
    return () => {
      list.forEach(clearTimeout)
      engine.cancel(TAG)
    }
  }, [])

  // prepara uma posição (tenta outra se o motor não achar um lance seguro claro)
  const prepare = useRef(async (pool: Puzzle[], target: number): Promise<Item | null> => {
    for (let i = 0; i < 6; i++) {
      const p = pickPuzzle(pool, target, { seen: seen.current, spread: 120 })
      if (!p) return null
      seen.current.add(p.id)
      const it = await build(p).catch(() => null)
      if (it) return it
    }
    return null
  })

  const target = Math.round(Math.max(500, Math.min(1900, rating - 100)))

  useEffect(() => {
    if (!all || item || nextRef.current) return
    let alive = true
    void prepare.current(all, target).then((it) => {
      if (!alive) return
      if (!it) setErr('Não consegui montar uma posição agora. Tente de novo.')
      setItem(it)
      if (it) setShown({ fen: it.p.fen, last: null })
    })
    return () => {
      alive = false
    }
  }, [all, item, target, attempt])

  function choose(o: Option) {
    if (!item || chosen) return
    setChosen(o)
    const ok = o.safe
    if (ok) feedbackOk()
    else feedbackBad()
    let streak = 0
    update((d) => {
      const c = { ...emptyChallenge(), ...d.desafios.capivarada }
      c.total += 1
      c.plays = c.total
      if (ok) c.ok += 1
      c.streak = ok ? c.streak + 1 : 0
      c.best = Math.max(c.best, c.streak)
      c.last = c.streak
      c.lastAt = new Date().toISOString()
      d.desafios.capivarada = c
      bumpDaily(d, 'desafios')
      streak = c.streak
    })
    if (ok && streak > 0 && streak % 5 === 0) {
      play('record')
      celebrate(50)
    }
    replay(item)
    // já prepara a próxima enquanto você lê
    if (all) nextRef.current = prepare.current(all, target)
  }

  /** mostra o lance errado e a punição, lance a lance */
  function replay(it: Item) {
    timers.current.forEach(clearTimeout)
    timers.current = []
    const g = new Chess(it.p.fen)
    setShown({ fen: g.fen(), last: null })
    it.p.moves.slice(0, 1 + it.punish.length).forEach((u, i) => {
      timers.current.push(
        window.setTimeout(
          () => {
            const mv = tryMove(g, u)
            if (mv) setShown({ fen: g.fen(), last: [mv.from, mv.to] })
          },
          500 + i * 750,
        ),
      )
    })
  }

  function next() {
    timers.current.forEach(clearTimeout)
    setChosen(null)
    setErr('')
    const pending = nextRef.current
    setItem(null)
    if (!pending) return
    void pending.then((it) => {
      nextRef.current = null
      setItem(it)
      if (it) setShown({ fen: it.p.fen, last: null })
      else setErr('Não consegui montar uma posição agora. Tente de novo.')
    })
  }

  const me = item ? (item.p.fen.split(' ')[1] === 'w' ? 'w' : 'b') : 'w'
  const arrows: Arrow[] = item && !chosen ? item.options.map((o, i) => ({ startSquare: o.uci.slice(0, 2), endSquare: o.uci.slice(2, 4), color: COLORS[i] })) : []
  const pct = prog.total ? Math.round((prog.ok / prog.total) * 100) : 0

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Desafios" to="/desafios" />
          <h1>Capivarada</h1>
          <p className="muted keep">
            {prog.total ? `Acertos ${prog.ok}/${prog.total} (${pct}%) · sequência ${prog.streak} · recorde ${prog.best}` : 'Ache o lance seguro antes de jogar'}
          </p>
        </div>
      </header>
      <div className="train-layout">
        <div className="board-col">
          {item ? (
            <Board
              fen={shown.fen || item.p.fen}
              orientation={me === 'w' ? 'white' : 'black'}
              lastMove={shown.last}
              arrows={arrows}
              badge={chosen && shown.last && shown.last.join('') === item.blunder.uci.slice(0, 4) ? resultBadge(shown.last[1], false) : null}
              id="capivarada"
            />
          ) : (
            <div className="board-placeholder" aria-busy="true">
              <span>{err || 'Preparando a posição…'}</span>
            </div>
          )}
        </div>
        <div className="side-col">
          <div className={'card status-card' + (chosen ? (chosen.safe ? ' solved' : ' failed') : '')}>
            {!item ? (
              <>
                <p className="status-msg">{err || 'O motor está escolhendo os dois lances…'}</p>
                {err && (
                  <div className="actions">
                    <button
                      className="btn primary"
                      onClick={() => {
                        setErr('')
                        setAttempt((n) => n + 1)
                      }}
                    >
                      Tentar de novo
                    </button>
                  </div>
                )}
              </>
            ) : !chosen ? (
              <>
                <p className="status-msg">
                  <span className={'turn-dot ' + me} /> Você joga de <strong>{me === 'w' ? 'brancas' : 'pretas'}</strong> e está entre dois lances. Um deles é uma{' '}
                  <strong>capivarada</strong>. Qual você joga?
                </p>
                <div className="bc-options">
                  {item.options.map((o, i) => (
                    <button key={o.uci} className="btn bc-option" style={{ borderLeftColor: COLORS[i] }} onClick={() => choose(o)}>
                      {o.san}
                    </button>
                  ))}
                </div>
                <p className="muted small">Antes de escolher, olhe a resposta do adversário a cada um: xeques, capturas e ameaças.</p>
              </>
            ) : (
              <>
                <div className={'result ' + (chosen.safe ? 'ok' : 'bad')}>{chosen.safe ? '✓ Isso! Você evitou a capivarada.' : `✗ ${chosen.san} é a capivarada.`}</div>
                <p className="lesson-text">
                  Depois de <strong>{item.blunder.san}</strong>, o adversário tem <strong>{item.punish[0]}</strong> ({kindOf(item.punish[0] ?? '')}
                  {item.theme ? ` — ${item.theme.toLowerCase()}` : ''}).
                </p>
                <p className="ex-solution">{item.line}</p>
                <p className="muted">
                  O lance seguro era <strong>{item.safe.san}</strong>. A checagem que evita isso: antes de soltar a peça, olhe as respostas do adversário — xeques,
                  capturas e ameaças.
                </p>
                <div className="actions">
                  <button className="btn primary" onClick={next}>
                    Próxima posição
                  </button>
                  <button className="btn ghost" onClick={() => replay(item)}>
                    Ver de novo
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
