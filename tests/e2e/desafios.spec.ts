import { Chess } from 'chess.js'
import { BoardOf, expect, go, readState, test } from './app'

const seconds = (t: string) => {
  const m = t.match(/(\d+):(\d\d)/)!
  return Number(m[1]) * 60 + Number(m[2])
}

test('Corrida: acertos somam, 5 seguidos dão tempo e erro custa 10 segundos', async ({ page, open }) => {
  await open('/desafios/corrida')
  await page.getByRole('button', { name: 'Começar' }).click()
  const board = new BoardOf(page, 'rush')
  const hud = page.locator('.rush-hud')
  let ok = 0
  while (ok < 5) {
    ok += (await board.solve()).moves.length / 2
    // o próximo puzzle precisa entrar antes de ler o tabuleiro de novo
    await page.waitForTimeout(500)
  }
  await expect(page.locator('.rush-toast')).toHaveText('+3s') // bônus da sequência de 5
  const solved = Number((await hud.innerText()).match(/(\d+)\s*resolvidos?/)![1])
  expect(solved).toBeGreaterThan(0)
  const before = seconds(await hud.innerText())
  await board.playWrong()
  await expect(page.locator('.rush-toast')).toHaveText('−10s')
  // logo em seguida, para não confundir com o tempo que passa sozinho
  await expect.poll(async () => before - seconds(await hud.innerText()), { timeout: 2000 }).toBeGreaterThanOrEqual(10)
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Encerrar' }).click()

  const over = page.locator('.rush-over')
  await expect(over).toContainText('Novo recorde!')
  await expect(over.locator('.rush-big')).toHaveText(String(solved))
  await over.getByRole('button', { name: /Treinar estes depois/ }).click()
  const s = await readState(page)
  expect(s.desafios.corrida).toMatchObject({ best: solved, plays: 1, ok: solved, total: solved + 1 })
  expect(s.review).toHaveLength(1)
  await go(page, '/desafios')
  await expect(page.locator('.challenge-card', { hasText: 'Corrida' })).toContainText(`Recorde ${solved}`)
})

test('Sobrevivência: acaba no terceiro erro', async ({ page, open }) => {
  await open('/desafios/sobrevivencia')
  await page.getByRole('button', { name: 'Começar' }).click()
  const board = new BoardOf(page, 'rush')
  await board.solve()
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(900)
    await expect(page.locator('.rush-over')).toHaveCount(0)
    await board.playWrong()
  }
  await expect(page.locator('.rush-over .rush-big')).toHaveText('1')
  expect((await readState(page)).desafios.sobrevivencia).toMatchObject({ best: 1, plays: 1, ok: 1, total: 4 })
})

test('Visão do tabuleiro: conta casas certas e erros', async ({ page, open }) => {
  await open('/desafios/visao')
  await page.getByRole('button', { name: 'Começar' }).click()
  const target = page.locator('.vision-target')
  const board = new BoardOf(page, 'visao')
  for (let i = 0; i < 4; i++) {
    const t = (await target.innerText()).trim()
    await board.square(t).click()
    await expect(target).not.toHaveText(t)
  }
  const t = (await target.innerText()).trim()
  await board.square(t === 'a1' ? 'h8' : 'a1').click()
  await page.getByRole('button', { name: 'Encerrar' }).click()
  await expect(page.locator('.rush-intro')).toContainText('casas certas em 30 segundos, 1 erro')
  expect((await readState(page)).desafios['visao-w']).toMatchObject({ best: 4, ok: 4, total: 5 })
})

