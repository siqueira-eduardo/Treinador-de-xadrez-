// A "escada" até a meta: uma coluna do tabuleiro deitada. O peão sai da 2ª casa
// (seu rating inicial) e promove na 8ª (a meta). Cada casa é um degrau de rating.

const PAWN =
  'M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03C15.41 27.09 11 31.58 11 39.5h23c0-7.92-4.41-12.41-7.41-13.47C28.06 24.84 29 23.03 29 21c0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z'
const CROWN = 'M9 33 7 15l7.5 7.5L22.5 10l8 12.5L38 15l-2 18zM10 36.5h25'

function steps(start: number, goal: number): number[] {
  // t[r] = rating que coloca o peão na casa r (r = 2..8)
  const t: number[] = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY]
  for (let r = 2; r <= 8; r++) t[r] = Math.round((start + ((goal - start) * (r - 2)) / 6) / 10) * 10
  t[8] = goal
  return t
}

export function PawnFile({ start, rating, goal, compact = false }: { start: number; rating: number; goal: number; compact?: boolean }) {
  const base = Math.min(start, goal)
  const t = steps(base, goal)
  let rank = 1
  for (let r = 2; r <= 8; r++) if (rating >= t[r]) rank = r
  if (rating >= goal) rank = 8
  const next = rank < 8 ? t[rank + 1] : null

  return (
    <div className={'pawn-file-wrap' + (compact ? ' compact' : '')}>
      <div className="pawn-file" role="img" aria-label={`Seu peão está na ${rank}ª casa de 8. ${next ? `Próxima casa: ${next}.` : 'Promovido!'}`}>
        {Array.from({ length: 8 }, (_, i) => {
          const r = i + 1
          const dark = r % 2 === 1
          return (
            <div key={r} className={'pf-sq ' + (dark ? 'd' : 'l') + (r < rank && r >= 2 ? ' passed' : '') + (r === rank ? ' here' : '') + (r === 8 ? ' goal' : '')}>
              <span className="pf-rank" aria-hidden>
                {r}
              </span>
              {r === rank && rank < 8 && (
                <svg className="pf-pawn" viewBox="0 0 45 45" aria-hidden>
                  <path d={PAWN} />
                </svg>
              )}
              {r === 8 && (
                <svg className={'pf-crown' + (rank === 8 ? ' won' : '')} viewBox="0 0 45 45" aria-hidden>
                  <path d={CROWN} />
                </svg>
              )}
              {r < rank && r >= 2 && <span className="pf-step" aria-hidden />}
            </div>
          )
        })}
        {!compact && Array.from({ length: 8 }, (_, i) => {
          const r = i + 1
          return (
            <span key={'t' + r} className={'pf-t' + (r === rank ? ' here' : '') + (r === 8 ? ' goal' : '')} aria-hidden>
              {r === 1 ? '' : t[r]}
            </span>
          )
        })}
      </div>
      {next && !compact && (
        <p className="pf-next small muted">
          Próxima casa: <strong>{next}</strong> (faltam {next - rating})
        </p>
      )}
    </div>
  )
}
