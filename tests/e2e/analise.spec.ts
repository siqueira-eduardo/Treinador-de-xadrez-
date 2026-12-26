// Análise, Raio-X, "Converter" com partidas suas e importação do Chess.com e do Lichess (respostas simuladas).
import type { Page } from '@playwright/test'
import type { GameInsight } from '../../src/lib/insights'
import { BoardOf, expect, go, readState, savedState, test } from './app'

const MOVES = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#'
const pgn = (white: string, black: string, result = '0-1', moves = MOVES) =>
  `[Event "Teste"]\n[White "${white}"]\n[Black "${black}"]\n[Result "${result}"]\n[UTCDate "2026.12.20"]\n[TimeControl "600"]\n\n${moves} ${result}`

async function waitReview(page: Page) {
  await expect(page.getByRole('heading', { name: 'Revisão da partida' })).toBeVisible({ timeout: 80_000 })
}

test('analisa a partida colada: abertura, erros, tentar de novo e Raio-X', async ({ page, open }) => {
  await open('/analise')
  await page.getByRole('button', { name: 'Colar PGN' }).click()
  await page.getByRole('button', { name: 'Analisar' }).click()
  await expect(page.locator('.card.error')).toContainText('Cole o PGN')
  await page.locator('textarea.pgn-input').fill('isto não é uma partida')
  await page.getByRole('button', { name: 'Analisar' }).click()
  await expect(page.locator('.card.error')).toBeVisible()

  await page.locator('textarea.pgn-input').fill(pgn('Você', 'Bot'))
  await page.getByRole('button', { name: 'Analisar' }).click()
  await waitReview(page)
  await expect(page.locator('.opening-name')).toContainText('Italiana')

  await page.getByRole('button', { name: /Ir para meu 1º erro/ }).click()
  await expect(page.locator('.coach-title')).toContainText('5. Nxf7')
  await expect(page.locator('.coach-text')).toContainText('Melhor era Bxf7+')
  await page.getByRole('button', { name: /Tentar de novo/ }).click()
  const board = new BoardOf(page, 'analysis')
  await board.waitFor('r1b1kbnr/pppp1ppp/8/4N1q1/2BnP3/8/PPPP1PPP/RNBQK2R')
  await board.play('e5f7')
  await expect(page.locator('.coach-text')).toContainText('Esse é o lance da partida')
  await board.play('c4f7')
  await expect(page.locator('.coach-text')).toContainText('Correto! Bxf7+')
  await page.getByRole('button', { name: 'Voltar ao lance da partida' }).click()
  await page.getByRole('button', { name: /Adicionar meus|Adicionar este/ }).click()

  const s = await readState(page)
  const cards = s.review.filter((c) => c.kind === 'game')
  expect(cards.length).toBeGreaterThanOrEqual(2)
  expect(Object.values(s.daily)[0].analyses).toBe(1)
  const [g] = Object.values(s.insights)
  expect(g).toMatchObject({ color: 'w', result: 'loss', moves: { o: 7, m: 0, e: 0 } })
  expect(g.errors.o).toBeGreaterThanOrEqual(2)
  expect(g.pieces.n).toBeGreaterThanOrEqual(1)

  await go(page, '/raiox')
  await expect(page.locator('.page-head')).toContainText('1 partida analisada: 0 vitórias, 0 empates e 1 derrota')
  await expect(page.locator('.kpi').first()).toContainText(`${g.acc}%`)
  // o erro da partida vira exercício
  await go(page, '/taticas?modo=erros')
  await expect(page.getByText(/Posição de uma partida sua/)).toBeVisible()
})

test('analisar de novo a mesma partida dá a mesma nota e não duplica no Raio-X', async ({ page, open }) => {
  await open('/analise')
  const seen: GameInsight[] = []
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Colar PGN' }).click()
    await page.locator('textarea.pgn-input').fill(pgn('Você', 'Bot'))
    await page.getByRole('button', { name: 'Analisar' }).click()
    await waitReview(page)
    const saved = Object.values((await readState(page)).insights)
    expect(saved).toHaveLength(1)
    seen.push(saved[0])
    await go(page, '/')
    await expect(page.locator('.course-cta')).toBeVisible()
    await go(page, '/analise')
  }
  expect(seen[1]).toEqual(seen[0])
})

