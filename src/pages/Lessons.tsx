// Curso "Aulas": mapa do curso e o player de cada aula (explicação, exemplo, exercícios e prática).
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Arrow } from 'react-chessboard'
import { Board } from '../components/Board'
import { Exercise, type ExerciseSpec } from '../components/Exercise'
import { Icon } from '../components/Icon'
import { Chess, todayKey } from '../lib/chess'
import { loadPuzzles, pickPuzzle, type Puzzle } from '../lib/puzzles'
import { recordPuzzle } from '../lib/puzzleRecord'
import { bumpDaily, getState, update, useStore } from '../lib/store'
import { THEMES, themeName } from '../data/themes'
import { LESSONS, MODULES, type DemoStep, type Lesson, type LessonStep, type PracticeStep, type TextStep, type TryStep } from '../data/lessons'
import { BackButton } from '../components/BackButton'
import { celebrate, play } from '../lib/feedback'

const COLORS: Record<string, string> = {
  g: 'rgba(129,182,76,0.9)',
  r: 'rgba(224,93,68,0.9)',
  b: 'rgba(91,160,255,0.85)',
  y: 'rgba(230,191,95,0.95)',
}
const KIND: Record<LessonStep['kind'], string> = { text: 'Explicação', demo: 'Exemplo', try: 'Sua vez', practice: 'Prática' }

// Etapa em que você parou em cada aula (só neste aparelho), para continuar depois.
const POS_KEY = 'treinador-aula-etapa'
function readPos(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(POS_KEY) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}
function savePos(id: string, i: number | null) {
  try {
    const all = readPos()
    if (i === null) delete all[id]
    else all[id] = i
    localStorage.setItem(POS_KEY, JSON.stringify(all))
  } catch {
    // armazenamento cheio ou bloqueado: só não lembra a etapa
  }
}

function stepName(s: LessonStep) {
  const t = s.title.replace(/^Sua vez: /, '').replace(/^Prática: /, '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export default function Lessons() {
  const { id } = useParams()
  const lesson = id ? LESSONS.find((l) => l.id === id) : undefined
  if (lesson) return <Player key={lesson.id} lesson={lesson} />
  return <CourseMap />
}

/* ───────────── Mapa do curso ───────────── */

function CourseMap() {
  const aulas = useStore((s) => s.aulas)
  const doneCount = LESSONS.filter((l) => aulas[l.id]?.done).length
  const next = LESSONS.find((l) => !aulas[l.id]?.done)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Aulas</h1>
          <p className="muted">
            Um curso curto e prático, na ordem certa para chegar a 1500. Cada aula tem explicação no tabuleiro, exemplos, exercícios guiados (com dica e explicação dos
            erros) e puzzles do tema.
          </p>
        </div>
      </header>

      <section className="card course-hero">
        <div className="course-count">
          <span className="label">Seu progresso</span>
          <strong>
            {doneCount} de {LESSONS.length} aulas
          </strong>
        </div>
        <div className="lesson-progress" aria-hidden>
          <span style={{ width: `${(doneCount / LESSONS.length) * 100}%` }} />
        </div>
        {next ? (
          <Link className="btn primary big" to={`/aulas/${next.id}`}>
            {doneCount ? 'Continuar' : 'Começar'}: {next.title}
          </Link>
        ) : (
          <p className="success-msg">Curso completo! Reveja as aulas quando quiser — e siga com os puzzles por tema.</p>
        )}
      </section>

      {MODULES.map((m) => {
        const list = LESSONS.filter((l) => l.module === m.id)
        const ok = list.filter((l) => aulas[l.id]?.done).length
        return (
          <section key={m.id} className="course-module">
            <div className="cm-head">
              <h2>{m.title}</h2>
              <span className="pill">
                {ok}/{list.length}
              </span>
            </div>
            <p className="muted small">
              Rating {m.range}. {m.desc}
            </p>
            <div className="course-list">
              {list.map((l) => {
                const p = aulas[l.id]
                const n = LESSONS.indexOf(l) + 1
                return (
                  <Link key={l.id} to={`/aulas/${l.id}`} className={'course-item' + (p?.done ? ' done' : '') + (l === next ? ' next' : '')}>
                    <span className="ci-num" aria-hidden>
                      {p?.done ? <Icon name="check" size={18} /> : n}
                    </span>
                    <span className="ci-body">
                      <strong>{l.title}</strong>
                      <span className="muted small">{l.short}</span>
                    </span>
                    {l === next ? (
                      <span className="tag new">Próxima</span>
                    ) : (
                      p?.done && p.total > 0 && <span className="ci-score">{`${p.best}/${p.total}`}</span>
                    )}
                  </Link>
                )
              })}
            </div>
          </section>
        )
      })}

      <section className="card">
        <h2>Aulas de abertura</h2>
        <p className="muted">Cada linha do seu repertório tem uma aula lance a lance: você tenta achar o lance, e eu explico o porquê de cada um.</p>
        <div className="actions">
          <Link className="btn ghost" to="/aberturas">
            <Icon name="aberturas" size={18} /> Ir para Aberturas
          </Link>
        </div>
      </section>
    </div>
  )
}

