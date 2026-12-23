import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Chessboard, defaultPieces, type Arrow } from 'react-chessboard'
import { Chess, type Square } from '../lib/chess'
import { buzz, play } from '../lib/feedback'

export type BoardMove = { from: Square; to: Square; promotion?: string }

type Props = {
  fen: string
  orientation?: 'white' | 'black'
  /** Quem pode mover: 'w', 'b', 'both' ou false (somente visualização) */
  movable?: 'w' | 'b' | 'both' | false
  /** Retorne true se o lance foi aceito. */
  onMove?: (m: BoardMove) => boolean
  lastMove?: [string, string] | null
  arrows?: Arrow[]
  highlights?: Record<string, CSSProperties>
  id?: string
  /** selo (ex.: ícone de classificação) no canto de uma casa */
  badge?: { square: string; node: ReactNode } | null
  /**
   * Treino de cálculo "sem mexer": o tabuleiro mostra `fen`, mas os lances são
   * conferidos nesta outra posição (a que está na cabeça do aluno). Só toque, sem arrastar.
   */
  logicFen?: string
  /** toque numa casa (treino de coordenadas): substitui a seleção de peças */
  onSquareTap?: (square: string) => void
  /** coordenadas nas bordas (padrão: sim) */
  notation?: boolean
  /** som ao mudar a posição (padrão: sim) */
  sound?: boolean
}

const PIECE_NAME: Record<string, string> = { K: 'Rei', Q: 'Dama', R: 'Torre', B: 'Bispo', N: 'Cavalo', P: 'Peão' }

/** Peças com nome para leitores de tela ("Cavalo branco em f3"). */
export const LABELED_PIECES = Object.fromEntries(
  Object.entries(defaultPieces).map(([key, Svg]) => {
    const name = `${PIECE_NAME[key[1]]} ${key[0] === 'w' ? 'branco' : 'preto'}`.replace(/^(Dama|Torre) branco/, '$1 branca').replace(/^(Dama|Torre) preto/, '$1 preta')
    const Labeled = (props?: { fill?: string; square?: string; svgStyle?: CSSProperties }) => (
      <span role="img" aria-label={props?.square ? `${name} em ${props.square}` : name} style={{ display: 'block', width: '100%', height: '100%' }}>
        <Svg {...props} />
      </span>
    )
    return [key, Labeled]
  }),
)

// coordenadas como no Chess.com: cor da casa oposta, pequenas e em negrito
const NOTATION_LIGHT: CSSProperties = { color: '#6f8f4e', fontWeight: 700 }
const NOTATION_DARK: CSSProperties = { color: '#eeeed2', fontWeight: 700 }
const NOTATION_ALPHA: CSSProperties = { fontSize: 'clamp(10px, 2.8vw, 13px)', bottom: 0, right: 3, lineHeight: 1.2, pointerEvents: 'none', zIndex: 1 }
const NOTATION_NUM: CSSProperties = { fontSize: 'clamp(10px, 2.8vw, 13px)', top: 1, left: 3, lineHeight: 1.2, pointerEvents: 'none', zIndex: 1 }

const LAST_MOVE: CSSProperties = { background: 'rgba(155, 199, 0, 0.41)' }
const SELECTED: CSSProperties = { background: 'rgba(20, 85, 30, 0.5)' }
const CHECK: CSSProperties = {
  background: 'radial-gradient(ellipse at center, rgba(255,0,0,0.85) 0%, rgba(231,0,0,0.5) 30%, rgba(169,0,0,0) 75%)',
}

