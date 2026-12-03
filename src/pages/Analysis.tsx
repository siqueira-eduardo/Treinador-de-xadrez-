import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Board } from '../components/Board'
import { EvalBar } from '../components/EvalBar'
import { MoveList } from '../components/MoveList'
import { CLASS_LABEL, CLASS_SYMBOL, analyzeGame, explainPly, parseGame, type AnalyzedPly, type GameAnalysis } from '../lib/analysis'
import { formatEval, pgnHeader, splitPgns, todayKey, type Color } from '../lib/chess'
import { engine } from '../lib/engine'
import { bumpDaily, update, useStore } from '../lib/store'

type Source = 'colar' | 'online' | 'bot'

type ImportedGame = { pgn: string; white: string; black: string; result: string; date: string; label: string }

export default function Analysis() {
  const location = useLocation() as { state?: { pgn?: string; color?: Color } }
  const navigate = useNavigate()
  const [pgn, setPgn] = useState<string | null>(location.state?.pgn ?? null)
  const [myColor, setMyColor] = useState<Color>(location.state?.color ?? 'w')

  if (pgn)
    return (
      <AnalysisView
        key={pgn}
        pgn={pgn}
        myColor={myColor}
        setMyColor={setMyColor}
        onBack={() => {
          setPgn(null)
          navigate('/analise', { replace: true, state: null })
        }}
      />
    )
  return (
    <Picker
      onPick={(p, c) => {
        setMyColor(c)
        setPgn(p)
      }}
    />
  )
}