test('Capivarada: dois lances, um deles perde; a resposta explica a punição', async ({ page, open }) => {
  await open('/desafios/capivarada')
  const options = page.locator('.bc-option')
  await expect(options).toHaveCount(2, { timeout: 60_000 })
  // a capivarada é o primeiro lance do puzzle (o erro do adversário)
  const placement = await new BoardOf(page, 'capivarada').placement()
  const { allPuzzles } = await import('./app')
  const p = allPuzzles().find((x) => x.fen.split(' ')[0] === placement)!
  const g = new Chess(p.fen)
  const blunder = g.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] }).san
  const labels = (await options.allInnerTexts()).map((s) => s.trim())
  expect(labels).toContain(blunder)
  await options.nth(labels[0] === blunder ? 1 : 0).click()
  const card = page.locator('.status-card')
  await expect(card.locator('.result.ok')).toContainText('Você evitou a capivarada')
  await expect(card).toContainText(`Depois de ${blunder}, o adversário tem`)
  expect((await readState(page)).desafios.capivarada).toMatchObject({ ok: 1, total: 1, streak: 1, best: 1 })
  await page.getByRole('button', { name: 'Próxima posição' }).click()
  await expect(options).toHaveCount(2, { timeout: 60_000 })
  await expect(page.locator('.page-head')).toContainText('1 de 1 certos')
})

test('Converter: monta uma posição ganha e joga contra o motor', async ({ page, open }) => {
  await open('/desafios/converter')
  await page.getByRole('button', { name: 'Jogar uma posição' }).click()
  const card = page.locator('.play-card')
  await expect(card).toContainText('Mantenha a vantagem por 10 lances', { timeout: 60_000 })
  await expect(card).toContainText('Lance 1 de 10')
  const board = new BoardOf(page, 'converter')
  const turn = (await card.locator('.turn-dot').getAttribute('class'))!.includes(' b') ? 'b' : 'w'
  const g = new Chess(`${await board.placement()} ${turn} - - 0 1`)
  const mv = g.moves({ verbose: true }).find((m) => !m.promotion && !new Chess(m.after).isGameOver())!
  await board.play(mv.from + mv.to)
  // o motor responde e o app confere a vantagem: ou segue no lance 2, ou avisa que ela escapou
  await expect(card).toContainText(/Lance 2 de 10, vantagem|escapou|Xeque-mate do adversário/, { timeout: 30_000 })
})

test('Ciclos: monta 24 puzzles, salva cada um, pausa e continua', async ({ page, open }) => {
  await open('/desafios/ciclos')
  await page.getByRole('button', { name: 'Montar meu conjunto' }).click()
  await page.getByRole('button', { name: 'Começar o ciclo 1' }).click()
  const board = new BoardOf(page, 'ciclo')
  const first = await board.solve()
  await expect.poll(async () => (await readState(page)).ciclos?.idx).toBe(1)
  const second = await board.solve()
  await expect.poll(async () => (await readState(page)).ciclos?.idx).toBe(2)
  const c = (await readState(page)).ciclos!
  expect(c).toMatchObject({ cycle: 1, idx: 2, ok: 2, runs: [] })
  expect(new Set(c.set).size).toBe(24)
  expect(c.set).toEqual(expect.arrayContaining([first.id, second.id]))
  await page.reload()
  await expect(page.locator('.cycle-card')).toContainText('2 de 24 feitos')
  await page.getByRole('button', { name: 'Continuar o ciclo 1' }).click()
  await board.solve()
  await expect.poll(async () => (await readState(page)).ciclos?.idx).toBe(3)
})

test('Ciclos: terminar o ciclo registra o tempo e abre o próximo com meta', async ({ page, open }) => {
  const { allPuzzles, savedState } = await import('./app')
  const set = allPuzzles().filter((p) => p.moves.length === 2 && p.rating < 900).slice(0, 2).map((p) => p.id)
  await open('/desafios/ciclos', savedState({ ciclos: { set, createdAt: '2026-01-01', cycle: 1, idx: 1, ok: 1, ms: 20_000, order: [0, 1], runs: [] } }))
  await page.getByRole('button', { name: 'Continuar o ciclo 1' }).click()
  await new BoardOf(page, 'ciclo').solve()
  await expect(page.locator('.rush-over')).toContainText('2 de 2 certos')
  const c = (await readState(page)).ciclos!
  expect(c).toMatchObject({ cycle: 2, idx: 0, ok: 0, ms: 0 })
  expect(c.runs[0]).toMatchObject({ cycle: 1, ok: 2, total: 2 })
  expect(c.runs[0].ms).toBeGreaterThanOrEqual(20_000)
  await page.getByRole('button', { name: 'Ver meus ciclos' }).click()
  await expect(page.locator('.cycle-card')).toContainText('Meta deste ciclo')
})
