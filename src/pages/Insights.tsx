// Raio-X: o que as suas partidas analisadas mostram (precisão, onde você erra, com que peça, vantagens que escaparam).
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Mascot } from '../components/Mascot'
import { PHASE_NAME, PIECE_NAME, totals, type GameInsight, type Phase } from '../lib/insights'
import { useStore } from '../lib/store'

const ADVICE: Record<Phase, { text: string; to: string; cta: string }> = {
  o: { text: 'Seus erros se concentram nos primeiros 10 lances. Um repertório pequeno e os princípios de abertura resolvem boa parte disso.', to: '/aberturas', cta: 'Treinar aberturas' },
  m: { text: 'O meio-jogo é onde você mais erra: lances que deixam peças sem defesa ou ignoram a ameaça do adversário.', to: '/desafios/capivarada', cta: 'Treinar a checagem' },
  e: { text: 'Os finais são o seu ponto fraco: posições simplificadas pedem técnica, não só tática.', to: '/finais', cta: 'Treinar finais' },
}

function dateBr(k: string) {
  const [y, m, d] = k.split('-')
  return `${d}/${m}/${y.slice(2)}`
}

export default function Insights() {
  const map = useStore((s) => s.insights)
  const games = useMemo(() => Object.values(map).sort((a, b) => a.date.localeCompare(b.date)), [map])
  const t = useMemo(() => totals(games), [games])
  const [active, setActive] = useState<number | null>(null)
  const [table, setTable] = useState(false)

  if (!games.length)
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Raio-X</h1>
            <p className="muted">O que as suas partidas mostram: onde você erra, com que peça e quantas vitórias escaparam.</p>
          </div>
        </header>
        <section className="card empty-state">
          <Mascot mood="think" size={72} />
          <h2>Analise uma partida para ver seu Raio-X</h2>
          <p className="muted">Importe uma partida do Chess.com ou do Lichess, ou jogue contra o bot. Cada partida analisada entra aqui.</p>
          <div className="actions">
            <Link className="btn primary" to="/analise">
              Analisar uma partida
            </Link>
          </div>
        </section>
      </div>
    )

  const recent = games.slice(-12)
  const allMoves = t.moves.o + t.moves.m + t.moves.e
  const allErrors = t.errors.o + t.errors.m + t.errors.e
  const perTen = allMoves ? Math.round((allErrors / allMoves) * 100) / 10 : 0
  const maxRate = Math.max(0.1, t.rate.o, t.rate.m, t.rate.e)
  const pieceMax = Math.max(1, ...t.pieces.map((p) => p[1]))
  const act = active !== null ? recent[active] : null

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Raio-X</h1>
          <p className="muted">
            {t.games} {t.games === 1 ? 'partida analisada' : 'partidas analisadas'}: {t.wins} {t.wins === 1 ? 'vitória' : 'vitórias'}, {t.draws}{' '}
            {t.draws === 1 ? 'empate' : 'empates'} e {t.losses} {t.losses === 1 ? 'derrota' : 'derrotas'}.
          </p>
        </div>
      </header>

      <div className="kpi-row">
        <div className="kpi">
          <span className="kpi-label">Precisão média</span>
          <strong className="kpi-value">{t.acc}%</strong>
        </div>
        <div className="kpi">
          <span className="kpi-label">Erros a cada 10 lances</span>
          <strong className="kpi-value">{perTen.toFixed(1).replace('.', ',')}</strong>
        </div>
        <div className="kpi">
          <span className="kpi-label">Vitórias que escaparam</span>
          <strong className="kpi-value">{t.wasted.length}</strong>
        </div>
      </div>

      <section className="card chart-card">
        <h2>Precisão por partida</h2>
        <p className="muted small">As últimas {recent.length}. Toque numa coluna para ver a partida.</p>
        <div className="col-chart" role="group" aria-label="Precisão de cada partida">
          <div className="col-ref" style={{ bottom: `${t.acc}%` }} aria-hidden>
            <span>média {t.acc}%</span>
          </div>
          {recent.map((g, i) => (
            <button
              key={g.id}
              className={'col' + (i === active ? ' on' : '')}
              style={{ height: `${Math.max(3, g.acc)}%` }}
              aria-label={`${dateBr(g.date)}, ${g.opening ?? 'partida'}: precisão ${g.acc}%`}
              onClick={() => setActive(i === active ? null : i)}
              onMouseEnter={() => setActive(i)}
            />
          ))}
        </div>
        <div className="col-axis" aria-hidden>
          <span>{dateBr(recent[0].date)}</span>
          <span>{dateBr(recent[recent.length - 1].date)}</span>
        </div>
        {act && (
          <p className="chart-tip" role="status">
            <strong>{act.acc}%</strong> em {dateBr(act.date)}, {act.opening ?? 'partida'} ({act.result === 'win' ? 'vitória' : act.result === 'loss' ? 'derrota' : act.result === 'draw' ? 'empate' : 'sem resultado'})
          </p>
        )}
      </section>

      <section className="card chart-card">
        <h2>Onde você mais erra</h2>
        <p className="muted small">Erros e capivaradas a cada 10 lances seus, por fase da partida.</p>
        <ul className="meter-list">
          {(['o', 'm', 'e'] as Phase[]).map((ph) => (
            <li key={ph} className={ph === t.worst ? 'hot' : ''}>
              <span className="ml-name">{PHASE_NAME[ph]}</span>
              <span className="ml-track">
                <span style={{ width: `${(t.rate[ph] / maxRate) * 100}%` }} />
              </span>
              <span className="ml-val">{t.moves[ph] ? t.rate[ph].toFixed(1).replace('.', ',') : '—'}</span>
            </li>
          ))}
        </ul>
        {t.worst && (
          <div className="advice">
            <p>{ADVICE[t.worst].text}</p>
            <Link className="btn ghost" to={ADVICE[t.worst].to}>
              {ADVICE[t.worst].cta}
            </Link>
          </div>
        )}
      </section>

      {t.pieces.length > 0 && (
        <section className="card chart-card">
          <h2>Com que peça você erra</h2>
          <p className="muted small">A peça que você mexeu nos seus erros e capivaradas.</p>
          <ul className="meter-list">
            {t.pieces.slice(0, 6).map(([k, v], i) => (
              <li key={k} className={i === 0 ? 'hot' : ''}>
                <span className="ml-name">{PIECE_NAME[k] ?? k}</span>
                <span className="ml-track">
                  <span style={{ width: `${(v / pieceMax) * 100}%` }} />
                </span>
                <span className="ml-val">{v}</span>
              </li>
            ))}
          </ul>
          {t.pieces[0] && t.pieces[0][0] === 'q' && <p className="muted small">A dama é a peça mais valiosa e a mais exposta: antes de movê-la, confira se ela não fica atacada.</p>}
        </section>
      )}

      <section className="card">
        <h2>Vitórias que escaparam</h2>
        {t.wasted.length ? (
          <>
            <p className="muted">
              Em {t.wasted.length} {t.wasted.length === 1 ? 'partida você esteve' : 'partidas você esteve'} ganhando por 3 peões ou mais e não venceu. Jogue essas
              posições de novo contra o computador.
            </p>
            <div className="actions">
              <Link className="btn primary" to="/desafios/converter">
                <Icon name="converter" size={18} /> Converter a vantagem
              </Link>
            </div>
          </>
        ) : (
          <p className="muted">Nenhuma até agora: quando você chegou a ganhar por 3 peões, venceu.</p>
        )}
      </section>

      <section className="card">
        <button className="link-btn" onClick={() => setTable((v) => !v)} aria-expanded={table}>
          {table ? 'Esconder a tabela' : 'Ver tudo em tabela'}
        </button>
        {table && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Abertura</th>
                  <th>Resultado</th>
                  <th>Precisão</th>
                  <th>Erros</th>
                </tr>
              </thead>
              <tbody>
                {[...games].reverse().map((g: GameInsight) => (
                  <tr key={g.id}>
                    <td>{dateBr(g.date)}</td>
                    <td>{g.opening ?? '—'}</td>
                    <td>{g.result === 'win' ? 'Vitória' : g.result === 'loss' ? 'Derrota' : g.result === 'draw' ? 'Empate' : '—'}</td>
                    <td>{g.acc}%</td>
                    <td>{g.errors.o + g.errors.m + g.errors.e}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
