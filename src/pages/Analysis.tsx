import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Board, type BoardMove } from '../components/Board'
import { ClassIcon } from '../components/ClassIcon'
import { EvalGraph } from '../components/EvalGraph'
import { EvalBar } from '../components/EvalBar'
import { MoveList } from '../components/MoveList'
import { CLASS_LABEL, CLASS_ORDER, CLASS_PHRASE, KEY_CLASSES, analyzeGame, explainPly, parseGame, type AnalyzedPly, type GameAnalysis, type MoveClass } from '../lib/analysis'
import { Chess, formatEval, pgnHeader, splitPgns, todayKey, winPercent, type Color } from '../lib/chess'
import { engine, lineToCp } from '../lib/engine'
import { bumpDaily, update, useStore } from '../lib/store'
import { showBoard, useTopOnMount } from '../lib/ui'
import { calcTip, explainMove, type Explanation } from '../lib/explain'
import { CalcTip, ExplainBlock, LineStepper } from '../components/Explain'
import { useLineView } from '../lib/lineview'
import { BackButton } from '../components/BackButton'
import { buildInsight, gameId } from '../lib/insights'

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
            O motor encontra seus erros. Os mais graves viram exercícios na aba <Link to="/taticas?modo=erros">Meus erros</Link>, e cada partida
            analisada entra no seu <Link to="/raiox">Raio-X</Link>. Comece pelas
            derrotas: procure o <em>primeiro</em> erro grave.
          </p>
        </div>
      </header>
      <div className="tabs">
        <button className={'tab' + (src === 'bot' ? ' on' : '')} onClick={() => setSrc('bot')}>
          Contra o bot
        </button>
        <button className={'tab' + (src === 'online' ? ' on' : '')} onClick={() => setSrc('online')}>
          Chess.com/Lichess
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

