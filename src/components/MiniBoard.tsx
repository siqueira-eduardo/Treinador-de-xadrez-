import { defaultPieces } from 'react-chessboard'

/** Tabuleiro pequeno só para mostrar uma posição (sem arrastar, leve e acessível). */
export function MiniBoard({ fen, orientation = 'white', label }: { fen: string; orientation?: 'white' | 'black'; label?: string }) {
  const rows = fen.split(' ')[0].split('/')
  const grid: (string | null)[][] = rows.map((r) => {
    const out: (string | null)[] = []
    for (const ch of r) {
      if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) out.push(null)
      else out.push((ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase())
    }
    return out
  })
  const cells: { key: string; dark: boolean; piece: string | null }[] = []
  for (let vr = 0; vr < 8; vr++)
    for (let vc = 0; vc < 8; vc++) {
      const r = orientation === 'white' ? vr : 7 - vr
      const c = orientation === 'white' ? vc : 7 - vc
      cells.push({ key: `${r}-${c}`, dark: (r + c) % 2 === 1, piece: grid[r]?.[c] ?? null })
    }
  return (
    <div className="mini-board" role="img" aria-label={label ?? 'Posição no tabuleiro'}>
      {cells.map((cell) => {
        const Piece = cell.piece ? defaultPieces[cell.piece] : null
        return (
          <span key={cell.key} className={'mb-sq ' + (cell.dark ? 'd' : 'l')}>
            {Piece && <Piece />}
          </span>
        )
      })}
    </div>
  )
}
