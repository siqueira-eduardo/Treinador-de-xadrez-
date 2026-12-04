// Método de cálculo e setas de lances forçantes.
import type { Arrow } from 'react-chessboard'
import { forcingMoves } from './explain'

export const CALC_STEPS: { title: string; text: string }[] = [
  { title: 'O que mudou?', text: 'Veja o último lance do adversário: o que ele ataca, o que ele ameaça, que casa ou linha ele abriu.' },
  { title: 'Xeques, capturas e ameaças', text: 'Liste todos os seus e os do adversário. São poucos, e é neles que as partidas se decidem.' },
  { title: 'Escolha 2 ou 3 candidatos', text: 'Comece pelos lances forçantes. Não jogue o primeiro lance que aparecer.' },
  { title: 'Calcule a melhor resposta', text: 'Para cada candidato, procure a resposta mais forte do adversário, não a que você espera. Vá até a posição ficar calma.' },
  { title: 'Avalie o fim da linha', text: 'Conte o material, veja a segurança dos reis e as ameaças que sobraram. Compare os candidatos.' },
  { title: 'Checagem de segurança', text: 'Antes de soltar a peça: depois deste lance, o adversário tem algum xeque, captura ou ameaça?' },
]

/** Setas: seus xeques (azul), suas capturas (verde), capturas que o adversário ameaça (vermelho). */
export function forcingArrows(fen: string): Arrow[] {
  const f = forcingMoves(fen)
  const seen = new Set<string>()
  const out: Arrow[] = []
  const add = (from: string, to: string, color: string) => {
    const k = from + to
    if (seen.has(k)) return
    seen.add(k)
    out.push({ startSquare: from, endSquare: to, color })
  }
  for (const m of f.threats) add(m.from, m.to, 'rgba(239,107,85,0.85)')
  for (const m of f.checks) add(m.from, m.to, 'rgba(91,160,255,0.9)')
  for (const m of f.captures) add(m.from, m.to, 'rgba(129,182,76,0.9)')
  return out
}