const insight = (p: Partial<GameInsight>): GameInsight => ({
  id: 'g1', date: '2026-12-20', color: 'w', result: 'win', acc: 80, opening: 'Italiana',
  moves: { o: 10, m: 20, e: 10 }, errors: { o: 1, m: 2, e: 5 }, blunders: { o: 0, m: 1, e: 2 }, pieces: { q: 5, n: 3 }, misses: 0, wasted: null, ...p,
})

test('Raio-X: médias, fase mais fraca e vitórias que escaparam, que viram treino', async ({ page, open }) => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'
  await open('/raiox', savedState({ insights: { g1: insight({}), g2: insight({ id: 'g2', date: '2026-12-21', result: 'draw', acc: 60, wasted: { fen, cp: 510, move: 31 } }) } }))
  await expect(page.locator('.page-head')).toContainText('2 partidas analisadas: 1 vitória, 1 empate e 0 derrotas')
  await expect(page.locator('.kpi')).toHaveText([/70%/, /2,0/, /1$/])
  await expect(page.locator('.meter-list .hot').first()).toContainText('Final')
  await page.getByRole('button', { name: 'Ver tudo em tabela' }).click()
  await expect(page.locator('.data-table tbody tr')).toHaveCount(2)
  await page.getByRole('link', { name: 'Converter a vantagem' }).click()
  await page.locator('.convert-item').click()
  await expect(page.locator('.play-card')).toContainText('Mantenha a vantagem por 12 lances')
  const board = new BoardOf(page, 'converter')
  await board.waitFor(fen)
  await board.play('a1a8') // mate no corredor
  await expect(page.locator('.play-card .result.ok')).toContainText('Xeque-mate com Ra8#')
  expect((await readState(page)).desafios.converter).toMatchObject({ ok: 1, total: 1 })
})

test('importa do Chess.com: descobre a sua cor, o resultado e analisa', async ({ page, open }) => {
  await open('/analise')
  const cors = { 'access-control-allow-origin': '*' }
  const base = 'https://api.chess.com/pub/player/fulano/games'
  await page.route('https://api.chess.com/**', (r) => {
    const url = r.request().url()
    if (url === base + '/archives') return r.fulfill({ headers: cors, json: { archives: [base + '/2026/11', base + '/2026/12'] } })
    if (url === base + '/2026/12')
      return r.fulfill({ headers: cors, json: { games: [{ pgn: pgn('Fulano', 'Rival1'), rules: 'chess' }, { pgn: pgn('X', 'Y'), rules: 'chess960' }, { pgn: pgn('Rival2', 'Fulano'), rules: 'chess' }] } })
    if (url === base + '/2026/11') return r.fulfill({ headers: cors, json: { games: [{ pgn: pgn('Rival3', 'Fulano', '1/2-1/2'), rules: 'chess' }] } })
    return r.fulfill({ status: 404, headers: cors, json: {} })
  })
  await page.getByRole('button', { name: 'Chess.com/Lichess' }).click()
  const user = page.getByPlaceholder('seu usuário')
  await user.fill('ninguem')
  await page.getByRole('button', { name: 'Buscar partidas' }).click()
  await expect(page.locator('.card.error')).toHaveText('Usuário não encontrado no Chess.com.')

  await user.fill('Fulano')
  await page.getByRole('button', { name: 'Buscar partidas' }).click()
  // mais recentes primeiro, sem a de Chess960
  await expect(page.locator('.game-item')).toHaveText([/Vitória.*Rival2 × Fulano/, /Derrota.*Fulano × Rival1/, /Empate.*Rival3 × Fulano/])
  expect((await readState(page)).profile?.chesscomUser).toBe('Fulano')
  await page.locator('.game-item').first().click()
  await waitReview(page)
  expect(Object.values((await readState(page)).insights)[0]).toMatchObject({ color: 'b', result: 'win' })
})

test('importa do Lichess', async ({ page, open }) => {
  await open('/analise')
  await page.route('https://lichess.org/api/games/user/**', (r) => {
    if (!r.request().url().includes('/fulana?max=20')) return r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' })
    return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/x-chess-pgn', body: [pgn('fulana', 'a', '1-0'), pgn('b', 'fulana', '1-0')].join('\n\n\n') })
  })
  await page.getByRole('button', { name: 'Chess.com/Lichess' }).click()
  await page.getByRole('button', { name: 'Lichess', exact: true }).click()
  await page.getByPlaceholder('seu usuário').fill('fulana')
  await page.getByRole('button', { name: 'Buscar partidas' }).click()
  await expect(page.locator('.game-item')).toHaveText([/Vitória.*fulana × a/, /Derrota.*b × fulana/])
})
