// Wrapper do Stockfish (WASM) rodando em um Web Worker.
// Todas as requisições passam por uma fila: o motor só processa uma busca por vez.

export type EngineLine = {
  /** Lances da variante principal em UCI (ex.: e2e4) */
  pv: string[]
  /** Avaliação em centipeões do ponto de vista de quem joga */
  cp?: number
  /** Mate em N (positivo = quem joga dá mate) */
  mate?: number
  depth: number
  multipv: number
}

export type EngineResult = {
  bestMove: string | null
  lines: EngineLine[]
}

export type SearchOptions = {
  depth?: number
  movetime?: number
  multipv?: number
  /** Skill Level do Stockfish (0–20). Padrão: 20 */
  skill?: number
  /** Jobs com a mesma tag podem ser cancelados juntos */
  tag?: string
  /** limpa a memória (tabela de transposição) antes: resultado sem influência das buscas anteriores */
  fresh?: boolean
}

type Job = {
  fen: string
  opts: SearchOptions
  resolve: (r: EngineResult) => void
  reject: (e: Error) => void
  cancelled: boolean
}

class Engine {
  private worker: Worker | null = null
  private ready: Promise<void> | null = null
  private queue: Job[] = []
  private current: Job | null = null
  private lines = new Map<number, EngineLine>()
  private onReady: (() => void) | null = null
  private lastSkill = -1
  private lastMultipv = -1

  private boot(): Promise<void> {
    if (this.ready) return this.ready
    this.ready = new Promise<void>((resolve, reject) => {
      try {
        const url = new URL('engine/stockfish-19-lite-single.js', document.baseURI).href
        this.worker = new Worker(url)
      } catch (e) {
        reject(e as Error)
        return
      }
      this.worker.onmessage = (ev: MessageEvent) => this.handle(String(ev.data))
      this.worker.onerror = (ev) => {
        const err = new Error('Falha ao carregar o motor: ' + (ev.message || 'erro desconhecido'))
        reject(err)
        this.current?.reject(err)
      }
      this.onReady = resolve
      this.send('uci')
      this.send('setoption name Hash value 32')
      this.send('isready')
    })
    return this.ready
  }

  private send(cmd: string) {
    this.worker?.postMessage(cmd)
  }

  private handle(line: string) {
    if (line === 'readyok') {
      if (this.onReady) {
        const r = this.onReady
        this.onReady = null
        r()
      }
      return
    }
    const job = this.current
    if (!job) return
    if (line.startsWith('info') && line.includes(' pv ')) {
      const parsed = parseInfo(line)
      if (parsed) this.lines.set(parsed.multipv, parsed)
      return
    }
    if (line.startsWith('bestmove')) {
      const bm = line.split(' ')[1]
      const lines = [...this.lines.values()].sort((a, b) => a.multipv - b.multipv)
      this.current = null
      this.lines.clear()
      if (!job.cancelled) {
        job.resolve({ bestMove: bm && bm !== '(none)' ? bm : null, lines })
      }
      this.next()
    }
  }

  private next() {
    if (this.current) return
    let job = this.queue.shift()
    while (job && job.cancelled) job = this.queue.shift()
    if (!job) return
    this.current = job
    this.lines.clear()
    const skill = job.opts.skill ?? 20
    const multipv = job.opts.multipv ?? 1
    if (skill !== this.lastSkill) {
      this.send(`setoption name Skill Level value ${skill}`)
      this.lastSkill = skill
    }
    if (multipv !== this.lastMultipv) {
      this.send(`setoption name MultiPV value ${multipv}`)
      this.lastMultipv = multipv
    }
    if (job.opts.fresh) this.send('ucinewgame')
    this.send(`position fen ${job.fen}`)
    const parts = ['go']
    if (job.opts.depth) parts.push('depth', String(job.opts.depth))
    if (job.opts.movetime) parts.push('movetime', String(job.opts.movetime))
    if (!job.opts.depth && !job.opts.movetime) parts.push('depth', '12')
    this.send(parts.join(' '))
  }

  async search(fen: string, opts: SearchOptions = {}): Promise<EngineResult> {
    await this.boot()
    return new Promise<EngineResult>((resolve, reject) => {
      this.queue.push({ fen, opts, resolve, reject, cancelled: false })
      this.next()
    })
  }

  /** Cancela jobs pendentes (e o atual) com a tag informada. */
  cancel(tag: string) {
    for (const j of this.queue) if (j.opts.tag === tag) j.cancelled = true
    if (this.current && this.current.opts.tag === tag) {
      this.current.cancelled = true
      this.send('stop')
    }
  }

  newGame() {
    if (this.worker) this.send('ucinewgame')
  }

  /** Pré-carrega o motor (útil para não travar o primeiro lance). */
  warmup() {
    this.boot().catch(() => {})
  }
}

function parseInfo(line: string): EngineLine | null {
  const t = line.split(' ')
  let depth = 0
  let multipv = 1
  let cp: number | undefined
  let mate: number | undefined
  let pv: string[] = []
  for (let i = 0; i < t.length; i++) {
    switch (t[i]) {
      case 'depth':
        depth = Number(t[++i])
        break
      case 'multipv':
        multipv = Number(t[++i])
        break
      case 'score':
        if (t[i + 1] === 'cp') cp = Number(t[i + 2])
        else if (t[i + 1] === 'mate') mate = Number(t[i + 2])
        i += 2
        break
      case 'pv':
        pv = t.slice(i + 1)
        i = t.length
        break
    }
  }
  if (line.includes('lowerbound') || line.includes('upperbound')) return null
  if (!pv.length) return null
  return { depth, multipv, cp, mate, pv }
}

export const engine = new Engine()

/** Converte a avaliação de uma linha em centipeões (mate vira ±10000). */
export function lineToCp(l: Pick<EngineLine, 'cp' | 'mate'>): number {
  if (l.mate !== undefined && l.mate !== null) {
    if (l.mate === 0) return -10000
    return l.mate > 0 ? 10000 - l.mate * 10 : -10000 - l.mate * 10
  }
  return l.cp ?? 0
}