function Picker({ onPick }: { onPick: (pgn: string, color: Color) => void }) {
  const profile = useStore((s) => s.profile)!
  const botGames = useStore((s) => s.games)
  const [src, setSrc] = useState<Source>(botGames.length ? 'bot' : profile.platform !== 'outro' ? 'online' : 'colar')
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [site, setSite] = useState<'chesscom' | 'lichess'>(profile.platform === 'lichess' ? 'lichess' : 'chesscom')
  const [user, setUser] = useState(profile.platform === 'lichess' ? profile.lichessUser ?? '' : profile.chesscomUser ?? '')
  const [loading, setLoading] = useState(false)
  const [list, setList] = useState<ImportedGame[]>([])

  function guessColor(p: string, username?: string): Color {
    const u = (username ?? user).trim().toLowerCase()
    if (u && (pgnHeader(p, 'Black') ?? '').toLowerCase() === u) return 'b'
    if ((pgnHeader(p, 'Black') ?? '') === 'Você') return 'b'
    return 'w'
  }

  function fromText() {
    setErr('')
    const games = splitPgns(text)
    if (!games.length) return setErr('Cole o PGN de uma partida.')
    try {
      parseGame(games[0])
    } catch {
      return setErr('Não consegui ler esse PGN. Confira se copiou a partida inteira.')
    }
    onPick(games[0], guessColor(games[0]))
  }

  async function fetchGames() {
    const u = user.trim()
    if (!u) return setErr('Digite seu usuário.')
    setErr('')
    setLoading(true)
    setList([])
    try {
      let pgns: string[] = []
      if (site === 'lichess') {
        const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(u)}?max=20&clocks=false&evals=false`, {
          headers: { Accept: 'application/x-chess-pgn' },
        })
        if (r.status === 404) throw new Error('Usuário não encontrado no Lichess.')
        if (!r.ok) throw new Error('O Lichess não respondeu (' + r.status + ').')
        pgns = splitPgns(await r.text())
      } else {
        const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(u.toLowerCase())}/games/archives`)
        if (r.status === 404) throw new Error('Usuário não encontrado no Chess.com.')
        if (!r.ok) throw new Error('O Chess.com não respondeu (' + r.status + ').')
        const { archives } = (await r.json()) as { archives: string[] }
        for (const url of archives.slice(-2).reverse()) {
          const a = await fetch(url)
          if (!a.ok) continue
          const data = (await a.json()) as { games: { pgn?: string; rules?: string }[] }
          pgns.push(...data.games.filter((g) => g.pgn && (g.rules ?? 'chess') === 'chess').map((g) => g.pgn!).reverse())
          if (pgns.length >= 20) break
        }
        pgns = pgns.slice(0, 20)
      }
      if (!pgns.length) throw new Error('Nenhuma partida encontrada.')
      setList(
        pgns.map((p) => {
          const white = pgnHeader(p, 'White') ?? '?'
          const black = pgnHeader(p, 'Black') ?? '?'
          const result = pgnHeader(p, 'Result') ?? '*'
          const date = pgnHeader(p, 'UTCDate') ?? pgnHeader(p, 'Date') ?? ''
          const tc = pgnHeader(p, 'TimeControl') ?? ''
          return { pgn: p, white, black, result, date, label: tc }
        }),
      )
      update((d) => {
        if (!d.profile) return
        if (site === 'lichess') d.profile.lichessUser = u
        else d.profile.chesscomUser = u
      })
    } catch (e) {
      setErr((e as Error).message || 'Falha ao buscar partidas.')
    } finally {
      setLoading(false)
    }
  }

  function outcome(g: ImportedGame): { text: string; cls: string } {
    const c = guessColor(g.pgn)
    if (g.result === '1/2-1/2') return { text: 'Empate', cls: '' }
    const whiteWon = g.result === '1-0'
    const won = (c === 'w') === whiteWon
    return won ? { text: 'Vitória', cls: 'ok' } : { text: 'Derrota', cls: 'bad' }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Análise de partidas</h1>
          <p className="muted">
            O motor encontra seus erros. Os mais graves viram exercícios na aba <Link to="/taticas?modo=erros">Meus erros</Link>. Comece pelas
            derrotas: procure o <em>primeiro</em> erro grave.
          </p>
        </div>
      </header>
      <div className="tabs">
        <button className={'tab' + (src === 'bot' ? ' on' : '')} onClick={() => setSrc('bot')}>
          Partidas contra o bot
        </button>
        <button className={'tab' + (src === 'online' ? ' on' : '')} onClick={() => setSrc('online')}>
          Chess.com / Lichess
        </button>
        <button className={'tab' + (src === 'colar' ? ' on' : '')} onClick={() => setSrc('colar')}>
          Colar PGN
        </button>
      </div>

      {err && <div className="card error">{err}</div>}

      {src === 'bot' && (
        <section className="card">
          {botGames.length === 0 ? (
            <p className="muted">
              Nenhuma partida ainda. <Link to="/jogar">Jogue contra o bot</Link> e volte aqui.
            </p>
          ) : (
            <ul className="game-list">
              {botGames.slice(0, 30).map((g) => (
                <li key={g.id}>
                  <button className="game-item" onClick={() => onPick(g.pgn, g.color)}>
                    <span className={'res ' + (g.result === 'win' ? 'ok' : g.result === 'loss' ? 'bad' : '')}>
                      {g.result === 'win' ? 'Vitória' : g.result === 'loss' ? 'Derrota' : 'Empate'}
                    </span>
                    <span>
                      de {g.color === 'w' ? 'Brancas' : 'Pretas'} vs nível {g.level}
                    </span>
                    <span className="muted small">
                      {g.moves} lances · {g.date.split('-').reverse().join('/')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {src === 'online' && (
        <section className="card">
          <div className="seg">
            <button className={'seg-btn' + (site === 'chesscom' ? ' on' : '')} onClick={() => setSite('chesscom')}>
              Chess.com
            </button>
            <button className={'seg-btn' + (site === 'lichess' ? ' on' : '')} onClick={() => setSite('lichess')}>
              Lichess
            </button>
          </div>
          <div className="inline-edit">
            <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="seu usuário" autoCapitalize="off" onKeyDown={(e) => e.key === 'Enter' && fetchGames()} />
            <button className="btn primary" onClick={fetchGames} disabled={loading}>
              {loading ? 'Buscando…' : 'Buscar partidas'}
            </button>
          </div>
          {list.length > 0 && (
            <ul className="game-list">
              {list.map((g, i) => {
                const o = outcome(g)
                return (
                  <li key={i}>
                    <button className="game-item" onClick={() => onPick(g.pgn, guessColor(g.pgn))}>
                      <span className={'res ' + o.cls}>{o.text}</span>
                      <span>
                        {g.white} × {g.black}
                      </span>
                      <span className="muted small">
                        {g.date.replace(/\./g, '/')} {g.label && `· ${g.label}`}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {src === 'colar' && (
        <section className="card">
          <textarea className="pgn-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={'[Event "..."]\n\n1. e4 e5 2. Nf3 ...'} rows={10} />
          <button className="btn primary" onClick={fromText}>
            Analisar
          </button>
        </section>
      )}
    </div>
  )
}

function AnalysisView({ pgn, myColor, setMyColor, onBack }: { pgn: string; myColor: Color; setMyColor: (c: Color) => void; onBack: () => void }) {
  const [depth, setDepth] = useState(12)
  const [progress, setProgress] = useState<[number, number] | null>(null)
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null)
  const [err, setErr] = useState('')
  const [cur, setCur] = useState(-1)
  const [showBest, setShowBest] = useState(false)
  const [added, setAdded] = useState<number | null>(null)
  const runId = useRef(0)

  const parsed = useMemo(() => {
    try {
      return parseGame(pgn)
    } catch {
      return null
    }
  }, [pgn])

  const run = useCallback(
    (d: number) => {
      const id = ++runId.current
      engine.cancel('analysis')
      setAnalysis(null)
      setErr('')
      setProgress([0, 1])
      analyzeGame(pgn, { depth: d, tag: 'analysis', onProgress: (a, b) => id === runId.current && setProgress([a, b]) })
        .then((a) => {
          if (id !== runId.current) return
          setAnalysis(a)
          setProgress(null)
          update((s) => bumpDaily(s, 'analyses'))
        })
        .catch((e) => id === runId.current && setErr(String(e.message ?? e)))
    },
    [pgn],
  )

  useEffect(() => {
    run(12)
    return () => engine.cancel('analysis')
  }, [run])

  const plies = analysis?.plies ?? []
  const total = parsed ? parsed.game.history().length : 0

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowLeft') setCur((c) => Math.max(-1, c - 1))
      else if (e.key === 'ArrowRight') setCur((c) => Math.min(total - 1, c + 1))
      else return
      setShowBest(false)
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [total])

  if (!parsed) {
    return (
      <div className="page">
        <div className="card error">Não consegui ler o PGN.</div>
        <button className="btn ghost" onClick={onBack}>
          ← Voltar
        </button>
      </div>
    )
  }

  const history = parsed.game.history({ verbose: true })
  const sans = history.map((m) => m.san)
  const startFen = history[0]?.before ?? parsed.game.fen()
  const ply: AnalyzedPly | undefined = cur >= 0 ? plies[cur] : undefined
  const boardFen = cur < 0 ? startFen : showBest && ply ? ply.fenBefore : history[cur].after
  const lastMove: [string, string] | null = cur >= 0 && !showBest ? [history[cur].from, history[cur].to] : null
  const arrows =
    showBest && ply
      ? [
          ...(ply.bestUci ? [{ startSquare: ply.bestUci.slice(0, 2), endSquare: ply.bestUci.slice(2, 4), color: 'rgba(129,182,76,0.9)' }] : []),
          { startSquare: ply.uci.slice(0, 2), endSquare: ply.uci.slice(2, 4), color: 'rgba(224,93,68,0.8)' },
        ]
      : []
  const evalCp = !analysis ? null : cur < 0 ? (plies[0]?.evalBefore ?? 0) : showBest && ply ? ply.evalBefore : plies[cur]?.evalAfter ?? 0

  const marks: Record<number, { cls: string; symbol: string }> = {}
  for (const p of plies) if (p.cls !== 'good') marks[p.ply] = { cls: p.cls, symbol: CLASS_SYMBOL[p.cls] }

  const myMistakes = plies.filter((p) => p.color === myColor && (p.cls === 'mistake' || p.cls === 'blunder'))
  const firstBig = myMistakes[0]

  function go(i: number) {
    setCur(Math.max(-1, Math.min(total - 1, i)))
    setShowBest(false)
  }

  function addToReview(list: AnalyzedPly[]) {
    let n = 0
    update((d) => {
      for (const p of list) {
        if (!p.bestUci) continue
        const id = 'g:' + p.fenBefore
        if (d.review.some((c) => c.id === id)) continue
        const sign = p.color === 'w' ? 1 : -1
        d.review.push({
          id,
          kind: 'game',
          fen: p.fenBefore,
          best: p.bestUci,
          bestCp: sign * p.evalBefore,
          played: p.uci,
          label: p.san,
          box: 0,
          due: todayKey(),
          addedAt: new Date().toISOString(),
        })
        n++
      }
    })
    setAdded(n)
  }

  const white = analysis?.headers.White ?? pgnHeader(pgn, 'White') ?? 'Brancas'
  const black = analysis?.headers.Black ?? pgnHeader(pgn, 'Black') ?? 'Pretas'

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <button className="link-btn back" onClick={onBack}>
            ← Outras partidas
          </button>
          <h1>
            {white} × {black}
          </h1>
          <p className="muted">
            Resultado: {pgnHeader(pgn, 'Result') ?? '*'} · Eu joguei de{' '}
            <button className={'mini-seg' + (myColor === 'w' ? ' on' : '')} onClick={() => setMyColor('w')}>
              Brancas
            </button>
            <button className={'mini-seg' + (myColor === 'b' ? ' on' : '')} onClick={() => setMyColor('b')}>
              Pretas
            </button>
          </p>
        </div>
      </header>

      <div className="train-layout">
        <div className="board-col with-eval">
          <EvalBar cp={evalCp} orientation={myColor === 'w' ? 'white' : 'black'} />
          <Board fen={boardFen} orientation={myColor === 'w' ? 'white' : 'black'} lastMove={lastMove} arrows={arrows} id="analysis" />
          <div className="nav-btns">
            <button className="btn ghost" onClick={() => go(-1)} aria-label="Início">
              ⏮
            </button>
            <button className="btn ghost" onClick={() => go(cur - 1)} aria-label="Anterior">
              ◀
            </button>
            <button className="btn ghost" onClick={() => go(cur + 1)} aria-label="Próximo">
              ▶
            </button>
            <button className="btn ghost" onClick={() => go(total - 1)} aria-label="Fim">
              ⏭
            </button>
          </div>
        </div>

        <div className="side-col">
          {progress && (
            <div className="card">
              <div className="label">Analisando com Stockfish (profundidade {depth})…</div>
              <div className="progress">
                <div className="progress-fill" style={{ width: `${(progress[0] / progress[1]) * 100}%` }} />
              </div>
              <p className="muted small">
                {progress[0]}/{progress[1]} posições
              </p>
            </div>
          )}
          {err && <div className="card error">{err}</div>}

          {analysis && (
            <div className="card summary">
              <div className="acc-row">
                {(['w', 'b'] as Color[]).map((c) => (
                  <div key={c} className={'acc' + (c === myColor ? ' me' : '')}>
                    <div className="label">{c === 'w' ? 'Brancas' : 'Pretas'}{c === myColor ? ' (você)' : ''}</div>
                    <div className="acc-value">{analysis.accuracy[c]}%</div>
                    <div className="small">
                      <span className="cls-blunder">{analysis.counts[c].blunder} ??</span> · <span className="cls-mistake">{analysis.counts[c].mistake} ?</span> ·{' '}
                      <span className="cls-inaccuracy">{analysis.counts[c].inaccuracy} ?!</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="depth-row small muted">
                Profundidade:
                {[10, 12, 15].map((d) => (
                  <button
                    key={d}
                    className={'mini-seg' + (depth === d ? ' on' : '')}
                    onClick={() => {
                      setDepth(d)
                      run(d)
                    }}
                  >
                    {d === 10 ? 'rápida' : d === 12 ? 'normal' : 'profunda'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {ply && analysis && (
            <div className={'card ply-card cls-' + ply.cls}>
              <div className="ply-head">
                <strong>
                  {ply.moveNumber}
                  {ply.color === 'w' ? '.' : '...'} {ply.san}
                </strong>
                <span className={'cls-tag cls-' + ply.cls}>{CLASS_LABEL[ply.cls]}</span>
                <span className="muted small">{formatEval(ply.evalAfter)}</span>
              </div>
              <p>{explainPly(ply)}</p>
              {ply.cls !== 'best' && ply.bestLine.length > 0 && (
                <p className="small muted">Melhor linha: {ply.bestLine.join(' ')}</p>
              )}
              {(ply.cls === 'mistake' || ply.cls === 'blunder' || ply.cls === 'inaccuracy') && (
                <div className="actions">
                  <button className="btn ghost" onClick={() => setShowBest((v) => !v)}>
                    {showBest ? 'Ver o lance jogado' : '👁 Mostrar o melhor lance'}
                  </button>
                  {ply.color === myColor && (
                    <button className="btn ghost" onClick={() => addToReview([ply])}>
                      + Treinar esta posição
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="card">
            <MoveList sans={sans} current={cur} onSelect={go} marks={marks} />
          </div>

          {analysis && (
            <div className="card">
              <h3>Seus momentos-chave</h3>
              {myMistakes.length === 0 ? (
                <p className="muted">Nenhum erro grave seu nesta partida. 👏</p>
              ) : (
                <>
                  {firstBig && (
                    <p className="small">
                      Seu primeiro erro grave foi no lance <strong>{firstBig.moveNumber}</strong>. Pergunte-se: o que eu não vi ali?
                    </p>
                  )}
                  <div className="chips">
                    {myMistakes.map((p) => (
                      <button key={p.ply} className={'chip cls-' + p.cls} onClick={() => go(p.ply)}>
                        {p.moveNumber}
                        {p.color === 'w' ? '.' : '...'}
                        {p.san} {CLASS_SYMBOL[p.cls]}
                      </button>
                    ))}
                  </div>
                  <div className="actions">
                    <button className="btn primary" onClick={() => addToReview(myMistakes)}>
                      {myMistakes.length === 1 ? 'Adicionar este erro ao treino' : `Adicionar meus ${myMistakes.length} erros ao treino`}
                    </button>
                  </div>
                </>
              )}
              {added !== null && (
                <p className="success-msg">
                  {added > 0 ? `${added} posição(ões) adicionada(s). ` : 'Essas posições já estavam no treino. '}
                  <Link to="/taticas?modo=erros">Treinar agora →</Link>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
