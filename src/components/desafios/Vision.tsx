// "Visão do tabuleiro": 30 segundos para tocar nas casas pedidas (como os treinos de coordenadas
// do Lichess e do Chess.com). Ajuda a ler os lances das explicações (Nf3, Bxf7+...) sem esforço.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Board } from '../Board'
import { BackButton } from '../BackButton'
import { Icon } from '../Icon'
import { buzz, celebrate, play } from '../../lib/feedback'
import { bumpDaily, emptyChallenge, getState, update, useStore } from '../../lib/store'

const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1'
const DURATION = 30_000
const FILES = 'abcdefgh'

function randomSquare(not?: string): string {
  let sq: string
  do sq = FILES[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8))
  while (sq === not)
  return sq
}

type Side = 'w' | 'b'

export function Vision() {
  const recW = useStore((s) => s.desafios['visao-w']?.best ?? 0)
  const recB = useStore((s) => s.desafios['visao-b']?.best ?? 0)
  const [side, setSide] = useState<Side>('w')
  const [coords, setCoords] = useState(true)
  const [phase, setPhase] = useState<'intro' | 'playing' | 'over'>('intro')
  const [target, setTarget] = useState('e4')
  const [score, setScore] = useState(0)
  const [misses, setMisses] = useState(0)
  const [left, setLeft] = useState(DURATION)
  const [flash, setFlash] = useState<{ sq: string; ok: boolean; key: number } | null>(null)
  const [result, setResult] = useState<{ score: number; misses: number; record: boolean; prev: number } | null>(null)
  const endsAt = useRef(0)
  const scoreRef = useRef(0)
  const missRef = useRef(0)
  const over = useRef(true)

  useEffect(() => {
    if (phase !== 'playing') return
    const t = window.setInterval(() => {
      const ms = endsAt.current - Date.now()
      setLeft(Math.max(0, ms))
      if (ms <= 0) finish()
    }, 100)
    return () => window.clearInterval(t)
    // finish só lê refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  function start() {
    over.current = false
    scoreRef.current = 0
    missRef.current = 0
    setScore(0)
    setMisses(0)
    setFlash(null)
    setResult(null)
    setTarget(randomSquare())
    endsAt.current = Date.now() + DURATION
    setLeft(DURATION)
    setPhase('playing')
    window.scrollTo(0, 0)
  }

  function tap(sq: string) {
    if (phase !== 'playing' || over.current) return
    const ok = sq === target
    setFlash({ sq, ok, key: Date.now() })
    if (ok) {
      scoreRef.current += 1
      setScore(scoreRef.current)
      play('tick')
      buzz(8)
      setTarget(randomSquare(target))
    } else {
      missRef.current += 1
      setMisses(missRef.current)
      play('bad')
      buzz([30, 40, 30])
    }
  }

  function finish() {
    if (over.current) return
    over.current = true
    const key = side === 'w' ? 'visao-w' : 'visao-b'
    const prev = getState().desafios[key]?.best ?? 0
    const s = scoreRef.current
    const record = s > 0 && s > prev
    update((d) => {
      const c = { ...emptyChallenge(), ...d.desafios[key] }
      c.plays += 1
      c.best = Math.max(c.best, s)
      c.last = s
      c.lastAt = new Date().toISOString()
      c.ok += s
      c.total += s + missRef.current
      d.desafios[key] = c
      bumpDaily(d, 'desafios')
    })
    if (record) {
      play('record')
      celebrate()
    }
    setResult({ score: s, misses: missRef.current, record, prev })
    setPhase('over')
  }

  const best = side === 'w' ? recW : recB
  const highlights: Record<string, CSSProperties> = {}
  if (flash) highlights[flash.sq] = { background: flash.ok ? 'rgba(129,182,76,0.85)' : 'rgba(224,93,68,0.8)' }
  const secs = Math.ceil(left / 1000)

  if (phase !== 'playing')
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <BackButton label="Desafios" to="/desafios" />
            <h1>Visão do tabuleiro</h1>
          </div>
        </header>
        <div className="lesson-solo">
          <div className={'card rush-intro' + (result?.record ? ' record' : '')}>
            {result ? (
              <>
                <div className="label">{result.record ? 'Novo recorde!' : 'Fim'}</div>
                <div className="rush-big">{result.score}</div>
                <div className="muted">
                  {result.score === 1 ? 'casa certa' : 'casas certas'} em 30 segundos{result.misses ? ` · ${result.misses} ${result.misses === 1 ? 'erro' : 'erros'}` : ''}
                </div>
                <p className="muted">{result.record ? (result.prev ? `Recorde anterior: ${result.prev}` : 'Sua primeira marca deste lado.') : `Seu recorde ${side === 'w' ? 'de brancas' : 'de pretas'}: ${best}`}</p>
              </>
            ) : (
              <>
                <span className="rush-icon">
                  <Icon name="alvo" size={34} />
                </span>
                <ul className="idea-list">
                  <li>
                    Aparece o nome de uma casa (por exemplo <strong>e4</strong>). Toque nela no tabuleiro o mais rápido que puder.
                  </li>
                  <li>
                    São <strong>30 segundos</strong>. Treine dos dois lados: de pretas o tabuleiro fica virado.
                  </li>
                  <li>Quem acha as casas sem pensar lê as explicações e calcula linhas muito mais rápido.</li>
                </ul>
              </>
            )}
            <div className="field">
              <span>Lado</span>
              <div className="seg">
                <button className={'seg-btn' + (side === 'w' ? ' on' : '')} onClick={() => setSide('w')}>
                  Brancas {recW ? `· ${recW}` : ''}
                </button>
                <button className={'seg-btn' + (side === 'b' ? ' on' : '')} onClick={() => setSide('b')}>
                  Pretas {recB ? `· ${recB}` : ''}
                </button>
              </div>
            </div>
            <label className="toggle">
              <input type="checkbox" checked={coords} onChange={(e) => setCoords(e.target.checked)} />
              <span>
                <strong>Mostrar coordenadas</strong> na borda (desligue quando ficar fácil).
              </span>
            </label>
            <div className="actions">
              <button className="btn primary big" onClick={start}>
                {result ? 'Jogar de novo' : 'Começar'}
              </button>
              {result && (
                <Link className="btn ghost" to="/desafios">
                  Outros desafios
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    )

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Desafios" to="/desafios" />
          <h1>Visão do tabuleiro</h1>
          <p className="muted keep">Recorde {side === 'w' ? 'de brancas' : 'de pretas'}: {best}</p>
        </div>
      </header>
      <div className="rush-hud" role="status">
        <span className={'rush-clock' + (secs <= 5 ? ' low' : '')}>
          <Icon name="cronometro" size={20} /> 0:{String(secs).padStart(2, '0')}
        </span>
        <span className="vision-target" aria-label={`Toque na casa ${target}`}>
          {target}
        </span>
        <span className="rush-score">
          <strong>{score}</strong> {misses ? `· ${misses} ✗` : ''}
        </span>
      </div>
      <div className="train-layout">
        <div className="board-col">
          <Board fen={EMPTY} orientation={side === 'w' ? 'white' : 'black'} onSquareTap={tap} notation={coords} sound={false} highlights={highlights} id="visao" />
        </div>
        <div className="side-col">
          <div className="card status-card">
            <p className="status-msg">
              Toque na casa <strong>{target}</strong>.
            </p>
            <div className="actions">
              <button className="btn ghost" onClick={finish}>
                Encerrar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
