// Selo ✓/✗ no canto da casa jogada: o resultado aparece no tabuleiro, mesmo com o texto fora da tela.
import { Icon } from '../components/Icon'

export function resultBadge(square: string | null | undefined, ok: boolean) {
  if (!square) return null
  return {
    square,
    node: (
      <span className={'cls-icon ' + (ok ? 'res-ok' : 'res-bad')}>
        <Icon name={ok ? 'check' : 'fechar'} size={14} />
      </span>
    ),
  }
}
