// "Converter a vantagem" (ideia do Aimchess): você está ganhando; mantenha a vantagem contra o motor.
// Posições das suas partidas analisadas (vantagens que escaparam) e do fim de puzzles já ganhos.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BackButton } from '../BackButton'
import { PlayPosition } from '../PlayPosition'
import { Chess, tryMove } from '../../lib/chess'
import { engine, lineToCp } from '../../lib/engine'
import { loadPuzzles, type Puzzle } from '../../lib/puzzles'
import { convertCandidates, puzzleEnd, solutionGain } from '../../lib/playSources'
import { bumpDaily, emptyChallenge, update, useStore } from '../../lib/store'
import type { GameInsight } from '../../lib/insights'

const TAG = 'converter-prep'
type Pick = { fen: string; source: 'game' | 'puzzle'; label: string; key: string }

/** Do fim de um puzzle, deixa o motor responder: você recebe a posição ganha para jogar. */
async function fromPuzzle(p: Puzzle): Promise<Pick | null> {
  const end = puzzleEnd(p)
  if (!end) return null
  const r = await engine.search(end.fen, { depth: 8, tag: TAG })
  const g = new Chess(end.fen)
  const mv = r.bestMove ? tryMove(g, r.bestMove) : null
  if (!mv || g.isGameOver()) return null
  // confere que continua ganho (de pelo menos +3)
  const check = await engine.search(g.fen(), { depth: 10, tag: TAG })
  const cp = check.lines[0] ? lineToCp(check.lines[0]) : 0
  if (cp < 300 || cp >= 9000) return null
  return { fen: g.fen(), source: 'puzzle', label: `posição de treino (vantagem de ${(cp / 100).toFixed(1).replace('.', ',')})`, key: p.id }
}

export function Convert() {
  const prog = useStore((s) => s.desafios.converter) ?? emptyChallenge()
  const insights = useStore((s) => s.insights)
  const [all, setAll] = useState<Puzzle[] | null>(null)
  const [pick, setPick] = useState<Pick | null>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const seen = useRef(new Set<string>())

  const mine: GameInsight[] = useMemo(
    () =>
      Object.values(insights)
        .filter((g) => g.wasted)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 8),
    [insights],
  )

  useEffect(() => {
    loadPuzzles().then(setAll, () => setErr('Não foi possível carregar as posições.'))
    return () => engine.cancel(TAG)
  }, [])

  async function training() {
    if (!all) return
    setLoading(true)
    setErr('')
    const pool = convertCandidates(all).filter((p) => !seen.current.has(p.id))
    for (let i = 0, tries = 0; i < 6 && tries < 200; tries++) {
      const p = pool[Math.floor(Math.random() * pool.length)]
      if (!p) break
      seen.current.add(p.id)
      if (solutionGain(p) < 3) continue // só posições em que você termina com pelo menos uma peça a mais
      i++
      const it = await fromPuzzle(p).catch(() => null)
      if (it) {
        setPick(it)
        setLoading(false)
        return
      }
    }
    setLoading(false)
    setErr('Não consegui montar uma posição agora. Tente de novo.')
  }

  function record(ok: boolean) {
    update((d) => {
      const c = { ...emptyChallenge(), ...d.desafios.converter }
      c.total += 1
      c.plays = c.total
      if (ok) c.ok += 1
      c.streak = ok ? c.streak + 1 : 0
      c.best = Math.max(c.best, c.streak)
      c.last = c.streak
      c.lastAt = new Date().toISOString()
      d.desafios.converter = c
      bumpDaily(d, 'desafios')
    })
  }

  if (pick)
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <BackButton label="Converter a vantagem" onClick={() => setPick(null)} />
            <h1>Converter a vantagem</h1>
            <p className="muted keep">{pick.source === 'game' ? 'Da sua partida' : 'Posição de treino'}</p>
          </div>
        </header>
        <PlayPosition
          key={pick.key}
          fen={pick.fen}
          goal={{ kind: 'convert', moves: pick.source === 'game' ? 12 : 10 }}
          intro={
            pick.source === 'game'
              ? `Nesta posição você estava ganhando (${pick.label}) e a partida escapou. Jogue de novo contra o computador.`
              : 'Você está ganhando. Troque peças, proteja o rei e não dê contra-jogo: é assim que vantagem vira vitória.'
          }
          onDone={record}
          next={
            pick.source === 'puzzle' ? (
              <button className="btn primary" onClick={() => void training()} disabled={loading}>
                {loading ? 'Preparando…' : 'Outra posição'}
              </button>
            ) : (
              <button className="btn primary" onClick={() => setPick(null)}>
                Escolher outra
              </button>
            )
          }
          id="converter"
        />
      </div>
    )

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Desafios" to="/desafios" />
          <h1>Converter a vantagem</h1>
          <p className="muted">
            Ganhar material é metade do trabalho. Aqui você começa ganhando e precisa manter a vantagem contra o computador por 10 a 12 lances.
          </p>
        </div>
      </header>
      <div className="lesson-solo">
        <section className="card">
          <h2>Das suas partidas</h2>
          {mine.length ? (
            <ul className="convert-list">
              {mine.map((g) => (
                <li key={g.id}>
                  <button
                    className="convert-item"
                    onClick={() =>
                      setPick({ fen: g.wasted!.fen, source: 'game', label: `+${(g.wasted!.cp / 100).toFixed(1).replace('.', ',')} no lance ${g.wasted!.move}`, key: g.id })
                    }
                  >
                    <strong>{g.opening ?? 'Partida analisada'}</strong>
                    <span className="muted small">
                      {g.result === 'loss' ? 'Derrota' : g.result === 'draw' ? 'Empate' : 'Partida'} de {g.date.split('-').reverse().join('/')}: você chegou a +
                      {(g.wasted!.cp / 100).toFixed(1).replace('.', ',')} no lance {g.wasted!.move}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              Ainda não há vantagens desperdiçadas. Analise suas partidas em <Link to="/analise">Análise</Link>: quando você estiver ganhando e não vencer, a posição
              aparece aqui.
            </p>
          )}
        </section>
        <section className="card">
          <h2>Posições de treino</h2>
          <p className="muted">Posições do fim de puzzles reais, depois da tática: você já tem a vantagem e o computador tenta se salvar.</p>
          {err && <p className="warn-text">{err}</p>}
          <div className="actions">
            <button className="btn primary" onClick={() => void training()} disabled={!all || loading}>
              {loading ? 'Preparando a posição…' : 'Jogar uma posição'}
            </button>
          </div>
          {prog.total > 0 && (
            <p className="muted small">
              Convertidas: {prog.ok} de {prog.total}. Melhor sequência: {prog.best}.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
