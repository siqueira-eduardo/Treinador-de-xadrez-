// Estado do visualizador de linhas: enquanto aberto, o tabuleiro mostra a linha.
import { useCallback, useState } from 'react'
import { scrollToBoard } from './ui'
import type { PlayLine } from './explain'

export type LineView = { line: PlayLine; idx: number; title: string }

export function useLineView() {
  const [view, setView] = useState<LineView | null>(null)
  const open = useCallback((line: PlayLine, title: string, idx = 1) => {
    setView({ line, title, idx: Math.min(idx, line.fens.length - 1) })
    scrollToBoard()
  }, [])
  const setIdx = useCallback((i: number) => setView((v) => (v ? { ...v, idx: Math.max(0, Math.min(v.line.fens.length - 1, i)) } : v)), [])
  const close = useCallback(() => setView(null), [])
  const board = view
    ? {
        fen: view.line.fens[view.idx],
        lastMove: view.idx > 0 ? (view.line.moves[view.idx - 1] as [string, string]) : null,
      }
    : null
  return { view, open, setIdx, close, board }
}

