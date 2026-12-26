// Painel, táticas, revisão dos erros, partida contra o bot, finais, aberturas, Fischer, cálculo e ajustes.
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { ENDGAMES } from '../../src/data/endgames'
import { FISCHER_GAMES } from '../../src/data/fischer'
import { OPENINGS } from '../../src/data/openings'
import { addDays, todayKey } from '../../src/lib/date'
import type { DailyStats, ReviewCard } from '../../src/lib/store'
import { allPuzzles, BoardOf, expect, go, readState, sansToUci, savedState, test } from './app'

const day: DailyStats = { puzzles: 3, puzzlesOk: 2, games: 0, analyses: 0, endgames: 0, openings: 0, mistakes: 0 }
const daysAgo = (list: number[]) => Object.fromEntries(list.map((n) => [addDays(todayKey(), -n), day]))
const cardOf = (i: number, due: string): ReviewCard => {
  const p = allPuzzles()[i]
  return { id: 'p:' + p.id, kind: 'puzzle', fen: p.fen, moves: p.moves, rating: p.rating, themes: p.themes, box: 0, due, addedAt: '2026-01-01T00:00:00.000Z' }
}

test('Painel: a semana mostra treinos, folga usada e o dia de hoje pendente', async ({ page, open }) => {
  await open('/', savedState({ daily: daysAgo([12, 11, 10, 9, 8, 7, 6, 5, 3, 2, 1]) }))
  await expect(page.locator('.week-info')).toContainText('Sequência de 11 dias')
  await expect(page.locator('.week-info')).toContainText('0 folgas guardadas')
  const marks = await page.locator('.wd').evaluateAll((els) => els.map((e) => e.className.split(' ')[1]))
  expect(marks).toEqual(['treino', 'treino', 'folga', 'treino', 'treino', 'treino', 'hoje'])
})

test('Táticas: acertar sobe o rating e errar manda para a revisão', async ({ page, open }) => {
  await open('/taticas')
  const board = new BoardOf(page, 'puzzle')
  const card = page.locator('.status-card').first()
  const before = (await readState(page)).puzzle?.rating ?? 1000
  const a = await board.solve()
  await expect(card).toContainText('Resolvido!')
  let s = await readState(page)
  expect(s.puzzle.rating).toBeGreaterThan(before)
  expect(s.puzzle).toMatchObject({ attempts: 1, solved: 1, streak: 1 })
  expect(s.review).toEqual([])

  await page.getByRole('button', { name: /Próximo/ }).first().click()
  await expect(page.getByText(/Sua vez:/)).toBeVisible()
  const b = await board.playWrong()
  expect(b.id).not.toBe(a.id)
  await expect.poll(async () => (await readState(page)).puzzle.attempts).toBe(2)
  s = await readState(page)
  expect(s.puzzle.streak).toBe(0)
  expect(s.review.map((c) => c.id)).toEqual(['p:' + b.id])
  expect(s.review[0].due).toBe(addDays(todayKey(), 1))
  // acertar depois não apaga o erro (espera o lance errado voltar)
  await expect(card).toContainText(/não/)
  await expect(page.locator('.square-badge')).toHaveCount(0)
  await board.solve()
  await expect(card).toContainText('mas conta como erro')
  expect((await readState(page)).puzzle.solved).toBe(1)
})

test('Táticas por tema: só saem puzzles do tema escolhido', async ({ page, open }) => {
  await open('/taticas?tema=fork')
  const board = new BoardOf(page, 'puzzle')
  for (let i = 0; i < 3; i++) {
    expect((await board.solve()).themes).toContain('fork')
    await page.getByRole('button', { name: /Próximo/ }).first().click()
    await expect(page.getByText(/Sua vez:/)).toBeVisible()
  }
})

