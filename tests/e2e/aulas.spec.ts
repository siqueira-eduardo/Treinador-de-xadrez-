import type { Page } from '@playwright/test'
import { Chess } from 'chess.js'
import { LESSONS, type Lesson } from '../../src/data/lessons'
import { BoardOf, expect, go, readState, sansToUci, test } from './app'

/** Faz a aula inteira acertando tudo de primeira. */
async function playLesson(page: Page, lesson: Lesson) {
  const board = new BoardOf(page, 'aula')
  const card = page.locator('.aula-card').first()
  const press = (name: string) => card.getByRole('button', { name, exact: true }).click()
  let exercises = 0
  for (const st of lesson.steps) {
    if (st.kind === 'text') await press('Continuar')
    else if (st.kind === 'demo') {
      await press('Ver o primeiro lance')
      for (let i = 1; i < st.moves.length; i++) await press('Próximo lance')
      await expect(card.locator('.move-note')).toBeVisible()
      await press('Continuar')
    } else if (st.kind === 'try') {
      const start = st.fen ? new Chess(st.fen) : new Chess()
      for (const m of st.setup ?? []) start.move(m)
      const line = sansToUci(start.fen(), st.solution)
      for (let i = 0; i < line.length; i += 2) {
        await board.waitFor(line[i].before)
        await board.play(line[i].uci)
      }
      await expect(card.locator('.result.ok')).toContainText('Você achou sozinho')
      exercises++
      await press('Continuar')
    } else {
      for (let k = 0; k < st.count; k++) {
        await board.solve()
        await expect(card.locator('.result.ok')).toContainText('Você achou sozinho')
        exercises++
        await press(k === st.count - 1 ? 'Concluir a prática' : 'Próximo puzzle')
      }
    }
  }
  return exercises
}

for (const id of ['pecas-penduradas', 'garfo', 'mate-em-2']) {
  const lesson = LESSONS.find((l) => l.id === id)!
  test(`aula "${lesson.title}" do começo ao fim, só com acertos`, async ({ page, open }) => {
    await open('/aulas/' + id)
    await page.getByRole('button', { name: 'Começar a aula' }).click()
    const n = await playLesson(page, lesson)
    await expect(page.getByText('Aula concluída!')).toBeVisible()
    await expect(page.locator('.aula-card')).toContainText(`você acertou sozinho ${n} de ${n}`)
    const s = await readState(page)
    expect(s.aulas[id]).toMatchObject({ done: true, best: n, total: n })
    expect(Object.values(s.daily)[0].lessons).toBe(1)
    expect(s.review).toEqual([])
    // a trilha marca a aula e aponta a seguinte
    await go(page, '/aulas')
    await expect(page.getByRole('link', { name: `${lesson.title}, concluída` })).toBeVisible()
  })
}

test('lance errado: explica, deixa tentar de novo e a aula não conta como "sozinho"', async ({ page, open }) => {
  await open('/aulas/pecas-penduradas')
  await page.getByRole('button', { name: 'Começar a aula' }).click()
  const card = page.locator('.aula-card').first()
  const lesson = LESSONS[0]
  const i = lesson.steps.findIndex((s) => s.kind === 'try')
  for (const st of lesson.steps.slice(0, i)) {
    if (st.kind === 'demo') {
      await card.getByRole('button', { name: 'Ver o primeiro lance' }).click()
      for (let k = 1; k < st.moves.length; k++) await card.getByRole('button', { name: 'Próximo lance' }).click()
    }
    await card.getByRole('button', { name: 'Continuar', exact: true }).click()
  }
  const board = new BoardOf(page, 'aula')
  await expect(card.getByRole('button', { name: 'Ver solução' })).toBeVisible()
  const start = await board.placement()
  await board.play('b3e6') // entrega a dama
  await expect(card.locator('.result.bad')).toContainText('Qe6 não resolve')
  await expect(card.getByText('Por que não', { exact: false })).toBeVisible()
  await expect(card.locator('.ex-block').first()).toBeVisible({ timeout: 40_000 }) // explicação do motor
  await expect.poll(() => board.placement()).toBe(start)
  await board.play('b3b7')
  await expect(card.locator('.result.ok')).toContainText('Resolvido')
  await expect(card.locator('.result.ok')).not.toContainText('sozinho')
})

test('aula interrompida continua da etapa em que parou, mesmo depois de fechar', async ({ page, open }) => {
  await open('/aulas/ataque-f7')
  await page.getByRole('button', { name: 'Começar a aula' }).click()
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await expect(page.locator('.step-bar span.done')).toHaveCount(1)
  await page.reload()
  await page.getByRole('button', { name: 'Continuar da etapa 2' }).click()
  await expect(page.locator('.step-bar span.done')).toHaveCount(1)
  await page.reload()
  await page.getByRole('button', { name: 'Começar do início' }).click()
  await expect(page.locator('.step-bar span.done')).toHaveCount(0)
})

test('mini partida no fim da aula: joga contra o motor até cumprir a meta', async ({ page, open }) => {
  await open('/aulas/mate-em-1')
  await page.getByRole('button', { name: 'Começar a aula' }).click()
  await playLesson(page, LESSONS.find((l) => l.id === 'mate-em-1')!)
  await page.locator('.mini-cta').getByRole('button', { name: 'Jogar' }).click()
  const card = page.locator('.play-card')
  await expect(card).toContainText(/Dê xeque-mate em até \d lances/)
  const board = new BoardOf(page, 'mini')
  const p = await board.puzzle()
  expect(p.moves).toHaveLength(2) // o tema da aula é mate em 1
  await board.play(p.moves[1])
  await expect(card.locator('.result.ok')).toContainText('Xeque-mate com')
  expect(Object.values((await readState(page)).daily)[0].desafios).toBe(1)
  await page.getByRole('button', { name: 'Outra mini partida' }).click()
  await expect(card).toContainText('Lance 1 de')
})