export function Board({
  fen,
  orientation = 'white',
  movable = false,
  onMove,
  lastMove,
  arrows,
  highlights,
  id,
  badge,
  logicFen,
  onSquareTap,
  notation = true,
  sound = true,
}: Props) {
  const [selected, setSelected] = useState<Square | null>(null)
  const [promo, setPromo] = useState<{ from: Square; to: Square; color: 'w' | 'b' } | null>(null)
  const posKey = fen + '|' + (logicFen ?? '')
  const [prevFen, setPrevFen] = useState(posKey)

  // Ao mudar a posição, limpa a seleção (padrão recomendado pelo React para derivar estado)
  if (prevFen !== posKey) {
    setPrevFen(posKey)
    setSelected(null)
    setPromo(null)
  }

  const game = useMemo(() => {
    try {
      return new Chess(logicFen ?? fen)
    } catch {
      return new Chess()
    }
  }, [fen, logicFen])

  // som do lance quando a posição muda (não ao abrir a tela, nem ao desfazer um lance errado)
  const history = useRef<string[]>([])
  const moveKey = lastMove ? lastMove.join('') : ''
  useEffect(() => {
    const h = history.current
    const prev = h[h.length - 1]
    h.push(fen)
    if (h.length > 3) h.shift()
    if (!sound || prev === undefined || prev === fen || !moveKey) return
    if (h.length >= 3 && h[h.length - 3] === fen) return
    const count = (f: string) => f.split(' ')[0].replace(/[^a-z]/gi, '').length
    const captured = count(fen) < count(prev)
    const g = new Chess(fen)
    const castled = /^(e1g1|e1c1|e8g8|e8c8)$/.test(moveKey) && /k/i.test(g.get(moveKey.slice(2, 4) as Square)?.type ?? '')
    play(g.inCheck() ? 'check' : captured ? 'capture' : castled ? 'castle' : 'move')
  }, [fen, moveKey, sound])

  const turn = game.turn()
  const canMoveSide = (c: 'w' | 'b') => movable === 'both' || movable === c

  const targets = useMemo(() => {
    if (!selected) return [] as { to: Square; capture: boolean }[]
    return game.moves({ square: selected, verbose: true }).map((m) => ({ to: m.to as Square, capture: !!m.captured }))
  }, [game, selected])

  const styles: Record<string, CSSProperties> = {}
  if (lastMove) {
    styles[lastMove[0]] = LAST_MOVE
    styles[lastMove[1]] = LAST_MOVE
  }
  if (game.inCheck() && !logicFen) {
    const board = game.board()
    for (const row of board)
      for (const p of row) if (p && p.type === 'k' && p.color === turn) styles[p.square] = { ...styles[p.square], ...CHECK }
  }
  if (selected) styles[selected] = SELECTED
  for (const t of targets) {
    styles[t.to] = {
      ...styles[t.to],
      background: t.capture
        ? 'radial-gradient(transparent 0%, transparent 79%, rgba(20,85,0,0.35) 80%)'
        : 'radial-gradient(rgba(20,85,30,0.45) 22%, transparent 23%)',
      cursor: 'pointer',
    }
  }
  if (highlights) for (const [sq, st] of Object.entries(highlights)) styles[sq] = { ...styles[sq], ...st }

  function attempt(from: Square, to: Square): boolean {
    if (!onMove) return false
    const piece = game.get(from)
    if (!piece || !canMoveSide(piece.color) || piece.color !== turn) return false
    const legal = game.moves({ square: from, verbose: true }).filter((m) => m.to === to)
    if (!legal.length) return false
    if (legal.some((m) => m.promotion)) {
      setPromo({ from, to, color: piece.color })
      return false
    }
    setSelected(null)
    const ok = onMove({ from, to })
    if (ok) buzz(8)
    return ok
  }

  function onSquareClick(square: Square) {
    if (onSquareTap) {
      onSquareTap(square)
      return
    }
    if (!movable || promo) return
    if (selected && selected !== square) {
      if (targets.some((t) => t.to === square)) {
        attempt(selected, square)
        return
      }
    }
    const p = game.get(square)
    if (p && p.color === turn && canMoveSide(p.color)) setSelected(square === selected ? null : square)
    else setSelected(null)
  }

  return (
    <div className="board-wrap">
      <Chessboard
        options={{
          id: id ?? 'board',
          position: fen,
          boardOrientation: orientation,
          squareStyles: styles,
          arrows: arrows ?? [],
          allowDragging: !!movable && !logicFen,
          animationDurationInMs: 180,
          pieces: LABELED_PIECES,
          darkSquareStyle: { backgroundColor: '#769656' },
          lightSquareStyle: { backgroundColor: '#eeeed2' },
          lightSquareNotationStyle: NOTATION_LIGHT,
          darkSquareNotationStyle: NOTATION_DARK,
          alphaNotationStyle: NOTATION_ALPHA,
          numericNotationStyle: NOTATION_NUM,
          showNotation: notation,
          boardStyle: { borderRadius: 6, boxShadow: '0 6px 24px rgba(0,0,0,.35)' },
          canDragPiece: ({ piece }) => {
            const c = piece.pieceType[0] as 'w' | 'b'
            return !!movable && !logicFen && c === turn && canMoveSide(c)
          },
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            if (!targetSquare || sourceSquare === targetSquare) return false
            return attempt(sourceSquare as Square, targetSquare as Square)
          },
          onPieceDrag: ({ square }) => {
            if (square) setSelected(square as Square)
          },
          onSquareClick: ({ square }) => onSquareClick(square as Square),
        }}
      />
      {badge && <SquareBadge square={badge.square} orientation={orientation} node={badge.node} />}
      {promo && (
        <div className="promo-overlay" onClick={() => setPromo(null)}>
          <div className="promo-box" onClick={(e) => e.stopPropagation()}>
            <span>Promover para:</span>
            <div className="promo-choices">
              {(['q', 'r', 'b', 'n'] as const).map((p) => (
                <button
                  key={p}
                  className="promo-btn"
                  aria-label={PROMO_NAME[p]}
                  onClick={() => {
                    const m = { from: promo.from, to: promo.to, promotion: p }
                    setPromo(null)
                    setSelected(null)
                    if (onMove?.(m)) buzz(8)
                  }}
                >
                  {promoPiece(promo.color, p)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SquareBadge({ square, orientation, node }: { square: string; orientation: 'white' | 'black'; node: ReactNode }) {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const col = orientation === 'white' ? file : 7 - file
  const row = orientation === 'white' ? 7 - rank : rank
  return (
    <div className="square-badge" style={{ left: `${(col + 1) * 12.5}%`, top: `${row * 12.5}%` }} aria-hidden>
      {node}
    </div>
  )
}

const PROMO_NAME: Record<string, string> = { q: 'Dama', r: 'Torre', b: 'Bispo', n: 'Cavalo' }

/** Peça de verdade (SVG do tabuleiro) no seletor de promoção, em vez de símbolos que mudam por aparelho. */
function promoPiece(color: 'w' | 'b', p: string) {
  const Svg = (defaultPieces as Record<string, (props?: { svgStyle?: CSSProperties }) => ReactNode>)[color + p.toUpperCase()]
  return Svg ? Svg({ svgStyle: { width: '100%', height: '100%' } }) : p
}
