// Explicação detalhada de um lance, em português, no estilo de um professor:
// o que o lance faz, qual é a melhor resposta do adversário, quanto material
// muda no fim da linha e uma dica de como calcular para não errar de novo.
import { Chess, formatLine, uciToMove, type Color, type Move, type Square } from './chess'
import { engine, lineToCp } from './engine'

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const NAME: Record<string, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' }
const ART: Record<string, string> = { p: 'o', n: 'o', b: 'o', r: 'a', q: 'a', k: 'o' }
const ONE: Record<string, string> = { p: 'um', n: 'um', b: 'um', r: 'uma', q: 'uma', k: 'um' }
const MY: Record<string, string> = { p: 'seu', n: 'seu', b: 'seu', r: 'sua', q: 'sua', k: 'seu' }

export const sideName = (c: Color) => (c === 'w' ? 'as brancas' : 'as pretas')
const Side = (c: Color) => (c === 'w' ? 'As brancas' : 'As pretas')
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')

/** "a dama em h4" */
export const pieceAt = (p: string, sq: string) => `${ART[p]} ${NAME[p]} em ${sq}`

/** Linha jogável no tabuleiro: posições, lances e SAN numerados. */
export type PlayLine = {
  startFen: string
  fens: string[] // fens[0] = startFen; fens[i] = depois do i-ésimo lance
  moves: [string, string][]
  ucis: string[]
  sans: string[]
  text: string // "17.Bf6+ Qxf6 18.Re8+ Rxe8"
}

export function makeLine(startFen: string, ucis: string[], max = 8): PlayLine {
  const g = new Chess(startFen)
  const fens = [startFen]
  const moves: [string, string][] = []
  const done: string[] = []
  const sans: string[] = []
  for (const u of ucis.slice(0, max)) {
    let m: Move
    try {
      m = g.move(uciToMove(u))
    } catch {
      break
    }
    fens.push(g.fen())
    moves.push([m.from, m.to])
    done.push(u)
    sans.push(m.san)
  }
  return { startFen, fens, moves, ucis: done, sans, text: formatLine(startFen, sans) }
}

/** Converte SAN em UCI a partir de uma posição (para linhas que já vêm em SAN). */
export function sansToUci(fen: string, sans: string[]): string[] {
  const g = new Chess(fen)
  const out: string[] = []
  for (const s of sans) {
    try {
      const m = g.move(s)
      out.push(m.from + m.to + (m.promotion ?? ''))
    } catch {
      break
    }
  }
  return out
}

/** Caminho de uma peça de longo alcance: "pela diagonal h4–g5–f6". */
function pathText(m: Move): string {
  if (!'bqr'.includes(m.piece)) return ''
  const df = m.to.charCodeAt(0) - m.from.charCodeAt(0)
  const dr = Number(m.to[1]) - Number(m.from[1])
  const n = Math.max(Math.abs(df), Math.abs(dr))
  if (n < 2) return ''
  const sf = Math.sign(df)
  const sr = Math.sign(dr)
  const squares: string[] = []
  for (let i = 0; i <= n; i++) squares.push(String.fromCharCode(m.from.charCodeAt(0) + sf * i) + (Number(m.from[1]) + sr * i))
  const kind = df === 0 ? `coluna ${m.from[0]}` : dr === 0 ? `${m.from[1]}ª fileira` : 'diagonal'
  // \u2060 impede a quebra de linha no meio do caminho
  return ` pela ${kind} ${squares.join('\u2060–\u2060')}`
}

function defenders(g: Chess, sq: Square, color: Color): Square[] {
  try {
    return g.attackers(sq, color)
  } catch {
    return []
  }
}

/** Ganho de material de uma captura considerando a recaptura mais simples. */
function captureGain(fen: string, m: Move): number {
  if (!m.captured) return 0
  const g = new Chess(fen)
  g.move(m)
  const recapture = g.moves({ verbose: true }).some((r) => r.to === m.to && r.captured)
  return recapture ? VALUE[m.captured] - VALUE[m.piece] : VALUE[m.captured]
}

/** O melhor que o lado a jogar ganha capturando agora (troca simples). */
export function bestCapture(fen: string): { gain: number; move?: Move } {
  let best: { gain: number; move?: Move } = { gain: 0 }
  let g: Chess
  try {
    g = new Chess(fen)
  } catch {
    return best
  }
  for (const m of g.moves({ verbose: true })) {
    if (!m.captured) continue
    const gain = captureGain(fen, m)
    if (gain > best.gain) best = { gain, move: m }
  }
  return best
}