/* ───────────── Player da aula ───────────── */

function Player({ lesson }: { lesson: Lesson }) {
  const n = LESSONS.indexOf(lesson)
  const nextLesson = LESSONS[n + 1]
  const module = MODULES.find((m) => m.id === lesson.module)
  const steps = lesson.steps
  const [idx, setIdx] = useState(-1) // -1 = abertura, steps.length = resumo
  const [result, setResult] = useState<{ ok: number; total: number } | null>(null)
  const scores = useRef<Record<number, [number, number]>>({})
  const saved = useRef(false)
  const [resumeAt, setResumeAt] = useState(() => {
    const i = readPos()[lesson.id] ?? 0
    return i > 0 && i < steps.length ? i : 0
  })

  function go(i: number) {
    setIdx(i)
    if (i >= 0 && i < steps.length) savePos(lesson.id, i)
    window.scrollTo(0, 0)
  }

  function setScore(i: number, ok: number, total: number) {
    scores.current[i] = [ok, total]
  }

  function next() {
    const i = idx + 1
    if (i >= steps.length) {
      const vals = Object.values(scores.current)
      const ok = vals.reduce((a, v) => a + v[0], 0)
      const total = vals.reduce((a, v) => a + v[1], 0)
      setResult({ ok, total })
      savePos(lesson.id, null)
      setResumeAt(0)
      play('record')
      celebrate()
      if (!saved.current) {
        saved.current = true
        update((d) => {
          const prev = d.aulas[lesson.id]
          d.aulas[lesson.id] = { done: true, best: Math.max(prev?.best ?? 0, ok), total: Math.max(prev?.total ?? 0, total), date: todayKey() }
          bumpDaily(d, 'lessons')
        })
      }
    }
    go(i)
  }

  const back = idx > 0 ? () => go(idx - 1) : undefined
  const st = idx >= 0 && idx < steps.length ? steps[idx] : null

  return (
    <div className="page">
      <header className="page-head lesson-head">
        <div>
          <BackButton label="Todas as aulas" to="/aulas" />
          <h1>{lesson.title}</h1>
          <p className="muted keep">
            Aula {n + 1} de {LESSONS.length} · {module?.title.split(' — ')[0]}
            {st ? ` · ${KIND[st.kind]}` : ''}
          </p>
        </div>
      </header>
      {idx >= 0 && (
        <div className="step-bar" role="progressbar" aria-label="Progresso da aula" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={Math.min(idx, steps.length)}>
          {steps.map((_, i) => (
            <span key={i} className={i < idx ? 'done' : i === idx ? 'on' : ''} />
          ))}
        </div>
      )}

      {idx < 0 && (
        <div className="lesson-solo">
          <div className="card aula-card">
            <div className="label">O que você vai aprender</div>
            <h2 className="lesson-goal">{lesson.goal}</h2>
            <h3 className="lesson-sub">Nesta aula</h3>
            <ol className="step-list">
              {steps.map((s, i) => (
                <li key={i}>
                  <span className={'step-kind ' + s.kind}>{KIND[s.kind]}</span> {stepName(s)}
                </li>
              ))}
            </ol>
            <div className="actions">
              {resumeAt > 0 ? (
                <>
                  <button className="btn primary big" onClick={() => go(resumeAt)}>
                    Continuar da etapa {resumeAt + 1}
                  </button>
                  <button className="btn ghost" onClick={() => go(0)}>
                    Começar do início
                  </button>
                </>
              ) : (
                <button className="btn primary big" onClick={() => go(0)}>
                  Começar a aula
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {st?.kind === 'text' && <TextView key={idx} st={st} onNext={next} onBack={back} />}
      {st?.kind === 'demo' && <DemoView key={idx} st={st} onNext={next} onBack={back} />}
      {st?.kind === 'try' && <TryView key={idx} st={st} onDone={(ok) => setScore(idx, ok ? 1 : 0, 1)} onNext={next} />}
      {st?.kind === 'practice' && (
        <PracticeView
          key={idx}
          st={st}
          module={lesson.module}
          onFinish={(ok, total) => {
            setScore(idx, ok, total)
            next()
          }}
        />
      )}

      {idx >= steps.length && (
        <div className="lesson-solo">
          <div className="card aula-card status-card solved">
            <div className="result ok">✓ Aula concluída!</div>
            {result && result.total > 0 && (
              <p>
                Nos exercícios, você acertou sozinho <strong>{result.ok}</strong> de {result.total}.
                {result.ok < result.total && ' Os puzzles que você errou entram na sua revisão (Táticas → Meus erros).'}
              </p>
            )}
            <h3 className="lesson-sub">Lembre-se</h3>
            <ul className="idea-list">
              {lesson.summary.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            {lesson.links && (
              <div className="chips">
                {lesson.links.map((l) => (
                  <Link key={l.to} className="chip" to={l.to}>
                    {l.label} →
                  </Link>
                ))}
              </div>
            )}
            <div className="actions">
              {nextLesson ? (
                <Link className="btn primary" to={`/aulas/${nextLesson.id}`}>
                  Próxima aula: {nextLesson.title}
                </Link>
              ) : (
                <Link className="btn primary" to="/aulas">
                  Ver o curso
                </Link>
              )}
              <button
                className="btn ghost"
                onClick={() => {
                  scores.current = {}
                  go(-1)
                }}
              >
                Rever a aula
              </button>
              <Link className="btn ghost" to="/aulas">
                Todas as aulas
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ───────────── Etapas ───────────── */

function startGame(st: { fen?: string; setup?: string[] }) {
  const g = new Chess(st.fen || undefined)
  for (const m of st.setup ?? []) g.move(m)
  return g
}

function toArrows(list?: string[]): Arrow[] {
  return (list ?? []).map((a) => {
    const [sq, c = 'g'] = a.split(':')
    return { startSquare: sq.slice(0, 2), endSquare: sq.slice(2, 4), color: COLORS[c] ?? COLORS.g }
  })
}

function toMarks(list?: string[]): Record<string, CSSProperties> {
  const out: Record<string, CSSProperties> = {}
  for (const m of list ?? []) {
    const [sq, c = 'g'] = m.split(':')
    out[sq] = { boxShadow: `inset 0 0 0 4px ${COLORS[c] ?? COLORS.g}` }
  }
  return out
}

/** Texto com **negrito**. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g)
  return <>{parts.map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p))}</>
}

function StepActions({ onNext, onBack, label = 'Continuar' }: { onNext: () => void; onBack?: () => void; label?: string }) {
  return (
    <div className="actions">
      <button className="btn primary" onClick={onNext}>
        {label}
      </button>
      {onBack && (
        <button className="btn ghost" onClick={onBack}>
          Voltar
        </button>
      )}
    </div>
  )
}

function TextView({ st, onNext, onBack }: { st: TextStep; onNext: () => void; onBack?: () => void }) {
  const pos = useMemo(() => {
    if (!st.fen && !st.setup) return null
    const g = startGame(st)
    const h = g.history({ verbose: true })
    const last = h[h.length - 1]
    return { fen: g.fen(), last: last ? ([last.from, last.to] as [string, string]) : null }
  }, [st])
  const card = (
    <div className="card aula-card">
      <div className="label">Explicação</div>
      <h2 className="step-title">{st.title}</h2>
      {st.body.map((p) => (
        <p key={p} className="lesson-text">
          <Rich text={p} />
        </p>
      ))}
      <StepActions onNext={onNext} onBack={onBack} />
    </div>
  )
  if (!pos) return <div className="lesson-solo">{card}</div>
  return (
    <div className="train-layout">
      <div className="board-col">
        <Board fen={pos.fen} orientation={st.flip ? 'black' : 'white'} lastMove={pos.last} arrows={toArrows(st.arrows)} highlights={toMarks(st.marks)} id="aula" />
      </div>
      <div className="side-col">{card}</div>
    </div>
  )
}

function DemoView({ st, onNext, onBack }: { st: DemoStep; onNext: () => void; onBack?: () => void }) {
  const built = useMemo(() => {
    const g = startGame(st)
    const fens = [g.fen()]
    const moves: [string, string][] = []
    const labels: { text: string; color: 'w' | 'b' }[] = []
    for (const san of st.moves) {
      const num = g.moveNumber()
      const color = g.turn()
      const mv = g.move(san)
      fens.push(g.fen())
      moves.push([mv.from, mv.to])
      labels.push({ text: color === 'w' ? `${num}.${mv.san}` : `${num}...${mv.san}`, color })
    }
    return { fens, moves, labels }
  }, [st])
  const [k, setK] = useState(0)
  const total = st.moves.length
  const mySide = st.flip ? 'b' : 'w'
  return (
    <div className="train-layout">
      <div className="board-col">
        <Board fen={built.fens[k]} orientation={st.flip ? 'black' : 'white'} lastMove={k > 0 ? built.moves[k - 1] : null} id="aula" />
      </div>
      <div className="side-col">
        <div className="card aula-card">
          <div className="label">
            Exemplo · lance {k} de {total}
          </div>
          <h2 className="step-title">{st.title}</h2>
          {k === 0 ? (
            <p className="lesson-text">
              <Rich text={st.intro} />
            </p>
          ) : (
            <div className="move-note">
              <span className={'mn-move ' + (built.labels[k - 1].color === mySide ? 'me' : 'opp')}>{built.labels[k - 1].text}</span>
              <p>
                <Rich text={st.notes[k - 1] ?? ''} />
              </p>
            </div>
          )}
          <div className="actions">
            {k < total ? (
              <button className="btn primary" onClick={() => setK(k + 1)}>
                {k === 0 ? 'Ver o primeiro lance' : 'Próximo lance'}
              </button>
            ) : (
              <button className="btn primary" onClick={onNext}>
                Continuar
              </button>
            )}
            {k > 0 ? (
              <>
                <button className="btn ghost icon-btn" onClick={() => setK(k - 1)} aria-label="Lance anterior">
                  <Icon name="anterior" />
                </button>
                <button className="btn ghost icon-btn" onClick={() => setK(0)} aria-label="Ver de novo desde o início">
                  <Icon name="inicio" />
                </button>
              </>
            ) : (
              onBack && (
                <button className="btn ghost" onClick={onBack}>
                  Voltar
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function trySpec(st: TryStep): ExerciseSpec {
  const g = startGame(st)
  const fen = g.fen()
  const moves = st.solution.map((san) => {
    const mv = g.move(san)
    return mv.from + mv.to + (mv.promotion ?? '')
  })
  const accept = (st.accept ?? []).map((san) => {
    const mv = new Chess(fen).move(san)
    return mv.from + mv.to + (mv.promotion ?? '')
  })
  return { fen, moves, accept, tolerance: st.tolerance, hint: st.hint }
}

function TryView({ st, onDone, onNext }: { st: TryStep; onDone: (ok: boolean) => void; onNext: () => void }) {
  const spec = useMemo(() => trySpec(st), [st])
  return (
    <Exercise
      spec={spec}
      title={st.title}
      prompt={st.prompt}
      success={<Rich text={st.success} />}
      onDone={onDone}
      next={
        <button className="btn primary" onClick={onNext}>
          Continuar
        </button>
      }
      id="aula"
    />
  )
}

function PracticeView({ st, module, onFinish }: { st: PracticeStep; module: number; onFinish: (ok: number, total: number) => void }) {
  const [all, setAll] = useState<Puzzle[] | null>(null)
  const [err, setErr] = useState('')
  const [k, setK] = useState(0)
  const [results, setResults] = useState<boolean[]>([])

  useEffect(() => {
    loadPuzzles()
      .then(setAll)
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)))
  }, [])

  // puzzles do tema um pouco abaixo do seu nível (é a primeira prática do padrão)
  const picks = useMemo(() => {
    if (!all) return []
    const s = getState()
    const target = Math.max(450, Math.min(1250 + (module - 1) * 150, s.puzzle.rating - 100))
    const seen = new Set(s.puzzle.seen)
    const out: Puzzle[] = []
    for (let i = 0; i < st.count; i++) {
      const p = pickPuzzle(all, target, { theme: st.theme, seen })
      if (!p || out.some((x) => x.id === p.id)) break
      seen.add(p.id)
      out.push(p)
    }
    return out
  }, [all, st, module])

  if (err || (all && !picks.length))
    return (
      <div className="lesson-solo">
        <div className="card aula-card">
          <h2 className="step-title">{st.title}</h2>
          <p className="muted">{err ? 'Não consegui carregar os puzzles (sem internet?).' : 'Não encontrei puzzles deste tema.'} Você pode praticar depois em Táticas.</p>
          <StepActions onNext={() => onFinish(0, 0)} />
        </div>
      </div>
    )
  if (!all) return <div className="card">Carregando puzzles…</div>

  const p = picks[k]
  const okCount = results.filter(Boolean).length
  const last = k >= picks.length - 1
  return (
    <>
      <Exercise
        key={p.id}
        spec={{ fen: p.fen, pre: p.moves[0], moves: p.moves.slice(1), hint: THEMES[st.theme] ? `${themeName(st.theme)}: ${THEMES[st.theme].desc}` : undefined }}
        title={`${st.title} · ${k + 1} de ${picks.length}`}
        prompt={k === 0 ? st.intro : 'Encontre o melhor lance.'}
        onDone={(ok) => {
          setResults((r) => [...r, ok])
          update((d) => {
            recordPuzzle(d, p, ok)
          })
        }}
        next={
          <button className="btn primary" onClick={() => (last ? onFinish(okCount, picks.length) : setK(k + 1))}>
            {last ? 'Concluir a prática' : 'Próximo puzzle'}
          </button>
        }
        id="aula"
      />
      <div className="practice-foot">
        <span className="muted small">
          Certos de primeira: {okCount} de {results.length}
        </span>
        {!last && (
          <button className="link-btn" onClick={() => onFinish(okCount, picks.length)}>
            Pular o resto da prática
          </button>
        )}
      </div>
    </>
  )
}