test('Meus erros: mostra só as cartas vencidas, da mais antiga, e acertar empurra para a frente', async ({ page, open }) => {
  const today = todayKey()
  const cards = [cardOf(10, today), cardOf(20, addDays(today, -3)), cardOf(30, addDays(today, 5))]
  await open('/taticas?modo=erros', savedState({ review: cards }))
  await expect(page.locator('.tab .badge')).toHaveText('2')
  const board = new BoardOf(page, 'puzzle')
  expect('p:' + (await board.solve()).id).toBe(cards[1].id)
  await expect(page.locator('.status-card').first()).toContainText('Resolvido!')
  const c = (await readState(page)).review.find((x) => x.id === cards[1].id)!
  expect(c.box).toBe(1)
  expect(c.due > today).toBe(true)
  await page.getByRole('button', { name: /Próximo/ }).first().click()
  await expect(page.getByText(/Sua vez:/)).toBeVisible()
  expect('p:' + (await board.solve()).id).toBe(cards[0].id)
  await page.getByRole('button', { name: /Próximo/ }).first().click()
  await expect(page.getByText('Nenhum erro para revisar hoje')).toBeVisible()
})

test('Jogar: o bot responde, abandonar salva a derrota e a partida vai para a análise', async ({ page, open }) => {
  await open('/jogar')
  await page.getByRole('button', { name: 'Começar partida' }).click()
  const board = new BoardOf(page, 'play')
  await board.play('e2e4')
  await expect(page.locator('.mv:not(.empty)')).toHaveCount(2, { timeout: 40_000 })
  await expect(page.getByText('Sua vez.')).toBeVisible()
  await page.getByRole('button', { name: 'Abandonar' }).click()
  await expect(page.locator('.status-card .result')).toHaveText(/Derrota|perdeu/i)
  const s = await readState(page)
  expect(s.games).toHaveLength(1)
  expect(s.games[0]).toMatchObject({ color: 'w', result: 'loss', moves: 1 })
  expect(s.games[0].pgn).toContain('[White "Você"]')
  expect(s.games[0].pgn).toContain('[Result "0-1"]')
  expect(() => new Chess().loadPgn(s.games[0].pgn)).not.toThrow()
  await go(page, '/analise')
  await expect(page.locator('.game-item')).toContainText('Derrota')
})

test('Jogar de pretas: o bot começa', async ({ page, open }) => {
  await open('/jogar')
  await page.getByRole('button', { name: 'Pretas', exact: true }).click()
  await page.getByRole('button', { name: 'Começar partida' }).click()
  await expect(page.locator('.mv:not(.empty)')).toHaveCount(1, { timeout: 40_000 })
  await expect(page.getByText('Sua vez.')).toBeVisible()
  // tabuleiro virado: a8 fica embaixo
  const board = new BoardOf(page, 'play')
  expect((await board.square('a8').boundingBox())!.y).toBeGreaterThan((await board.square('a1').boundingBox())!.y)
})

test('Final: o motor responde, e recomeçar volta à posição inicial', async ({ page, open }) => {
  await open('/finais')
  const e = ENDGAMES.find((x) => x.id === 'mate-dama')!
  await page.locator('.lesson-card', { hasText: e.title }).first().click()
  const board = new BoardOf(page, 'endgame')
  await board.waitFor(e.fen)
  await board.play('a1b2')
  await expect(page.locator('.turn-line')).toContainText('lance 1 de')
  await expect(page.getByRole('button', { name: 'Dica do motor' })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: /Recomeçar/ }).click()
  await board.waitFor(e.fen)
})

