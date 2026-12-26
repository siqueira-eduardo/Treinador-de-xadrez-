// Auxiliares dos testes de tela: abrir o app já com perfil, ler o tabuleiro e jogar tocando nas casas.
import { readFileSync } from 'node:fs'
import { expect, test as base, type Page } from '@playwright/test'
import { Chess } from 'chess.js'
import type { State } from '../../src/lib/store'

export const STORE_KEY = 'treinador-xadrez-v1'

/** Perfil pronto (pula a tela de boas-vindas). */
export function savedState(extra: Partial<State> = {}): Partial<State> {
  return {
    version: 1,
    profile: { name: 'Teste', rating: 900, platform: 'chesscom', dailyMinutes: 40, goal: 1500, createdAt: '2026-01-01T00:00:00.000Z' },
    ratingLog: [{ date: '2026-01-01', rating: 900 }],
    updatedAt: 1,
    ...extra,
  }
}

type Options = { seed: number }
type Fixtures = { errors: string[]; open: (route?: string, state?: Partial<State>) => Promise<void> }

/**
 * `errors` falha o teste se o app soltar qualquer erro de JavaScript.
 * `open` abre uma rota com o estado salvo que o teste quiser.
 */
export const test = base.extend<Fixtures & Options>({
  seed: [7, { option: true }],
  errors: [
    async ({ page }, run) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|ERR_INTERNET_DISCONNECTED|supabase/i.test(m.text())) errors.push(m.text())
      })
      await run(errors)
      expect(errors, 'erros de JavaScript na página').toEqual([])
    },
    { auto: true },
  ],
  open: async ({ page, seed }, run) => {
    // nada sai para a internet: a nuvem é simulada em conta.spec.ts
    await page.route(/supabase\.co|chess\.com|lichess\.org/, (r) => r.abort())
    await run(async (route = '/', state = savedState()) => {
      await page.addInitScript(
        ([key, json, n]) => {
          if (!localStorage.getItem(key)) localStorage.setItem(key, json)
          // sorteio repetível: o mesmo teste escolhe sempre os mesmos puzzles
          let a = n
          Math.random = () => {
            a = (a + 0x6d2b79f5) | 0
            let t = Math.imul(a ^ (a >>> 15), 1 | a)
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296
          }
        },
        [STORE_KEY, JSON.stringify(state), seed] as const,
      )
      await page.goto('./#' + route)
      await expect(page.locator('.tabbar')).toBeVisible()
    })
  },
})
export { expect }

export const readState = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!) as State, STORE_KEY)

/** Vai para outra tela sem recarregar o app. */
export async function go(page: Page, route: string) {
  await page.evaluate((r) => (location.hash = r), '#' + route)
}

/* ───────────── Tabuleiro ───────────── */

const LETTER: Record<string, string> = { Rei: 'k', Dama: 'q', Torre: 'r', Bispo: 'b', Cavalo: 'n', Peão: 'p' }
const PROMO: Record<string, string> = { q: 'Dama', r: 'Torre', b: 'Bispo', n: 'Cavalo' }

export class BoardOf {
  readonly page: Page
  readonly id: string
  constructor(page: Page, id: string) {
    this.page = page
    this.id = id
  }

  square(sq: string) {
    return this.page.locator(`#${this.id}-square-${sq}`)
  }

  /** As peças que estão na tela, no formato da primeira parte de uma FEN. */
  async placement(): Promise<string> {
    const labels = await this.page.$$eval(`[id^="${this.id}-square-"] [role=img]`, (els) => els.map((e) => e.getAttribute('aria-label') ?? ''))
    const grid = Array.from({ length: 8 }, () => Array<string>(8).fill(''))
    for (const l of labels) {
      const m = l.match(/^(\S+) (branc[oa]|pret[oa]) em ([a-h])([1-8])$/)
      if (!m) continue
      const c = LETTER[m[1]]
      grid[8 - Number(m[4])][m[3].charCodeAt(0) - 97] = m[2].startsWith('branc') ? c.toUpperCase() : c
    }
    return grid
      .map((row) =>
        row
          .map((c) => c || '1')
          .join('')
          .replace(/1+/g, (s) => String(s.length)),
      )
      .join('/')
  }

  async waitFor(fen: string) {
    await expect.poll(() => this.placement(), { message: `posição no tabuleiro "${this.id}"`, intervals: [60] }).toBe(fen.split(' ')[0])
  }

  /** Joga tocando na casa de origem e na de destino. */
  async play(uci: string) {
    await this.square(uci.slice(0, 2)).click()
    await this.square(uci.slice(2, 4)).click()
    if (uci[4]) await this.page.getByRole('button', { name: PROMO[uci[4]], exact: true }).click()
  }

  /** Espera o puzzle aparecer (depois do lance do adversário) e diz qual é. */
  async puzzle(): Promise<TestPuzzle> {
    let found: TestPuzzle | undefined
    await expect
      .poll(
        async () => {
          found = byPlacement().get(await this.placement())
          return !!found
        },
        { message: `puzzle conhecido no tabuleiro "${this.id}"`, intervals: [60] },
      )
      .toBe(true)
    return found!
  }

  /** Resolve o puzzle que está na tela. */
  async solve(): Promise<TestPuzzle> {
    const p = await this.puzzle()
    const g = new Chess(p.after)
    for (let i = 1; i < p.moves.length; i++) {
      if (i % 2) {
        await this.waitFor(g.fen())
        await this.play(p.moves[i])
      }
      g.move(toMove(p.moves[i]))
    }
    return p
  }

  /** Um lance legal que não é a solução nem dá mate. */
  async playWrong(): Promise<TestPuzzle> {
    const p = await this.puzzle()
    const bad = new Chess(p.after).moves({ verbose: true }).find((m) => {
      if (m.promotion || m.from + m.to === p.moves[1].slice(0, 4)) return false
      return !new Chess(m.after).isCheckmate()
    })!
    await this.play(bad.from + bad.to)
    return p
  }
}

export const toMove = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

/** Solução em notação (SAN) → lances para tocar no tabuleiro. */
export function sansToUci(fen: string, sans: string[]): { uci: string; before: string; after: string }[] {
  const g = new Chess(fen)
  return sans.map((san) => {
    const before = g.fen()
    const m = g.move(san)
    return { uci: m.from + m.to + (m.promotion ?? ''), before, after: g.fen() }
  })
}

/* ───────────── Banco de puzzles ───────────── */

export type TestPuzzle = { id: string; fen: string; moves: string[]; rating: number; themes: string[]; after: string }

let index: Map<string, TestPuzzle> | null = null
function byPlacement() {
  if (index) return index
  index = new Map()
  for (const p of allPuzzles()) index.set(p.after.split(' ')[0], p)
  return index
}
let all: TestPuzzle[] | null = null
export function allPuzzles(): TestPuzzle[] {
  all ??= (JSON.parse(readFileSync('public/puzzles.json', 'utf8')) as [string, string, string, number, string][]).map(([id, fen, moves, rating, themes]) => {
    const list = moves.split(' ')
    const g = new Chess(fen)
    g.move(toMove(list[0]))
    return { id, fen, moves: list, rating, themes: themes.split(' '), after: g.fen() }
  })
  return all
}
