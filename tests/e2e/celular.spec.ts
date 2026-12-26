// O app no celular: abre, todas as telas carregam e o treino cabe na tela sem rolar.
import type { Page } from '@playwright/test'
import { BoardOf, expect, go, readState, test } from './app'

const ROUTES: [string, RegExp][] = [
  ['/', /Olá, Teste/],
  ['/aulas', /Aulas/],
  ['/taticas', /Táticas/],
  ['/jogar', /Jogar|Jogue/],
  ['/analise', /Análise de partidas/],
  ['/raiox', /Raio-X/],
  ['/aberturas', /Aberturas/],
  ['/finais', /Finais essenciais/],
  ['/fischer', /Jogue como Fischer/],
  ['/calculo', /Cálculo/],
  ['/desafios', /Desafios/],
  ['/desafios/corrida', /Corrida/],
  ['/desafios/sobrevivencia', /Sobrevivência/],
  ['/desafios/capivarada', /Capivarada/],
  ['/desafios/visao', /Visão do tabuleiro/],
  ['/desafios/converter', /Converter a vantagem/],
  ['/desafios/ciclos', /Ciclos/],
  ['/conta', /conta/i],
  ['/config', /Ajustes/],
]

test('primeira visita: boas-vindas, perfil e painel', async ({ page }) => {
  await page.route(/supabase\.co/, (r) => r.abort())
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Seu treinador de xadrez' })).toBeVisible()
  const start = page.getByRole('button', { name: 'Começar o treino' })
  await page.locator('input[type=number]').fill('50')
  await expect(start).toBeDisabled() // rating fora da faixa
  await page.getByPlaceholder('Seu nome').fill('Bia')
  await page.locator('input[type=number]').fill('900')
  await start.click()
  await expect(page.getByText('Olá, Bia!')).toBeVisible()
  await expect(page.locator('.course-cta')).toContainText('aula 1 de 15')
  expect(await readState(page)).toMatchObject({ profile: { name: 'Bia', rating: 900, goal: 1500 }, puzzle: { rating: 1050 } })
  await page.reload()
  await expect(page.getByText('Olá, Bia!')).toBeVisible()
})

test('todas as telas abrem, sem rolagem lateral e sem campo que dá zoom', async ({ page, open }) => {
  await open('/')
  for (const [route, title] of ROUTES) {
    await go(page, route)
    await expect(page.getByRole('heading', { level: 1 }).first(), route).toContainText(title)
    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      // o iPhone dá zoom ao tocar em campos com letra menor que 16px
      small: [...document.querySelectorAll<HTMLElement>('input:not([type=checkbox]):not([type=file]), textarea, select')]
        .filter((e) => e.offsetWidth && parseFloat(getComputedStyle(e).fontSize) < 16)
        .map((e) => e.outerHTML.slice(0, 80)),
    }))
    expect(layout, route).toEqual({ overflow: 0, small: [] })
  }
})

test('menu de baixo e menu "Mais"', async ({ page, open }) => {
  await open('/')
  const bar = page.locator('.tabbar')
  await bar.getByRole('link', { name: 'Aulas' }).click()
  await expect(page.locator('.course-hero')).toBeVisible()
  await bar.getByRole('button', { name: 'Mais' }).click()
  await page.locator('#mais-menu').getByRole('link', { name: 'Finais' }).click()
  await expect(page.getByRole('heading', { name: 'Finais essenciais' })).toBeVisible()
  await expect(page.locator('#mais-menu')).toHaveCount(0)
})

/** O elemento inteiro aparece acima do menu de baixo, sem rolar. */
async function fits(page: Page, selectors: string[]) {
  for (const sel of selectors) {
    const el = page.locator(sel).first()
    await expect(el).toBeVisible()
    await expect
      .poll(async () => {
        const box = (await el.boundingBox())!
        const limit = (await page.locator('.tabbar').boundingBox())!.y
        return Math.round(Math.min(0, box.y) + Math.max(0, box.y + box.height - limit))
      }, { message: `${sel} cortado (px)` })
      .toBeLessThanOrEqual(1)
  }
}

test('telas de treino cabem inteiras, sem rolar', async ({ page, open }) => {
  await open('/taticas')
  await expect(page.getByText(/Sua vez:/)).toBeVisible()
  await fits(page, ['.board-wrap', '.status-card .status-msg', '.status-card .actions'])

  await go(page, '/aulas/ataque-f7')
  await page.getByRole('button', { name: 'Começar a aula' }).click()
  await fits(page, ['.board-wrap', '.aula-card .step-title'])

  await go(page, '/jogar')
  await page.getByRole('button', { name: 'Começar partida' }).click()
  await expect(new BoardOf(page, 'play').square('e2')).toBeVisible()
  await fits(page, ['.board-wrap', '.status-card .status-msg', '.status-card .actions'])

  await go(page, '/desafios/corrida')
  await page.getByRole('button', { name: 'Começar' }).click()
  await expect(page.getByText(/Sua vez:/)).toBeVisible()
  await fits(page, ['.rush-hud', '.board-wrap', '.status-card .status-msg', '.status-card .actions'])
})
