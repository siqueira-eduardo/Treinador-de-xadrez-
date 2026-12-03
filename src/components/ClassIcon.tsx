import { CLASS_LABEL, CLASS_SYMBOL, type MoveClass } from '../lib/analysis'

/** Ícone redondo colorido da classificação do lance (brilhante, erro, ...). */
export function ClassIcon({ cls, size = 'md' }: { cls: MoveClass; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`cls-icon cls-${cls} ${size}`} title={CLASS_LABEL[cls]} aria-label={CLASS_LABEL[cls]} role="img">
      {cls === 'book' ? (
        <svg viewBox="0 0 24 24" aria-hidden>
          <path
            fill="currentColor"
            d="M4 5.5C4 4.7 4.7 4 5.5 4H10c1 0 1.6.4 2 1 .4-.6 1-1 2-1h4.5c.8 0 1.5.7 1.5 1.5v11c0 .8-.7 1.5-1.5 1.5H14c-.9 0-1.4.4-1.6 1h-.8c-.2-.6-.7-1-1.6-1H5.5C4.7 18 4 17.3 4 16.5v-11Zm7.2 11.2V6.4c0-.6-.4-.9-1.2-.9H5.6v11h4.4c.5 0 .9.1 1.2.2Zm1.6 0c.3-.1.7-.2 1.2-.2h4.4v-11H14c-.8 0-1.2.3-1.2.9v10.3Z"
          />
        </svg>
      ) : (
        CLASS_SYMBOL[cls]
      )}
    </span>
  )
}
