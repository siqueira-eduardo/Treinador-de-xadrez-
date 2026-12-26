import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Board, type BoardMove } from '../components/Board'
import { MoveList } from '../components/MoveList'
import { Icon } from '../components/Icon'
import { EvalBar } from '../components/EvalBar'
import { BOT_LEVELS, botMove, levelByNumber, suggestedLevel } from '../lib/bot'
import { Chess, sideName, todayKey, tryMove, winPercent, type Color } from '../lib/chess'
import { engine, lineToCp } from '../lib/engine'
import { bumpDaily, update, useStore, type GameRecord } from '../lib/store'
import { THINKING_CHECKLIST } from '../data/plan'
import { useTopOnMount, useWakeLock } from '../lib/ui'
import { celebrate, play } from '../lib/feedback'

const START_FEN = new Chess().fen()

type Phase = 'setup' | 'playing'
type Result = { result: GameRecord['result']; reason: string }

export default function Play() {
  const profile = useStore((s) => s.profile)!
  const games = useStore((s) => s.games)
  const [phase, setPhase] = useState<Phase>('setup')
  const [level, setLevel] = useState(() => games[0]?.level ?? suggestedLevel(profile.rating))
  const [colorPref, setColorPref] = useState<'w' | 'b' | 'r'>('w')
  const [coach, setCoach] = useState(true)
  const [showEval, setShowEval] = useState(false)
  const [color, setColor] = useState<Color>('w')

  function start() {
    const c: Color = colorPref === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : colorPref
    setColor(c)
    engine.newGame()
    setPhase('playing')
  }

  if (phase === 'setup') {
    const record = (lvl: number) => {
      const gs = games.filter((g) => g.level === lvl)
      return { w: gs.filter((g) => g.result === 'win').length, d: gs.filter((g) => g.result === 'draw').length, l: gs.filter((g) => g.result === 'loss').length }
    }
    const recent = games.filter((g) => g.level === level).slice(0, 5)
    const wins = recent.filter((g) => g.result === 'win').length
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Jogar contra o computador</h1>
            <p className="muted">Partidas sem pressão para praticar o processo de pensamento. Depois, analise cada partida.</p>
          </div>
        </header>
        <section className="card">
          <h2>Adversário</h2>
          <div className="levels">
            {BOT_LEVELS.map((l) => {
              const r = record(l.level)
              return (
                <button key={l.level} className={'level' + (l.level === level ? ' on' : '')} onClick={() => setLevel(l.level)}>
                  <span className="level-n">Nível {l.level}</span>
                  <strong>{l.name}</strong>
                  <span className="muted small">≈ {l.approx}</span>
                  {r.w + r.d + r.l > 0 && (
                    <span className="small level-rec">
                      {r.w}V {r.d}E {r.l}D
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {recent.length >= 3 && wins >= 3 && level < 8 && (
            <p className="hint-box">
              <Icon name="subir" size={18} /> Você venceu {wins} das últimas {recent.length} contra este nível. Hora de subir para o nível {level + 1}!</p>
          )}
          <p className="muted small">Os ratings são aproximados. Uma boa regra: jogue no nível em que você vence uns 40–60% das partidas.</p>
        </section>
        <section className="card">
          <h2>Opções</h2>
          <div className="field">
            <span>Suas peças</span>
            <div className="seg">
              {(
                [
                  ['w', 'Brancas'],
                  ['b', 'Pretas'],
                  ['r', 'Aleatório'],
                ] as const
              ).map(([v, l]) => (
                <button key={v} className={'seg-btn' + (colorPref === v ? ' on' : '')} onClick={() => setColorPref(v)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <label className="toggle">
            <input type="checkbox" checked={coach} onChange={(e) => setCoach(e.target.checked)} />
            <span>
              <strong>Modo treinador</strong> — avisa quando seu lance entrega material ou permite mate, e deixa você pensar de novo.
            </span>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={showEval} onChange={(e) => setShowEval(e.target.checked)} />
            <span>
              <strong>Mostrar barra de avaliação</strong> — desligado é melhor para treinar (em partidas reais você não tem isso).
            </span>
          </label>
          <button className="btn primary big" onClick={start}>
            Começar partida
          </button>
        </section>
      </div>
    )
  }

  return (
    <Game
      key={'g' + color + level}
      level={level}
      color={color}
      coach={coach}
      showEval={showEval}
      onExit={() => setPhase('setup')}
      onRematch={() => {
        engine.newGame()
        setColor((c) => (c === 'w' ? 'b' : 'w'))
      }}
    />
  )
}

function Game({
  level,
  color,
  coach,
  showEval,
  onExit,
  onRematch,
}: {
  level: number
  color: Color
  coach: boolean
  showEval: boolean
  onExit: () => void
  onRematch: () => void
}) {
  useTopOnMount()
  const navigate = useNavigate()
  const lvl = levelByNumber(level)
  const gameRef = useRef(new Chess())
  const [fen, setFen] = useState(START_FEN)
  const [sans, setSans] = useState<string[]>([])
  const [lastMove, setLastMove] = useState<[string, string] | null>(null)
  const [thinking, setThinking] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [evalCp, setEvalCp] = useState<number | null>(0)
  const [takebacks, setTakebacks] = useState(0)
  const evalCache = useRef(new Map<string, number>())
  const savedRef = useRef(false)
  const alive = useRef(true)
  // tela acesa enquanto a partida está em andamento (celular)
  useWakeLock(!result)

  // roda uma vez por partida (o componente é remontado a cada partida nova)
  const startGame = useEffectEvent(() => {
    const g = gameRef.current
    const bot = `Bot nível ${level} (${lvl.name})`
    g.setHeader('Event', 'Treino contra o bot')
    g.setHeader('Date', todayKey().replace(/-/g, '.'))
    g.setHeader('White', color === 'w' ? 'Você' : bot)
    g.setHeader('Black', color === 'b' ? 'Você' : bot)
    if (color === 'b') botTurn()
  })

  useEffect(() => {
    alive.current = true
    startGame()
    return () => {
      alive.current = false
      engine.cancel('bot')
      engine.cancel('coach')
    }
  }, [])

  function refresh() {
    const g = gameRef.current
    setFen(g.fen())
    setSans(g.history())
    const h = g.history({ verbose: true })
    const last = h[h.length - 1]
    setLastMove(last ? [last.from, last.to] : null)
    if (showEval) evalPosition(g.fen()).then((cp) => alive.current && setEvalCp(cp))
  }

  /** Avaliação do ponto de vista das brancas (cache). */
  async function evalPosition(f: string): Promise<number> {
    const c = evalCache.current.get(f)
    if (c !== undefined) return c
    const g = new Chess(f)
    let cp: number
    if (g.isCheckmate()) cp = g.turn() === 'w' ? -10000 : 10000
    else if (g.isDraw()) cp = 0
    else {
      const r = await engine.search(f, { depth: 11, tag: 'coach' })
      const stm = r.lines[0] ? lineToCp(r.lines[0]) : 0
      cp = g.turn() === 'w' ? stm : -stm
    }
    evalCache.current.set(f, cp)
    return cp
  }

  function checkEnd(): boolean {
    const g = gameRef.current
    if (!g.isGameOver()) return false
    let r: Result
    if (g.isCheckmate()) {
      const loser = g.turn()
      r = loser === color ? { result: 'loss', reason: 'Xeque-mate' } : { result: 'win', reason: 'Xeque-mate!' }
    } else if (g.isStalemate()) r = { result: 'draw', reason: 'Afogamento' }
    else if (g.isInsufficientMaterial()) r = { result: 'draw', reason: 'Material insuficiente' }
    else if (g.isThreefoldRepetition()) r = { result: 'draw', reason: 'Repetição tripla' }
    else r = { result: 'draw', reason: 'Regra dos 50 lances' }
    endGame(r)
    return true
  }

  function endGame(r: Result) {
    setResult(r)
    if (!savedRef.current && r.result === 'win') {
      play('record')
      celebrate()
    }
    if (savedRef.current) return
    savedRef.current = true
    const g = gameRef.current
    const res = r.result === 'draw' ? '1/2-1/2' : (r.result === 'win') === (color === 'w') ? '1-0' : '0-1'
    g.setHeader('Result', res)
    const pgn = g.pgn()
    update((d) => {
      d.games.unshift({
        id: Date.now().toString(36),
        date: todayKey(),
        level,
        color,
        result: r.result,
        pgn,
        moves: Math.ceil(g.history().length / 2),
      })
      d.games = d.games.slice(0, 100)
      bumpDaily(d, 'games')
    })
  }

  async function botTurn() {
    const g = gameRef.current
    if (g.isGameOver() || g.turn() === color) return
    setThinking(true)
    const startT = Date.now()
    const uci = await botMove(g.fen(), lvl, 'bot')
    const wait = Math.max(0, 450 - (Date.now() - startT))
    await new Promise((r) => setTimeout(r, wait))
    if (!alive.current) return
    setThinking(false)
    if (!uci || gameRef.current !== g || g.turn() === color) return
    tryMove(g, uci)
    refresh()
    if (!checkEnd() && coach) {
      // pré-calcula a avaliação para o modo treinador
      evalPosition(g.fen()).catch(() => {})
    }
  }

  function onMove(m: BoardMove): boolean {
    const g = gameRef.current
    if (result || thinking || checking || warning || g.turn() !== color) return false
    const before = g.fen()
    const mv = g.move({ from: m.from, to: m.to, promotion: m.promotion })
    if (!mv) return false
    refresh()
    if (checkEnd()) return true
    if (!coach) {
      botTurn()
      return true
    }
    setChecking(true)
    Promise.all([evalPosition(before), evalPosition(g.fen())])
      .then(([b, a]) => {
        if (!alive.current) return
        setChecking(false)
        const sign = color === 'w' ? 1 : -1
        const drop = winPercent(sign * b) - winPercent(sign * a)
        const mineAfter = sign * a
        if (drop >= 22 && mineAfter < 300) {
          let text = 'Cuidado! Esse lance parece ruim.'
          if (mineAfter <= -9000) text = 'Cuidado: esse lance permite xeque-mate!'
          else if (sign * b - mineAfter >= 250) text = 'Cuidado: esse lance parece entregar material. O que o adversário pode capturar ou atacar agora?'
          setWarning(text)
        } else botTurn()
      })
      .catch(() => {
        setChecking(false)
        botTurn()
      })
    return true
  }

  function takeBack() {
    const g = gameRef.current
    setWarning(null)
    // desfaz até ser a sua vez de novo
    g.undo()
    if (g.turn() !== color) g.undo()
    setTakebacks((t) => t + 1)
    refresh()
  }

  function keepMove() {
    setWarning(null)
    botTurn()
  }

  function resign() {
    if (result) return
    endGame({ result: 'loss', reason: 'Você abandonou' })
  }

  function analyze() {
    navigate('/analise', { state: { pgn: gameRef.current.pgn(), color } })
  }

  const view = new Chess(fen)
  const myTurn = view.turn() === color && !result
  const resultText = result ? (result.result === 'win' ? 'Vitória!' : result.result === 'loss' ? 'Derrota' : 'Empate') : ''

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>
            Você ({sideName(color)}) × Bot nível {level} — {lvl.name}
          </h1>
          <p className="muted">≈ {lvl.approx} · {coach ? 'modo treinador ligado' : 'sem ajuda'}</p>
        </div>
      </header>
      <div className="train-layout">
        <div className={'board-col' + (showEval ? ' with-eval' : '')}>
          {showEval && <EvalBar cp={evalCp} orientation={color === 'w' ? 'white' : 'black'} />}
          <Board fen={fen} orientation={color === 'w' ? 'white' : 'black'} movable={myTurn && !warning && !checking ? color : false} onMove={onMove} lastMove={lastMove} id="play" />
        </div>
        <div className="side-col">
          <div className="card status-card">
            {result ? (
              <>
                <div className={'result ' + (result.result === 'win' ? 'ok' : result.result === 'loss' ? 'bad' : '')}>{resultText}</div>
                <p className="muted">{result.reason}</p>
                <div className="actions">
                  <button className="btn primary" onClick={analyze}>
                    Analisar esta partida
                  </button>
                  <button className="btn ghost" onClick={onRematch}>
                    Revanche (trocar cores)
                  </button>
                  <button className="btn ghost" onClick={onExit}>
                    Mudar nível
                  </button>
                </div>
              </>
            ) : warning ? (
              <div className="coach-warning">
                <p>{warning}</p>
                <div className="actions">
                  <button className="btn primary" onClick={takeBack}>
                    ↶ Voltar e pensar de novo
                  </button>
                  <button className="btn ghost" onClick={keepMove}>
                    Manter o lance
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="status-msg">
                  {checking ? 'O treinador está conferindo seu lance…' : thinking ? 'O bot está pensando…' : myTurn ? 'Sua vez.' : '…'}
                </p>
                {view.inCheck() && myTurn && <p className="warn-text">Você está em xeque!</p>}
                <div className="actions">
                  <button className="btn ghost" onClick={resign}>
                    <Icon name="bandeira" size={18} /> Abandonar
                  </button>
                  {coach && sans.length >= 2 && (
                    <button className="btn ghost" onClick={takeBack} disabled={!myTurn || checking}>
                      ↶ Voltar lance
                    </button>
                  )}
                </div>
              </>
            )}
            {takebacks > 0 && <p className="muted small">Lances voltados: {takebacks}</p>}
          </div>
          <div className="card">
            <MoveList sans={sans} />
          </div>
          <div className="card">
            <div className="label">Antes de cada lance</div>
            <ol className="checklist compact">
              {THINKING_CHECKLIST.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}
