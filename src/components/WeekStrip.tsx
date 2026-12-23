// Sequência da semana com "dias de folga" (reserva de emergência): treino, folga usada, falta e hoje.
import { Icon } from './Icon'
import { addDays, todayKey } from '../lib/date'
import { FOLGA_A_CADA, FOLGAS_MAX, type StreakInfo } from '../lib/store'

const LETTER = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const NAME: Record<string, string> = { treino: 'treinou', folga: 'folga usada', falta: 'sem treino', hoje: 'hoje, ainda não treinou' }

export function WeekStrip({ info }: { info: StreakInfo }) {
  const today = todayKey()
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const { streak, folgas, nextFolga } = info
  return (
    <section className="card week-card" aria-label="Sua sequência de treino">
      <ol className="week-days">
        {days.map((k) => {
          const [y, m, d] = k.split('-').map(Number)
          const mark = info.marks[k] ?? (k === today ? 'hoje' : 'falta')
          return (
            <li key={k} className={'wd ' + mark + (k === today ? ' today' : '')} title={NAME[mark]}>
              <span className="wd-letter">{LETTER[new Date(y, m - 1, d).getDay()]}</span>
              <span className="wd-dot" aria-label={NAME[mark]}>
                {mark === 'treino' ? <Icon name="fogo" size={16} /> : mark === 'folga' ? <Icon name="folga" size={15} /> : null}
              </span>
            </li>
          )
        })}
      </ol>
      <div className="week-info">
        <strong>
          {streak ? `Sequência de ${streak} ${streak === 1 ? 'dia' : 'dias'}` : 'Comece sua sequência hoje'}
        </strong>
        <span className="week-folgas">
          {Array.from({ length: FOLGAS_MAX }, (_, i) => (
            <Icon key={i} name="folga" size={16} className={i < folgas ? 'on' : ''} />
          ))}{' '}
          {folgas} {folgas === 1 ? 'folga guardada' : 'folgas guardadas'}
        </span>
        <span className="muted small">
          A cada {FOLGA_A_CADA} dias de treino você ganha 1 folga (até {FOLGAS_MAX}). Se faltar um dia, ela segura a sequência.
          {nextFolga > 0 && streak > 0 ? ` Próxima folga em ${nextFolga} ${nextFolga === 1 ? 'dia' : 'dias'} de treino.` : ''}
        </span>
      </div>
    </section>
  )
}
