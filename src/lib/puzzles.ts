// Banco de puzzles (amostra do banco aberto do Lichess, licença CC0).
export type Puzzle = {
  id: string
  /** FEN ANTES do lance do adversário */
  fen: string
  /** Lances em UCI; o primeiro é do adversário, depois alternam (você joga os ímpares) */
  moves: string[]
  rating: number
  themes: string[]
}

type Raw = [string, string, string, number, string]

let cache: Puzzle[] | null = null
let loading: Promise<Puzzle[]> | null = null

export function loadPuzzles(): Promise<Puzzle[]> {
  if (cache) return Promise.resolve(cache)
  if (loading) return loading
  loading = fetch(new URL('puzzles.json', document.baseURI).href)
    .then((r) => {
      if (!r.ok) throw new Error('Não foi possível carregar os puzzles')
      return r.json() as Promise<Raw[]>
    })
    .then((rows) => {
      cache = rows.map(([id, fen, moves, rating, themes]) => ({
        id,
        fen,
        moves: moves.split(' '),
        rating,
        themes: themes ? themes.split(' ') : [],
      }))
      return cache
    })
  return loading
}

/** Escolhe um puzzle perto do rating alvo, evitando os vistos recentemente. */
export function pickPuzzle(all: Puzzle[], target: number, opts: { theme?: string; seen?: Set<string>; spread?: number } = {}): Puzzle | null {
  let pool = opts.theme ? all.filter((p) => p.themes.includes(opts.theme!)) : all
  if (!pool.length) return null
  const seen = opts.seen ?? new Set<string>()
  let spread = opts.spread ?? 100
  for (let tries = 0; tries < 6; tries++) {
    const cands = pool.filter((p) => Math.abs(p.rating - target) <= spread && !seen.has(p.id))
    if (cands.length >= 3 || (tries >= 3 && cands.length)) return cands[Math.floor(Math.random() * cands.length)]
    spread *= 1.8
  }
  // Se já viu todos, libera repetidos
  pool = pool.slice().sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target))
  return pool[Math.floor(Math.random() * Math.min(10, pool.length))]
}

/** Atualização Elo do seu rating de puzzles. */
export function eloUpdate(rating: number, puzzleRating: number, ok: boolean, attempts: number): number {
  const expected = 1 / (1 + Math.pow(10, (puzzleRating - rating) / 400))
  // K maior no começo para o rating encontrar seu nível rápido
  const k = attempts < 20 ? 48 : attempts < 60 ? 32 : 20
  const delta = k * ((ok ? 1 : 0) - expected)
  return Math.round(Math.max(100, rating + delta))
}

/** Rating inicial de puzzles a partir do rating de partidas informado. */
export function initialPuzzleRating(gameRating: number, platform: string): number {
  // Ratings de puzzle costumam ficar acima dos de partida. Ajuste conservador.
  const base = platform === 'chesscom' ? gameRating + 150 : gameRating
  return Math.round(Math.max(400, Math.min(2000, base)))
}
