import { useEffect, useRef, type ReactNode } from 'react'

type Props = {
  sans: string[]
  /** índice do meio-lance atual (-1 = posição inicial) */
  current?: number
  onSelect?: (ply: number) => void
  /** classe CSS extra por meio-lance (ex.: blunder) */
  marks?: Record<number, { cls: string; symbol?: string; icon?: ReactNode }>
  startsWithBlack?: boolean
  startMoveNumber?: number
}

export function MoveList({ sans, current, onSelect, marks, startsWithBlack = false, startMoveNumber = 1 }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current?.querySelector('.mv.cur') as HTMLElement | null
    if (el && ref.current) {
      const box = ref.current
      const top = el.offsetTop - box.offsetTop
      if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 30) box.scrollTop = top - box.clientHeight / 2
    } else if (ref.current && current === undefined) {
      ref.current.scrollTop = ref.current.scrollHeight
    }
  }, [current, sans.length])

  const rows: { n: number; w?: number; b?: number }[] = []
  let n = startMoveNumber
  let i = 0
  if (startsWithBlack && sans.length) {
    rows.push({ n, b: 0 })
    i = 1
    n++
  }
  for (; i < sans.length; i += 2) {
    rows.push({ n, w: i, b: i + 1 < sans.length ? i + 1 : undefined })
    n++
  }

  const cell = (ply?: number) => {
    if (ply === undefined) return <span className="mv empty" />
    const mark = marks?.[ply]
    return (
      <span
        className={'mv' + (ply === current ? ' cur' : '') + (mark ? ' ' + mark.cls : '') + (onSelect ? ' clickable' : '')}
        onClick={onSelect ? () => onSelect(ply) : undefined}
      >
        {mark?.icon}
        {sans[ply]}
        {mark?.symbol && <sup>{mark.symbol}</sup>}
      </span>
    )
  }

  return (
    <div className="movelist" ref={ref}>
      {rows.length === 0 && <div className="muted small">Nenhum lance ainda.</div>}
      {rows.map((r) => (
        <div className="mv-row" key={r.n}>
          <span className="mv-n">{r.n}.</span>
          {cell(r.w)}
          {cell(r.b)}
        </div>
      ))}
    </div>
  )
}
