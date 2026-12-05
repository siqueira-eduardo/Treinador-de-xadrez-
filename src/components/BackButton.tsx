// "← Voltar" das telas internas. No celular, nas telas de treino, vira só a seta ao lado do título.
import { Link } from 'react-router-dom'
import { Icon } from './Icon'

export function BackButton({ label, onClick, to }: { label: string; onClick?: () => void; to?: string }) {
  const inner = (
    <>
      <Icon name="anterior" size={20} />
      <span className="back-text">{label}</span>
    </>
  )
  return to ? (
    <Link className="link-btn back" to={to} aria-label={label}>
      {inner}
    </Link>
  ) : (
    <button className="link-btn back" onClick={onClick} aria-label={label}>
      {inner}
    </button>
  )
}
