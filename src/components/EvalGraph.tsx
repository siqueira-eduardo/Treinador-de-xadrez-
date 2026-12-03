import { winPercent } from '../lib/chess'
import type { AnalyzedPly } from '../lib/analysis'

const DOT_CLASSES = new Set(['brilliant', 'great', 'miss', 'mistake', 'blunder'])

/** Gráfico da avaliação ao longo da partida (área clara = vantagem das brancas). Toque para ir ao lance. */
export function EvalGraph({ plies, current, onSelect, flip = false }: { plies: AnalyzedPly[]; current: number; onSelect: (ply: number) => void; flip?: boolean }) {
  if (!plies.length) return null
  const n = plies.length
  const W = 600
  const H = 100
  // ponto 0 = posição inicial; ponto i+1 = depois do lance i
  const vals = [plies[0].evalBefore, ...plies.map((p) => p.evalAfter)]
  const xPct = (i: number) => (i / n) * 100
  const yPct = (cp: number) => {
    const w = winPercent(cp)
    return flip ? w : 100 - w
  }
  const line = vals.map((v, i) => `${i ? 'L' : 'M'}${((xPct(i) / 100) * W).toFixed(1)},${yPct(v).toFixed(1)}`).join(' ')
  const area = flip ? `${line} L${W},0 L0,0 Z` : `${line} L${W},${H} L0,${H} Z`

  function click(e: React.MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left) / r.width) * n) - 1
    onSelect(Math.max(-1, Math.min(n - 1, i)))
  }

  return (
    <div className="eg-wrap" onClick={click} role="img" aria-label="Gráfico de avaliação da partida">
      <svg className="eval-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <rect x="0" y="0" width={W} height={H} className="eg-bg" />
        <path d={area} className="eg-white" />
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} className="eg-mid" />
      </svg>
      {current >= 0 && <span className="eg-cur" style={{ left: `${xPct(current + 1)}%` }} />}
      {plies.map((p) =>
        DOT_CLASSES.has(p.cls) ? (
          <span key={p.ply} className={'eg-dot cls-' + p.cls} style={{ left: `${xPct(p.ply + 1)}%`, top: `${yPct(p.evalAfter)}%` }} title={`${p.moveNumber}${p.color === 'w' ? '.' : '...'} ${p.san}`} />
        ) : null,
      )}
    </div>
  )
}