test('Abertura: aula completa, achando todos os lances', async ({ page, open }) => {
  const line = OPENINGS[0]
  await open('/aberturas')
  await page.locator('.line-item', { hasText: line.name }).getByRole('button', { name: 'Aula', exact: true }).click()
  await page.getByRole('button', { name: 'Começar a aula' }).click()
  const board = new BoardOf(page, 'opening')
  const card = page.locator('.aula-card')
  const seq = sansToUci(new Chess().fen(), line.moves)
  for (let i = 0; i < seq.length; i += 2) {
    await board.waitFor(seq[i].before)
    await board.play(seq[i].uci)
    await expect(card.locator('.result.ok')).toContainText('Você achou sozinho')
    // ver a resposta das pretas e seguir para a próxima pergunta
    await card.locator('.actions .btn.primary').click()
    if (i + 1 < seq.length) {
      await board.waitFor(seq[i + 1].after)
      const cont = card.locator('.actions .btn.primary')
      if (await cont.count()) await cont.click()
    }
  }
  const mine = Math.ceil(seq.length / 2)
  await expect(card).toContainText(`Você achou sozinho ${mine} de ${mine} lances`)
  expect(Object.values((await readState(page)).daily)[0].openings).toBe(1)
})

test('Fischer: acertar o lance dele e concluir a partida salva a nota', async ({ page, open }) => {
  const game = FISCHER_GAMES.find((g) => g.id === 'fine-1963')!
  await open('/fischer')
  await page.locator('.fischer-item', { hasText: game.title }).getByRole('button', { name: 'Jogar como Fischer' }).click()
  const board = new BoardOf(page, 'fischer')
  await expect(page.getByText(/qual lance o Fischer jogou/)).toBeVisible()
  await board.play('b2b4')
  await expect(page.getByText(/Igual ao Fischer: b4/)).toBeVisible()
  await page.getByRole('button', { name: /Continuar/ }).click()
  // o resto pede para mostrar
  const show = page.getByRole('button', { name: 'Mostrar lance' })
  const cont = page.getByRole('button', { name: /Continuar|Ver resultado/ })
  const end = page.getByText(/Partida concluída/)
  for (let i = 0; i < 80 && !(await end.isVisible()); i++) {
    await expect(show.or(cont).or(end).first()).toBeVisible()
    if (await end.isVisible()) break
    await ((await show.isVisible()) ? show : cont).click()
  }
  await expect(end).toBeVisible()
  await expect(page.locator('.status-card')).toContainText('Você acertou 1 de')
  expect((await readState(page)).fischer[game.id]).toMatchObject({ plays: 1 })
})

test('Calcule sem mexer: a linha certa conta, e o tabuleiro não se mexe', async ({ page, open }) => {
  await open('/calculo')
  await page.locator('.calc-level').first().click()
  const board = new BoardOf(page, 'calc')
  const p = await board.puzzle()
  for (const u of p.moves.slice(1)) await board.play(u)
  expect(await board.placement()).toBe(p.after.split(' ')[0])
  await page.getByRole('button', { name: 'Conferir' }).click()
  await expect(page.locator('.status-card .result').first()).toContainText('Linha inteira certa')
  expect(Object.values((await readState(page)).calc)[0]).toMatchObject({ ok: 1, total: 1, streak: 1 })
})

test('Ajustes: baixar o backup, apagar tudo e recuperar pelo arquivo', async ({ page, open }) => {
  await open('/config', savedState({ aulas: { garfo: { done: true, best: 4, total: 5, date: '2026-01-02' } } }))
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Baixar|Exportar/ }).click()])
  const path = await file.path()
  expect(JSON.parse(readFileSync(path, 'utf8')).aulas.garfo.best).toBe(4)
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Apagar tudo' }).click()
  await expect(page.getByRole('heading', { name: 'Seu treinador de xadrez' })).toBeVisible()
  expect((await readState(page)).aulas).toEqual({})
  // novo perfil e recupera
  await page.locator('input[type=number]').fill('800')
  await page.getByRole('button', { name: 'Começar o treino' }).click()
  await go(page, '/config')
  await page.locator('input[type=file]').setInputFiles(path)
  await expect.poll(async () => (await readState(page)).aulas.garfo?.best).toBe(4)
  expect((await readState(page)).profile?.name).toBe('Teste')
})
