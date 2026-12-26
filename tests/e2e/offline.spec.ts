// O app instalado sem internet: abre, resolve puzzles e joga contra o motor.
import { readdirSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { allPuzzles, BoardOf, expect, go, test } from './app'

test.use({ serviceWorkers: 'allow' })

const cached = (page: Page) =>
  page.evaluate(async () => {
    const names = await caches.keys()
    const all = await Promise.all(names.map(async (n) => (await (await caches.open(n)).keys()).map((r) => new URL(r.url).pathname)))
    return all.flat()
  })

test('depois da primeira visita, tudo funciona sem internet', async ({ page, context, open }) => {
  await open('/taticas')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload() // agora com o service worker no comando
  await expect(page.getByText(/Sua vez:/)).toBeVisible()
  // uma análise rápida carrega o motor
  await go(page, '/jogar')
  await page.getByRole('button', { name: 'Começar partida' }).click()
  await new BoardOf(page, 'play').play('e2e4')
  await expect(page.locator('.mv:not(.empty)')).toHaveCount(2, { timeout: 40_000 })
  await expect.poll(async () => (await cached(page)).filter((p) => /engine\/.*\.wasm|puzzles\.json/.test(p)).length, { timeout: 30_000 }).toBe(2)
  // as telas são baixadas em segundo plano: todos os arquivos do app precisam ficar guardados
  const files = readdirSync('dist/assets').filter((f) => f.endsWith('.js'))
  await expect
    .poll(async () => {
      const have = await cached(page)
      return files.filter((f) => !have.some((p) => p.endsWith('/' + f)))
    }, { timeout: 30_000 })
    .toEqual([])

  await context.setOffline(true)
  await page.goto('./#/desafios/ciclos')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ciclos' })).toBeVisible()
  await go(page, '/taticas')
  const board = new BoardOf(page, 'puzzle')
  expect(allPuzzles().map((p) => p.id)).toContain((await board.solve()).id)
  await expect(page.locator('.status-card').first()).toContainText('Resolvido!')
  await go(page, '/jogar')
  await page.getByRole('button', { name: 'Começar partida' }).click()
  await new BoardOf(page, 'play').play('d2d4')
  await expect(page.locator('.mv:not(.empty)')).toHaveCount(2, { timeout: 40_000 })
})

test('ao voltar com internet depois de uma versão nova, apaga os arquivos velhos', async ({ page, open }) => {
  await open('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(async () => (await cached(page)).length).toBeGreaterThan(5)
  // finge que a visita anterior era de uma versão antiga do site
  await page.evaluate(async () => {
    const [name] = await caches.keys()
    const c = await caches.open(name)
    const old = new URL('./assets/tela-antiga-ABC.js', location.href).href
    await c.put(old, new Response('// antiga', { headers: { 'content-type': 'text/javascript' } }))
    await c.put('./index.html', new Response('<!doctype html><!-- versão antiga -->', { headers: { 'content-type': 'text/html' } }))
  })
  await page.reload()
  await expect(page.locator('.tabbar')).toBeVisible()
  await expect.poll(async () => (await cached(page)).some((p) => p.includes('tela-antiga'))).toBe(false)
  expect((await cached(page)).some((p) => p.endsWith('.woff2'))).toBe(true)
})