const BAD = new Set<MoveClass>(['inaccuracy', 'mistake', 'blunder', 'miss'])
const LIST_ICONS = new Set<MoveClass>(['brilliant', 'great', 'best', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'])

type Retry = { status: 'trying' | 'checking' | 'wrong' | 'right' | 'revealed'; msg: string; fen?: string }

function AnalysisView({ pgn, myColor, setMyColor, onBack }: { pgn: string; myColor: Color; setMyColor: (c: Color) => void; onBack: () => void }) {
  useTopOnMount()
  const [depth, setDepth] = useState(12)
  const [progress, setProgress] = useState<[number, number] | null>([0, 1])
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null)
  const [err, setErr] = useState('')
  const [cur, setCur] = useState(-1)
  const [showBest, setShowBest] = useState(false)
  const [added, setAdded] = useState<number | null>(null)
  const [retry, setRetry] = useState<Retry | null>(null)
  const [detail, setDetail] = useState<{ key: number; played?: Explanation | null; best?: Explanation | null; tip?: string; failed?: boolean } | null>(null)
  const lines = useLineView()
  const closeLine = lines.close
  const runId = useRef(0)

  const parsed = useMemo(() => {
    try {
      return parseGame(pgn)
    } catch {
      return null
    }
  }, [pgn])

  const start = useCallback(
    (d: number) => {
      const id = ++runId.current
      engine.cancel('analysis')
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

  /** Analisa de novo com outra profundidade. */
  function run(d: number) {
    setAnalysis(null)
    setErr('')
    setProgress([0, 1])
    start(d)
  }

  // Raio-X: guarda o resumo desta partida (e atualiza se você trocar a cor)
  useEffect(() => {
    if (!analysis) return
    const id = gameId(pgn)
    update((d) => {
      d.insights[id] = buildInsight(analysis, myColor, id, todayKey())
      const ids = Object.values(d.insights)
        .sort((x, y) => y.date.localeCompare(x.date))
        .slice(60)
        .map((x) => x.id)
      for (const old of ids) delete d.insights[old]
    })
  }, [analysis, myColor, pgn])

  useEffect(() => {
    start(12)
    return () => {
      engine.cancel('analysis')
      engine.cancel('retry')
    }
  }, [start])

  const plies = analysis?.plies ?? []
  const total = parsed ? parsed.game.history().length : 0

  const go = useCallback(
    (i: number) => {
      engine.cancel('retry')
      setCur(Math.max(-1, Math.min(total - 1, i)))
      setShowBest(false)
      setRetry(null)
      closeLine()
    },
    [total, closeLine],
  )

  // explicação detalhada dos momentos importantes (erros, brilhantes, ótimos lances)
  useEffect(() => {
    const p = analysis && cur >= 0 ? analysis.plies[cur] : undefined
    if (!p || !(BAD.has(p.cls) || p.cls === 'brilliant' || p.cls === 'great')) return
    let alive = true
    const key = cur
    void (async () => {
      try {
        const played = await explainMove(p.fenBefore, p.uci, { depth: 12, tag: 'explain' })
        if (!alive) return
        setDetail({ key, played })
        if (!BAD.has(p.cls) || !p.bestUci) return
        const best = await explainMove(p.fenBefore, p.bestUci, { depth: 12, tag: 'explain' })
        if (!alive) return
        setDetail({ key, played, best, tip: calcTip(played, best, p.fenBefore, p.uci) })
      } catch {
        if (alive) setDetail((d) => (d && d.key === key ? { ...d, failed: true } : { key, failed: true }))
      }
    })()
    return () => {
      alive = false
      engine.cancel('explain')
    }
  }, [analysis, cur])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowLeft') setCur((c) => Math.max(-1, c - 1))
      else if (e.key === 'ArrowRight') setCur((c) => Math.min(total - 1, c + 1))
      else return
      engine.cancel('retry')
      closeLine()
      setShowBest(false)
      setRetry(null)
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [total, closeLine])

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
  const inRetry = !!(retry && ply)
  const boardFen = inRetry ? (retry!.fen ?? ply!.fenBefore) : cur < 0 ? startFen : showBest && ply ? ply.fenBefore : history[cur].after
  const lastMove: [string, string] | null = !inRetry && cur >= 0 && !showBest ? [history[cur].from, history[cur].to] : null
  const bestArrow = ply?.bestUci ? [{ startSquare: ply.bestUci.slice(0, 2), endSquare: ply.bestUci.slice(2, 4), color: 'rgba(129,182,76,0.9)' }] : []
  const arrows = inRetry
    ? retry!.status === 'revealed'
      ? bestArrow
      : []
    : showBest && ply
      ? [...bestArrow, { startSquare: ply.uci.slice(0, 2), endSquare: ply.uci.slice(2, 4), color: 'rgba(224,93,68,0.8)' }]
      : []
  const badge = !inRetry && !showBest && ply && analysis ? { square: ply.uci.slice(2, 4), node: <ClassIcon cls={ply.cls} /> } : null
  const evalCp = !analysis ? null : cur < 0 ? (plies[0]?.evalBefore ?? 0) : (showBest || inRetry) && ply ? ply.evalBefore : (plies[cur]?.evalAfter ?? 0)

  const marks: Record<number, { cls: string; icon?: ReactNode }> = {}
  for (const p of plies) marks[p.ply] = { cls: 'c-' + p.cls, icon: LIST_ICONS.has(p.cls) ? <ClassIcon cls={p.cls} size="sm" /> : undefined }

  const keyMoments = plies.filter((p) => KEY_CLASSES.includes(p.cls))
  const nextKey = keyMoments.find((p) => p.ply > cur)
  const prevKey = [...keyMoments].reverse().find((p) => p.ply < cur)
  const myMistakes = plies.filter((p) => p.color === myColor && (p.cls === 'mistake' || p.cls === 'blunder' || p.cls === 'miss'))
  const firstBig = myMistakes[0]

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

  function startRetry() {
    if (!ply) return
    setShowBest(false)
    setRetry({ status: 'trying', msg: `Ache um lance melhor que ${ply.san} para as ${ply.color === 'w' ? 'brancas' : 'pretas'}.` })
  }

  function onRetryMove(m: BoardMove): boolean {
    if (!ply || !retry || (retry.status !== 'trying' && retry.status !== 'wrong')) return false
    const g = new Chess(ply.fenBefore)
    let mv
    try {
      mv = g.move({ from: m.from, to: m.to, promotion: m.promotion })
    } catch {
      return false
    }
    const uci = mv.from + mv.to + (mv.promotion ?? '')
    if (uci === ply.uci) {
      setRetry({ status: 'wrong', msg: `Esse é o lance da partida (${ply.san}). Procure outro!` })
      return false
    }
    if (uci === ply.bestUci) {
      setRetry({ status: 'right', msg: `Correto! ${mv.san} é o melhor lance.`, fen: g.fen() })
      return true
    }
    const san = mv.san
    const fen = g.fen()
    const p = ply
    setRetry({ status: 'checking', msg: 'Verificando seu lance…' })
    void (async () => {
      let cp: number
      if (g.isCheckmate()) cp = 10000
      else if (g.isDraw()) cp = 0
      else {
        const r = await engine.search(fen, { depth: 12, tag: 'retry' })
        cp = r.lines[0] ? -lineToCp(r.lines[0]) : 0
      }
      const sign = p.color === 'w' ? 1 : -1
      const drop = winPercent(sign * p.evalBefore) - winPercent(cp)
      if (drop <= 3) setRetry({ status: 'right', msg: `Boa! ${san} também resolve${p.bestSan ? ` (o motor preferia ${p.bestSan})` : ''}.`, fen })
      else setRetry({ status: 'wrong', msg: `${san} não é o melhor. Tente de novo!` })
    })()
    return false
  }

  const white = analysis?.headers.White ?? pgnHeader(pgn, 'White') ?? 'Brancas'
  const black = analysis?.headers.Black ?? pgnHeader(pgn, 'Black') ?? 'Pretas'
  const flip = myColor === 'b'

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <BackButton label="Outras partidas" onClick={onBack} />
          <h1>
            {white} × {black}
          </h1>
          <p className="muted keep">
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

      <div className={'train-layout review' + (analysis && cur < 0 ? ' review-overview' : '')}>
        <div className="board-col with-eval">
          <EvalBar cp={evalCp} orientation={myColor === 'w' ? 'white' : 'black'} />
          <Board
            fen={lines.board?.fen ?? boardFen}
            orientation={myColor === 'w' ? 'white' : 'black'}
            lastMove={lines.board ? lines.board.lastMove : lastMove}
            arrows={lines.board ? [] : arrows}
            badge={lines.board ? null : badge}
            movable={!lines.view && inRetry && (retry!.status === 'trying' || retry!.status === 'wrong') ? ply!.color : false}
            onMove={onRetryMove}
            id="analysis"
          />
          {lines.view && <LineStepper view={lines.view} setIdx={lines.setIdx} onClose={lines.close} />}
          <div className="nav-btns">
            <button className="btn ghost" onClick={() => go(-1)} aria-label="Início">
              <Icon name="inicio" />
            </button>
            <button className="btn ghost" onClick={() => go(cur - 1)} aria-label="Anterior">
              <Icon name="anterior" />
            </button>
            <button className="btn ghost" onClick={() => go(cur + 1)} aria-label="Próximo">
              <Icon name="proximo" />
            </button>
            <button className="btn ghost" onClick={() => go(total - 1)} aria-label="Fim">
              <Icon name="fim" />
            </button>
          </div>
        </div>

        <div className="side-col">
          {progress && (
            <div className="card review-progress">
              <div className="label">Revisando a partida com o Stockfish (profundidade {depth})…</div>
              <div className="progress">
                <div className="progress-fill" style={{ width: `${(progress[0] / progress[1]) * 100}%` }} />
              </div>
              <p className="muted small">
                {progress[0]}/{progress[1]} posições
              </p>
            </div>
          )}
          {err && <div className="card error">{err}</div>}

          {analysis && cur < 0 && (
            <div className="card review-summary">
              <h2>Revisão da partida</h2>
              {analysis.opening && (
                <p className="opening-name">
                  <ClassIcon cls="book" size="sm" /> {analysis.opening}
                </p>
              )}
              <div className="rs-grid">
                <div className={'rs-player' + (myColor === 'w' ? ' me' : '')}>
                  <span className="rs-dot w" /> {white}
                  {myColor === 'w' && <span className="you">você</span>}
                </div>
                <div />
                <div className={'rs-player right' + (myColor === 'b' ? ' me' : '')}>
                  {myColor === 'b' && <span className="you">você</span>}
                  {black} <span className="rs-dot b" />
                </div>
                <div className="acc-box w">{analysis.accuracy.w.toFixed(1)}</div>
                <div className="rs-label">Precisão</div>
                <div className="acc-box b">{analysis.accuracy.b.toFixed(1)}</div>
              </div>
              <EvalGraph plies={plies} current={cur} onSelect={go} flip={flip} />
              <div className="actions">
                <button
                  className="btn primary big-wide"
                  onClick={() => {
                    go(0)
                    showBoard()
                  }}
                >
                  Começar revisão
                </button>
                {firstBig && (
                  <button
                    className="btn ghost"
                    onClick={() => {
                      go(firstBig.ply)
                      showBoard()
                    }}
                  >
                    Ir para meu 1º erro
                  </button>
                )}
              </div>
              <table className="class-table">
                <tbody>
                  {CLASS_ORDER.map((c) => (
                    <tr key={c}>
                      <td className={'cnt' + (analysis.counts.w[c] ? ' has c-' + c : '')}>{analysis.counts.w[c]}</td>
                      <td className="lbl">
                        <ClassIcon cls={c} size="sm" /> {CLASS_LABEL[c]}
                      </td>
                      <td className={'cnt' + (analysis.counts.b[c] ? ' has c-' + c : '')}>{analysis.counts.b[c]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
            <div className={'card coach c-' + ply.cls}>
              <div className="coach-head">
                <ClassIcon cls={ply.cls} size="lg" />
                <div className="coach-title">
                  <strong>
                    {ply.moveNumber}
                    {ply.color === 'w' ? '.' : '...'} {ply.san}
                  </strong>{' '}
                  {CLASS_PHRASE[ply.cls]}
                </div>
                <span className={'eval-pill ' + (ply.evalAfter >= 0 ? 'w' : 'b')}>{formatEval(ply.evalAfter)}</span>
              </div>
              <p className={'coach-text' + (retry ? ' retry-' + retry.status : '')}>{retry ? retry.msg : explainPly(ply)}</p>
              {!retry && (BAD.has(ply.cls) || ply.cls === 'brilliant' || ply.cls === 'great') && (
                <div className="explain">
                  <ExplainBlock
                    label={BAD.has(ply.cls) ? 'O que aconteceu' : 'Por que funciona'}
                    ex={detail?.key === cur ? detail.played : null}
                    tone={BAD.has(ply.cls) ? 'bad' : 'good'}
                    onShowLine={lines.open}
                    loading={detail?.key === cur && detail.failed ? false : undefined}
                  />
                  {BAD.has(ply.cls) && ply.bestUci && (
                    <ExplainBlock
                      label="Melhor era"
                      ex={detail?.key === cur ? detail.best : null}
                      tone="good"
                      onShowLine={lines.open}
                      loading={detail?.key === cur && detail.failed ? false : undefined}
                    />
                  )}
                  {detail?.key === cur && detail.tip && ply.color === myColor && <CalcTip tip={detail.tip} />}
                </div>
              )}
              {!retry && BAD.has(ply.cls) && ply.bestLine.length > 1 && <p className="small muted">Melhor linha: {ply.bestLine.join(' ')}</p>}
              <div className="actions">
                {!retry && BAD.has(ply.cls) && ply.bestUci && (
                  <button className="btn primary" onClick={startRetry}>
                    ↻ Tentar de novo
                  </button>
                )}
                {retry && (retry.status === 'trying' || retry.status === 'wrong') && (
                  <button className="btn ghost" onClick={() => setRetry({ status: 'revealed', msg: `A solução era ${ply.bestSan}.` })}>
                    Mostrar solução
                  </button>
                )}
                {retry && (
                  <button
                    className="btn ghost"
                    onClick={() => {
                      engine.cancel('retry')
                      setRetry(null)
                    }}
                  >
                    Voltar ao lance da partida
                  </button>
                )}
                {!retry && ply.cls !== 'best' && ply.cls !== 'book' && ply.cls !== 'forced' && ply.bestSan && (
                  <button className="btn ghost" onClick={() => setShowBest((v) => !v)}>
                    {showBest ? 'Ver o lance jogado' : 'Melhor lance'}
                  </button>
                )}
                {!retry && BAD.has(ply.cls) && ply.color === myColor && (
                  <button className="btn ghost" onClick={() => addToReview([ply])}>
                    + Treinar depois
                  </button>
                )}
              </div>
              <div className="coach-nav">
                <span className="small muted">Momentos-chave</span>
                <button className="btn ghost" disabled={!prevKey} onClick={() => prevKey && go(prevKey.ply)} aria-label="Momento-chave anterior">
                  <Icon name="anterior" />
                </button>
                <button className="btn ghost" disabled={!nextKey} onClick={() => nextKey && go(nextKey.ply)} aria-label="Próximo momento-chave">
                  <Icon name="proximo" />
                </button>
                <button className="btn ghost" onClick={() => go(-1)}>
                  Resumo
                </button>
              </div>
            </div>
          )}

          {analysis && cur >= 0 && (
            <div className="card graph-card">
              <EvalGraph plies={plies} current={cur} onSelect={go} flip={flip} />
            </div>
          )}

          <div className="card">
            <MoveList sans={sans} current={cur} onSelect={go} marks={marks} />
          </div>

          {analysis && (
            <div className="card">
              <h3>Seus erros para treinar</h3>
              {myMistakes.length === 0 ? (
                <p className="muted">Nenhum erro grave seu nesta partida. Bom trabalho!</p>
              ) : (
                <>
                  {firstBig && (
                    <p className="small">
                      Seu primeiro erro grave foi no lance <strong>{firstBig.moveNumber}</strong>. Pergunte-se: o que eu não vi ali?
                    </p>
                  )}
                  <div className="chips">
                    {myMistakes.map((p) => (
                      <button
                        key={p.ply}
                        className={'chip c-' + p.cls}
                        onClick={() => {
                          go(p.ply)
                          showBoard()
                        }}
                      >
                        <ClassIcon cls={p.cls} size="sm" />
                        {p.moveNumber}
                        {p.color === 'w' ? '.' : '...'}
                        {p.san}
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
                  <Link to="/taticas?modo=erros">Treinar agora</Link>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