/** Posição com a vez trocada (para ver ameaças); null se o lado que passaria está em xeque. */
export function nullMoveFen(fen: string): string | null {
  const f = fen.split(' ')
  // se as pretas "passam", o próximo lance das brancas já é o do lance seguinte
  if (f[1] === 'b') f[5] = String(Number(f[5] || 1) + 1)
  f[1] = f[1] === 'w' ? 'b' : 'w'
  f[3] = '-'
  const swapped = f.join(' ')
  try {
    const g = new Chess(swapped)
    // o lado que acabou de "passar" não pode estar deixando o rei em xeque
    const g0 = new Chess(fen)
    if (g0.inCheck()) return null
    return g.fen()
  } catch {
    return null
  }
}

/** Frases curtas sobre o que um lance faz, sem motor. */
export function moveFacts(fen: string, uci: string): string[] {
  const g = new Chess(fen)
  let m: Move
  try {
    m = g.move(uciToMove(uci))
  } catch {
    return []
  }
  const me = m.color as Color
  const opp = other(me)
  const facts: string[] = []
  const before = new Chess(fen)

  if (m.isKingsideCastle() || m.isQueensideCastle()) facts.push('Roca: o rei vai para um lugar seguro e a torre entra no jogo.')
  if (m.captured) {
    const free = !g.moves({ verbose: true }).some((r) => r.to === m.to && r.captured)
    facts.push(`Captura ${pieceAt(m.captured, m.to)}${free ? ' de graça' : ''}.`)
  }
  if (m.promotion) facts.push(`Promove o peão a ${NAME[m.promotion]}.`)
  if (g.isCheckmate()) facts.push('É xeque-mate!')
  else if (g.inCheck()) {
    const k = g.board().flat().find((p) => p && p.type === 'k' && p.color === opp)
    facts.push(`Dá xeque no rei em ${k?.square ?? ''}.`.replace(' em .', '.'))
  }

  // peças adversárias que passaram a ficar atacadas e valem a pena
  const targets: { sq: Square; p: string; loose: boolean }[] = []
  for (const row of g.board())
    for (const p of row) {
      if (!p || p.color !== opp || p.type === 'k') continue
      const nowAtt = defenders(g, p.square, me)
      if (!nowAtt.length) continue
      const wasAtt = p.square === m.to ? [] : defenders(before, p.square, me)
      if (nowAtt.length <= wasAtt.length) continue
      const def = defenders(g, p.square, opp)
      const cheapest = Math.min(...nowAtt.map((s) => VALUE[g.get(s)?.type ?? 'k']))
      const loose = def.length === 0
      if (loose || VALUE[p.type] > cheapest) targets.push({ sq: p.square, p: p.type, loose })
    }
  targets.sort((a, b) => VALUE[b.p] - VALUE[a.p])
  const t = targets.slice(0, 2).map((x) => pieceAt(x.p, x.sq) + (x.loose && x.p !== 'p' ? ' (sem defesa)' : ''))
  if (t.length === 2) facts.push(`Ataque duplo: ataca ${t[0]} e ${t[1]}.`)
  else if (t.length === 1 && !g.isCheckmate()) facts.push(`Ataca ${t[0]}.`)

  // salvou uma peça que estava para ser ganha?
  const nb = nullMoveFen(fen)
  if (nb) {
    const threatBefore = bestCapture(nb)
    if (threatBefore.gain >= 2 && threatBefore.move) {
      const victim = threatBefore.move.to
      // depois do lance é a vez do adversário: o que ele consegue capturar agora
      const threatAfter = bestCapture(g.fen())
      if (threatAfter.gain < 2) {
        if (victim === m.from) facts.push(`Tira ${pieceAt(threatBefore.move.captured!, victim)} do ataque.`)
        else if (!m.captured) facts.push(`Defende ${pieceAt(threatBefore.move.captured!, victim)}, que estava atacad${ART[threatBefore.move.captured!]}.`)
      }
    }
  }

  // ficou alguma peça pendurada depois do lance?
  const risk = bestCapture(g.fen())
  if (risk.gain >= 2 && risk.move && !g.isCheckmate()) {
    facts.push(`Deixa ${pieceAt(risk.move.captured!, risk.move.to)} sem proteção suficiente.`)
  }
  if (!facts.length) facts.push(quietFact(m))
  return facts
}

function quietFact(m: Move): string {
  if (m.piece === 'p') return `Avança o peão para ${m.to}, ganhando espaço.`
  return `Leva ${ART[m.piece]} ${NAME[m.piece]} para ${m.to}, uma casa mais ativa.`
}

