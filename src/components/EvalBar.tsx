import { formatEval, winPercent } from '../lib/chess'

/** Barra de avaliação vertical (cp do ponto de vista das brancas). */
export function EvalBar({ cp, orientation = 'white' }: { cp: number | null; orientation?: 'white' | 'black' }) {
  const white = cp === null ? 50 : winPercent(cp)
  const style = orientation === 'white' ? { height: `${white}%` } : { height: `${white}%`, top: 0 }
  return (
    <div className={'evalbar ' + orientation} title={cp === null ? '' : formatEval(cp)}>
      <div className="evalbar-white" style={style} />
      <span className={'evalbar-text ' + ((cp ?? 0) >= 0 ? 'w' : 'b')}>{cp === null ? '…' : formatEval(cp)}</span>
    </div>
  )
}
