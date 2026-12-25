import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { todayKey } from '../lib/date'
import { emptyDaily, streakInfo, update, useStore, type State } from '../lib/store'
import { WeekStrip } from '../components/WeekStrip'
import { PHASES, THINKING_CHECKLIST, dailyTasks, phaseFor } from '../data/plan'
import { PATTERN_THEMES, themeName } from '../data/themes'
import { levelByNumber } from '../lib/botLevels'
import { useSync } from '../lib/sync'
import { Icon } from '../components/Icon'
import { PawnFile } from '../components/PawnFile'
import { InstallCard } from '../components/InstallCard'

const CLOUD_HINT_KEY = 'treinador-xadrez-dica-nuvem'

export default function Dashboard() {
  const s = useStore((st) => st)
  const profile = s.profile!
  const today = { ...emptyDaily(), ...s.daily[todayKey()] }
  const phase = phaseFor(profile.rating)
  // o conteúdo do curso é baixado à parte (o Painel abre rápido)
  const [course, setCourse] = useState<typeof import('../data/lessons') | null>(null)
  useEffect(() => {
    import('../data/lessons').then(setCourse, () => {})
  }, [])
  const lessonsDone = course ? course.LESSONS.filter((l) => s.aulas[l.id]?.done).length : 0
  const nextLesson = course?.LESSONS.find((l) => !s.aulas[l.id]?.done)
  const tasks = dailyTasks(profile.dailyMinutes, profile.rating, { courseDone: !!course && !nextLesson })
  const done = tasks.filter((t) => (today[t.key] ?? 0) >= t.target).length
  const week = streakInfo(s)
  const streak = week.streak
  const [editing, setEditing] = useState(false)
  const [newRating, setNewRating] = useState(String(profile.rating))
  const sync = useSync()
  const [hideCloud, setHideCloud] = useState(() => localStorage.getItem(CLOUD_HINT_KEY) === '1')

  const start = s.ratingLog[0]?.rating ?? profile.rating
  const missing = Math.max(0, profile.goal - profile.rating)

  function saveRating() {
    const r = Number(newRating)
    if (!Number.isFinite(r) || r < 100 || r > 3500) return
    update((d) => {
      d.profile!.rating = r
      const k = todayKey()
      const last = d.ratingLog[d.ratingLog.length - 1]
      if (last && last.date === k) last.rating = r
      else d.ratingLog.push({ date: k, rating: r })
    })
    setEditing(false)
  }

  const weak = weakThemes(s)
  const gameStats = s.games.reduce(
    (a, g) => {
      a[g.result]++
      return a
    },
    { win: 0, loss: 0, draw: 0 },
  )
  const lastGame = s.games[0]
  const dueReview = s.review.filter((c) => c.due <= todayKey()).length
  const platformName = profile.platform === 'chesscom' ? 'Chess.com' : profile.platform === 'lichess' ? 'Lichess' : 'rating'

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{profile.name ? `Olá, ${profile.name}!` : 'Olá!'}</h1>
          <p className="muted">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <div className="streak" title="Sequência de treino (as folgas seguram os dias sem treino)">
          <Icon name="fogo" size={18} /> <strong>{streak}</strong> {streak === 1 ? 'dia' : 'dias'}
        </div>
      </header>

      {course && nextLesson && (
        <section className="card course-cta">
          <span className="cloud-icon">
            <Icon name="aulas" size={28} />
          </span>
          <div className="cloud-text">
            <span className="label">
              {lessonsDone ? 'Continue o curso' : 'Comece o curso'}, aula {course.LESSONS.indexOf(nextLesson) + 1} de {course.LESSONS.length}
            </span>
            <strong>{nextLesson.title}</strong>
            <span className="muted small">{nextLesson.short}</span>
          </div>
          <div className="actions">
            <Link className="btn primary" to={`/aulas/${nextLesson.id}`}>
              {lessonsDone ? 'Continuar' : 'Começar'}
            </Link>
          </div>
        </section>
      )}

      <WeekStrip info={week} />

      <section className="card quick-challenges">
        <div className="card-head">
          <h2>Desafios rápidos</h2>
          <Link className="link-btn" to="/desafios">
            Ver todos
          </Link>
        </div>
        <div className="qc-list">
          <Link className="qc" to="/desafios/capivarada">
            <Icon name="escudo" size={22} />
            <span>
              <strong>Capivarada</strong>
              <span className="muted small">{s.desafios.capivarada?.total ? `${s.desafios.capivarada.ok}/${s.desafios.capivarada.total} certos` : 'ache o lance seguro'}</span>
            </span>
          </Link>
          <Link className="qc" to="/desafios/corrida">
            <Icon name="cronometro" size={22} />
            <span>
              <strong>Corrida</strong>
              <span className="muted small">{s.desafios.corrida?.best ? `recorde ${s.desafios.corrida.best}` : '3 minutos'}</span>
            </span>
          </Link>
          <Link className="qc" to="/desafios/visao">
            <Icon name="alvo" size={22} />
            <span>
              <strong>Visão</strong>
              <span className="muted small">{s.desafios['visao-w']?.best ? `recorde ${s.desafios['visao-w'].best}` : '30 segundos'}</span>
            </span>
          </Link>
        </div>
      </section>

      <section className="card goal-card">
        <div className="goal-top">
          <div>
            <div className="label">Seu rating no {platformName}</div>
            {editing ? (
              <div className="inline-edit">
                <input type="number" inputMode="numeric" aria-label="Novo rating" value={newRating} onChange={(e) => setNewRating(e.target.value)} autoFocus />
                <button className="btn primary" onClick={saveRating}>
                  Salvar
                </button>
                <button className="btn ghost" onClick={() => setEditing(false)}>
                  Cancelar
                </button>
              </div>
            ) : (
              <div className="big-number">
                {profile.rating}
                <button className="link-btn" onClick={() => setEditing(true)}>
                  Atualizar
                </button>
              </div>
            )}
          </div>
          <div className="goal-right">
            <div className="label">Meta</div>
            <div className="big-number gold">{profile.goal}</div>
          </div>
        </div>
        <PawnFile start={start} rating={profile.rating} goal={profile.goal} />
        {missing === 0 ? (
          <p className="goal-foot">
            <Icon name="trofeu" size={18} /> Peão promovido: meta alcançada! Que tal mirar {profile.goal + 200}?
          </p>
        ) : (
          <p className="goal-foot">
            Faltam <strong>{missing}</strong> pontos para promover. Atualize seu rating uma vez por semana para o peão andar.
          </p>
        )}
        {s.ratingLog.length >= 2 && <RatingChart log={s.ratingLog} goal={profile.goal} />}
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Treino de hoje</h2>
            <span className="pill">
              {done}/{tasks.length}
            </span>
          </div>
          <ul className="tasks">
            {tasks.map((t) => {
              const v = Math.min(today[t.key] ?? 0, t.target)
              const ok = v >= t.target
              return (
                <li key={t.id} className={ok ? 'done' : ''}>
                  <span className="check">{ok ? '✓' : ''}</span>
                  <Link to={t.to} className="task-label">
                    {t.label}
                  </Link>
                  <span className="task-count">
                    {v}/{t.target}
                  </span>
                </li>
              )
            })}
          </ul>
          {done === tasks.length && <p className="success-msg">Treino do dia completo. Excelente! Descanse e volte amanhã.</p>}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Seus números</h2>
            <Link className="link-btn" to="/raiox">
              Raio-X das partidas
            </Link>
          </div>
          <div className="stats">
            <Stat label="Rating de puzzles" value={s.puzzle.rating} to="/taticas" />
            <Stat
              label="Puzzles certos"
              value={s.puzzle.solved}
              sub={s.puzzle.attempts ? `${Math.round((s.puzzle.solved / s.puzzle.attempts) * 100)}% de acerto` : '—'}
            />
            <Stat label="Erros para revisar" value={dueReview} sub="vencidos hoje" to="/taticas?modo=erros" />
            <Stat
              label="Vitórias contra o bot"
              value={s.games.length ? `${gameStats.win} de ${s.games.length}` : '—'}
              sub={lastGame ? `${gameStats.draw} empates, ${gameStats.loss} derrotas, última no nível ${levelByNumber(lastGame.level).name}` : 'nenhuma partida ainda'}
              to="/jogar"
            />
          </div>
          {weak.length > 0 && (
            <div className="weak">
              <div className="label">Temas para reforçar</div>
              <div className="chips">
                {weak.map((w) => (
                  <Link key={w.theme} className="chip warn" to={`/taticas?tema=${w.theme}`}>
                    {themeName(w.theme)} {Math.round(w.rate * 100)}%
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {sync.ready && !sync.userId && !hideCloud && (
        <section className="card cloud-hint">
          <span className="cloud-icon">
            <Icon name="nuvem" size={28} />
          </span>
          <div className="cloud-text">
            <strong>Salve seu progresso na nuvem</strong>
            <span className="muted small">Crie uma conta grátis para não perder nada e treinar no celular e no computador.</span>
          </div>
          <div className="actions">
            <Link className="btn primary" to="/conta?modo=criar">
              Criar conta / entrar
            </Link>
            <button
              className="link-btn"
              onClick={() => {
                localStorage.setItem(CLOUD_HINT_KEY, '1')
                setHideCloud(true)
              }}
            >
              Agora não
            </button>
          </div>
        </section>
      )}

      <InstallCard />

      <div className="grid-2">
        <section className="card phase-card">
          <div className="label">Sua fase</div>
          <h2>{phase.title}</h2>
          <p className="focus">{phase.focus}</p>
          <ul className="bullets">
            {phase.goals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <div className="habits">
            {phase.habits.map((h) => (
              <div key={h} className="habit">
                <Icon name="dica" size={18} /> <span>{h}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h2>Antes de cada lance</h2>
          <p className="muted">O hábito que mais faz subir rating até 1500:</p>
          <ol className="checklist">
            {THINKING_CHECKLIST.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
          <div className="actions">
            <Link className="btn ghost" to="/desafios/capivarada">
              <Icon name="escudo" size={18} /> Treinar a checagem
            </Link>
            <Link className="btn ghost" to="/calculo">
              <Icon name="calculo" size={18} /> Treinar cálculo
            </Link>
          </div>
          <details className="roadmap">
            <summary>Ver o roteiro completo até 1500</summary>
            {PHASES.map((p) => (
              <div key={p.id} className={'road-step' + (p.id === phase.id ? ' current' : '')}>
                <strong>{p.title}</strong>
                <span className="muted small">
                  {p.range[1] > 5000 ? `${p.range[0]}+` : `${p.range[0] || 'até'}–${p.range[1]}`}
                </span>
                <p className="small">{p.focus}</p>
              </div>
            ))}
          </details>
        </section>
      </div>
    </div>
  )
}

function Stat({ label, value, sub, to }: { label: string; value: string | number; sub?: string; to?: string }) {
  const inner = (
    <>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </>
  )
  return to ? (
    <Link className="stat" to={to}>
      {inner}
    </Link>
  ) : (
    <div className="stat">{inner}</div>
  )
}

function weakThemes(s: State) {
  return Object.entries(s.puzzle.themes)
    .filter(([t, v]) => PATTERN_THEMES.has(t) && v.a >= 4)
    .map(([theme, v]) => ({ theme, rate: v.s / v.a }))
    .filter((x) => x.rate < 0.7)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 4)
}

function RatingChart({ log, goal }: { log: { date: string; rating: number }[]; goal: number }) {
  const W = 600
  const H = 150
  const pad = 28
  const values = log.map((l) => l.rating)
  const min = Math.min(...values, goal) - 50
  const max = Math.max(...values, goal) + 50
  const x = (i: number) => pad + (i / Math.max(1, log.length - 1)) * (W - pad * 2)
  const y = (v: number) => H - pad - ((v - min) / (max - min)) * (H - pad * 2)
  const pts = log.map((l, i) => `${x(i)},${y(l.rating)}`).join(' ')
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Evolução do rating">
      <line x1={pad} x2={W - pad} y1={y(goal)} y2={y(goal)} className="chart-goal" />
      <text x={W - pad} y={y(goal) - 6} textAnchor="end" className="chart-goal-label">
        meta {goal}
      </text>
      <polyline points={pts} className="chart-line" />
      {log.map((l, i) => (
        <g key={l.date + i}>
          <circle cx={x(i)} cy={y(l.rating)} r={4} className="chart-dot" />
          {(i === 0 || i === log.length - 1) && (
            <text x={x(i)} y={y(l.rating) - 10} textAnchor={i === 0 ? 'start' : 'end'} className="chart-label">
              {l.rating}
            </text>
          )}
        </g>
      ))}
    </svg>
  )
}