/** Descreve um lance do adversário: "a dama de h4 captura o seu bispo em f6, pela diagonal h4–g5–f6". */
function replyText(fen: string, uci: string): string {
  const g = new Chess(fen)
  let m: Move
  try {
    m = g.move(uciToMove(uci))
  } catch {
    return ''
  }
  const who = `${ART[m.piece]} ${NAME[m.piece]} de ${m.from}`
  const path = pathText(m)
  let s: string
  if (m.isKingsideCastle() || m.isQueensideCastle()) s = 'rocam'
  else if (m.captured) s = `${who} captura ${MY[m.captured]} ${NAME[m.captured]} em ${m.to}${path}`
  else s = `${who} vai para ${m.to}${path}`
  if (g.isCheckmate()) s += ', com xeque-mate'
  else if (g.inCheck()) s += ', com xeque'
  return s
}

type Tally = { gained: string[]; lost: string[]; net: number; mate: boolean; plies: number }

/** Conta o material que cada lado captura ao longo da linha (até um ponto calmo). */
function tally(fen: string, ucis: string[], me: Color): Tally {
  const g = new Chess(fen)
  const moves: Move[] = []
  for (const u of ucis.slice(0, 14)) {
    try {
      moves.push(g.move(uciToMove(u)))
    } catch {
      break
    }
  }
  // para no primeiro ponto calmo depois da resposta: o próximo lance não é captura e nenhum dos
  // lados tem peça inteira pendurada para capturar (senão a linha ainda está no meio de uma troca)
  const g2 = new Chess(fen)
  let stop = Math.min(moves.length, 9)
  for (let k = 0; k < moves.length; k++) {
    g2.move(moves[k])
    if (k < 1 || moves[k + 1]?.captured || g2.inCheck()) continue
    const f = g2.fen()
    const nf = nullMoveFen(f)
    if (bestCapture(f).gain >= 3 || (nf && bestCapture(nf).gain >= 3)) continue
    stop = k + 1
    break
  }
  const t: Tally = { gained: [], lost: [], net: 0, mate: false, plies: stop }
  for (const m of moves.slice(0, stop)) {
    if (!m.captured) continue
    if (m.color === me) {
      t.gained.push(m.captured)
      t.net += VALUE[m.captured]
    } else {
      t.lost.push(m.captured)
      t.net -= VALUE[m.captured]
    }
    if (m.promotion) t.net += (m.color === me ? 1 : -1) * (VALUE[m.promotion] - 1)
  }
  const end = new Chess(fen)
  for (const m of moves.slice(0, stop)) end.move(m)
  t.mate = end.isCheckmate()
  return t
}

function balanceText(n: number, simple: boolean): string {
  const w: Record<number, string> = { 1: 'um peão', 2: 'dois peões', 3: 'uma peça', 4: 'uma peça e um peão', 5: 'uma torre', 9: 'uma dama' }
  const k = Math.abs(n)
  if ((simple || k === 1) && w[k]) return `ficam com ${w[k]} a ${n > 0 ? 'mais' : 'menos'}`
  return `ficam ${k} pontos ${n > 0 ? 'à frente' : 'atrás'} no material (peão 1, peça 3, torre 5, dama 9)`
}

