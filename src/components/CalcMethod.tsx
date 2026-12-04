// O método de cálculo (usado no Fischer, nos puzzles e na área Cálculo).
import { CALC_STEPS } from '../lib/calc'

export function CalcMethod({ compact = false }: { compact?: boolean }) {
  const list = (
    <ol className="calc-steps">
      {CALC_STEPS.map((s, i) => (
        <li key={s.title}>
          <span className="cs-n">{i + 1}</span>
          <div>
            <strong>{s.title}</strong>
            <span className="muted small">{s.text}</span>
          </div>
        </li>
      ))}
    </ol>
  )
  if (!compact) return list
  return (
    <details className="calc-method">
      <summary>Como calcular este lance</summary>
      {list}
    </details>
  )
}