const PLURAL: Record<string, string> = { p: 'peões', n: 'cavalos', b: 'bispos', r: 'torres', q: 'damas', k: 'reis' }
const FEM = new Set(['r', 'q'])
const COUNT = ['', '', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito']

function pieceList(ps: string[]): string {
  const order = [...new Set(ps)].sort((a, b) => VALUE[b] - VALUE[a])
  const names = order.map((p) => {
    const n = ps.filter((x) => x === p).length
    if (n === 1) return `${ONE[p]} ${NAME[p]}`
    const num = n === 2 && FEM.has(p) ? 'duas' : (COUNT[n] ?? String(n))
    return `${num} ${PLURAL[p]}`
  })
  if (names.length <= 1) return names.join('')
  return names.slice(0, -1).join(', ') + ' e ' + names[names.length - 1]
}

export type Explanation = {
  san: string
  /** o que o lance faz */
  facts: string[]
  /** ameaça que o lance cria (o que viria se o adversário não reagisse) */
  threat?: { text: string; line: PlayLine }
  /** melhor resposta do adversário e o que acontece depois */
  reply?: { text: string; line: PlayLine }
  /** resumo do fim da linha (material / mate) */
  outcome?: string
  /** saldo de material na linha para quem jogou (pontos) */
  net: number
  /** lance bom que deixa peça "pendurada" de propósito: o que acontece se o adversário capturar */
  bait?: { text: string; line: PlayLine }
  /** avaliação depois do lance, do ponto de vista de quem jogou (centipeões) */
  cp: number
}

// só guarda resultados prontos (uma busca cancelada nunca termina)
const cache = new Map<string, Explanation>()

/**
 * Explica um lance com a ajuda do motor.
 * `afterLine` (opcional): variante principal já calculada a partir da posição depois do lance.
 */
export function explainMove(
  fen: string,
  uci: string,
  opts: { depth?: number; tag?: string; afterLine?: { pv: string[]; cp: number } } = {},
): Promise<Explanation> {
  const key = fen + '|' + uci
  const hit = cache.get(key)
  if (hit) return Promise.resolve(hit)
  return compute(fen, uci, opts).then((ex) => {
    cache.set(key, ex)
    return ex
  })
}

async function compute(fen: string, uci: string, opts: { depth?: number; tag?: string; afterLine?: { pv: string[]; cp: number } }): Promise<Explanation> {
  const depth = opts.depth ?? 14
  const tag = opts.tag ?? 'explain'
  const g = new Chess(fen)
  const m = g.move(uciToMove(uci))
  const me = m.color as Color
  const after = g.fen()
  const facts = moveFacts(fen, uci)
  const ex: Explanation = { san: m.san, facts, cp: 0, net: 0 }

  if (g.isCheckmate()) {
    ex.cp = 10000
    return ex
  }
  if (g.isDraw()) return ex

  // melhor resposta do adversário
  let pv: string[]
  let cpOpp: number
  if (opts.afterLine && opts.afterLine.pv.length) {
    pv = opts.afterLine.pv
    cpOpp = opts.afterLine.cp
  } else {
    const r = await engine.search(after, { depth, tag })
    pv = r.lines[0]?.pv ?? (r.bestMove ? [r.bestMove] : [])
    cpOpp = r.lines[0] ? lineToCp(r.lines[0]) : 0
  }
  ex.cp = -cpOpp

  if (pv.length) {
    const line = makeLine(fen, [uci, ...pv], 9)
    const rt = replyText(after, pv[0])
    const t = tally(fen, [uci, ...pv], me)
    const opp = other(me)
    const moveNo = after.split(' ')[5] ?? ''
    const replyNum = line.sans[1] ? `${moveNo}${opp === 'b' ? '...' : '.'}${line.sans[1]}` : ''
    ex.reply = { text: `A melhor resposta d${sideName(opp)} é ${replyNum}${rt ? `: ${rt}` : ''}.`, line }
    if (cpOpp >= 9000) {
      const n = Math.max(1, Math.round((10000 - cpOpp) / 10))
      ex.outcome = `${Side(opp)} têm mate em ${n}.`
    } else if (cpOpp <= -9000) {
      const n = Math.max(1, Math.round((10000 + cpOpp) / 10))
      ex.outcome = `Mate em ${n} para ${sideName(me)}, seja qual for a defesa.`
    } else if (t.mate) {
      ex.outcome = 'A linha termina em xeque-mate.'
    } else if (t.lost.length || t.gained.length) {
      ex.net = t.net
      // peças do mesmo tipo dos dois lados são só trocas: some com elas da frase
      const gained = [...t.gained]
      const lost: string[] = []
      for (const p of t.lost) {
        const i = gained.indexOf(p)
        if (i >= 0) gained.splice(i, 1)
        else lost.push(p)
      }
      const parts = [gained.length ? `ganham ${pieceList(gained)}` : '', lost.length ? `perdem ${pieceList(lost)}` : ''].filter(Boolean)
      const both = parts.length ? `${Side(me)} ${parts.join(' e ')}` : ''
      ex.outcome = !both
        ? 'As trocas se equilibram: o material fica igual.'
        : t.net <= -1
          ? `${both}: ${balanceText(t.net, !gained.length || !lost.length)}.`
          : t.net >= 1
            ? `${both}: ${balanceText(t.net, !gained.length || !lost.length)}.`
            : `${both}: o material fica equilibrado.`
    }
  }

  // peça deixada sem defesa num lance que é bom: mostra por que o adversário não deve capturar
  const risk = bestCapture(after)
  if (risk.move && risk.gain >= 2 && ex.cp > -60 && pv[0] !== risk.move.from + risk.move.to + (risk.move.promotion ?? '')) {
    const idx = facts.findIndex((f) => f.startsWith('Deixa '))
    const cap = risk.move
    const g2 = new Chess(after)
    g2.move(cap)
    if (!g2.isGameOver()) {
      try {
        const r = await engine.search(g2.fen(), { depth: Math.min(depth, 12), tag })
        const l = r.lines[0]
        if (l && l.pv.length && lineToCp(l) > 100) {
          const line = makeLine(after, [cap.from + cap.to + (cap.promotion ?? ''), ...l.pv], 7)
          if (idx >= 0) facts[idx] = `Deixa ${pieceAt(cap.captured!, cap.to)} sem defesa de propósito: é uma isca.`
          const parts = line.text.split(' ')
          ex.bait = { text: `Se ${sideName(other(me))} capturarem com ${parts[0]}, vem ${parts.slice(1, 4).join(' ')}${parts.length > 4 ? '…' : '.'}`, line }
        }
      } catch {
        /* sem isca */
      }
    }
  }

  // ameaça: o que quem jogou faria se pudesse jogar de novo
  const nf = g.inCheck() ? null : nullMoveFen(after)
  if (nf) {
    try {
      const r = await engine.search(nf, { depth: Math.min(depth, 12), tag })
      const l = r.lines[0]
      if (l && l.pv.length) {
        const cpThreat = lineToCp(l)
        const tm = new Chess(nf).move(uciToMove(l.pv[0]))
        const gain = cpThreat - ex.cp
        if (cpThreat >= 9000 || (gain >= 150 && (tm.captured || tm.san.includes('+')))) {
          const line = makeLine(nf, l.pv, 5)
          let text = `Ameaça ${line.sans[0]}`
          if (cpThreat >= 9000) text += ', com mate'
          else if (tm.captured) text += `, ganhando ${ART[tm.captured]} ${NAME[tm.captured]} em ${tm.to}`
          ex.threat = { text: text + '.', line }
        }
      }
    } catch {
      /* sem ameaça */
    }
  }
  return ex
}

/** Dica de cálculo a partir do erro: compara o lance jogado com o melhor. */
export function calcTip(played: Explanation, best: Explanation | null, fen: string, playedUci: string): string {
  const g = new Chess(fen)
  const m = g.move(uciToMove(playedUci))
  const reply = played.reply?.line
  const replyMove = reply && reply.ucis[1] ? new Chess(reply.fens[1]).move(uciToMove(reply.ucis[1])) : null
  if (played.outcome?.includes('mate') && played.cp <= -9000)
    return 'Antes de soltar a peça, procure todos os xeques que o adversário terá depois do seu lance. Os mates quase sempre começam com um xeque que a gente não olhou.'
  if (replyMove?.captured && played.net <= -1) {
    const path = pathText(replyMove)
    const longRange = 'bqr'.includes(replyMove.piece)
    const base = `Faça a checagem de segurança: depois do seu lance, quais capturas o adversário tem? Aqui ${ART[replyMove.piece]} ${NAME[replyMove.piece]} de ${replyMove.from} alcança ${replyMove.to}${path}.`
    return base + (longRange && path ? ' Damas, torres e bispos do outro lado do tabuleiro são os mais fáceis de esquecer: siga cada linha deles com os olhos.' : '')
  }
  if (g.inCheck() && played.cp < (best?.cp ?? played.cp) - 150)
    return 'Xeque não é sinônimo de bom lance. Calcule a melhor resposta do adversário (não a que você espera) e veja como fica a posição depois dela.'
  if (best?.threat)
    return `Lances quietos também podem ser forçantes: ${best.san} cria uma ameaça (${best.threat.line.sans[0]}). Pergunte sempre "o que eu quero jogar no próximo lance?" e procure um lance que prepare isso ganhando tempo.`
  if (best && /x|\+/.test(best.san) && !/x|\+/.test(m.san))
    return 'Comece pelos lances forçantes: xeques, capturas e ameaças, dos dois lados. Eles são poucos e dá para calcular até o fim antes de pensar em lances calmos.'
  return 'Escolha 2 ou 3 candidatos e, para cada um, calcule a resposta mais forte do adversário. Fique com o lance cuja pior consequência é a melhor.'
}

/** Lances forçantes do lado a jogar (xeques e capturas) e capturas que o adversário ameaça. */
export function forcingMoves(fen: string): { checks: Move[]; captures: Move[]; threats: Move[] } {
  const out = { checks: [] as Move[], captures: [] as Move[], threats: [] as Move[] }
  let g: Chess
  try {
    g = new Chess(fen)
  } catch {
    return out
  }
  for (const m of g.moves({ verbose: true })) {
    if (m.san.includes('+') || m.san.includes('#')) out.checks.push(m)
    else if (m.captured) out.captures.push(m)
  }
  const nf = nullMoveFen(fen)
  if (nf) {
    for (const m of new Chess(nf).moves({ verbose: true })) if (m.captured && captureGain(nf, m) > 0) out.threats.push(m)
  }
  return out
}
